import { Router, type IRouter } from "express";
import { eq, and, ne } from "drizzle-orm";
import {
  db,
  redistributionSuggestionsTable,
  stockItemsTable,
  medicinesTable,
  facilitiesTable,
} from "@workspace/db";
import {
  ListRedistributionSuggestionsQueryParams,
  ListRedistributionSuggestionsResponse,
  GenerateRedistributionSuggestionsResponse,
  UpdateRedistributionSuggestionParams,
  UpdateRedistributionSuggestionBody,
  UpdateRedistributionSuggestionResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

async function withFacilityNames(row: typeof redistributionSuggestionsTable.$inferSelect) {
  const [source, dest, medicine] = await Promise.all([
    db.select().from(facilitiesTable).where(eq(facilitiesTable.id, row.sourceFacilityId)),
    db.select().from(facilitiesTable).where(eq(facilitiesTable.id, row.destFacilityId)),
    db.select().from(medicinesTable).where(eq(medicinesTable.id, row.medicineId)),
  ]);
  return {
    ...row,
    sourceFacilityName: source[0]?.name ?? "",
    destFacilityName: dest[0]?.name ?? "",
    medicineName: medicine[0]?.name ?? "",
    unit: medicine[0]?.unit ?? "",
  };
}

router.get("/redistribution-suggestions", async (req, res): Promise<void> => {
  const query = ListRedistributionSuggestionsQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  const rows = await db
    .select()
    .from(redistributionSuggestionsTable)
    .where(
      query.data.status != null
        ? eq(redistributionSuggestionsTable.status, query.data.status)
        : undefined,
    );

  const enriched = await Promise.all(rows.map(withFacilityNames));
  res.json(ListRedistributionSuggestionsResponse.parse(enriched));
});

router.post(
  "/redistribution-suggestions/generate",
  async (req, res): Promise<void> => {
    const stockItems = await db.select().from(stockItemsTable);

    const byMedicine = new Map<number, typeof stockItems>();
    for (const item of stockItems) {
      const list = byMedicine.get(item.medicineId) ?? [];
      list.push(item);
      byMedicine.set(item.medicineId, list);
    }

    const created = [];
    for (const [medicineId, items] of byMedicine) {
      const deficits = items
        .filter((i) => i.currentQty <= i.reorderPoint)
        .sort((a, b) => a.currentQty - a.reorderPoint - (b.currentQty - b.reorderPoint));
      const surpluses = items
        .filter((i) => i.currentQty > i.reorderPoint * 2)
        .sort(
          (a, b) =>
            b.currentQty - b.reorderPoint * 2 - (a.currentQty - a.reorderPoint * 2),
        );

      for (const deficit of deficits) {
        const surplus = surpluses.find((s) => s.facilityId !== deficit.facilityId);
        if (!surplus) continue;

        const transferable = Math.floor(
          (surplus.currentQty - surplus.reorderPoint) / 2,
        );
        const needed = Math.max(0, deficit.reorderPoint - deficit.currentQty);
        const qty = Math.min(transferable, Math.max(needed, 1));
        if (qty <= 0) continue;

        const [existing] = await db
          .select()
          .from(redistributionSuggestionsTable)
          .where(
            and(
              eq(redistributionSuggestionsTable.sourceFacilityId, surplus.facilityId),
              eq(redistributionSuggestionsTable.destFacilityId, deficit.facilityId),
              eq(redistributionSuggestionsTable.medicineId, medicineId),
              ne(redistributionSuggestionsTable.status, "dismissed"),
            ),
          );
        if (existing) continue;

        const [medicine] = await db
          .select()
          .from(medicinesTable)
          .where(eq(medicinesTable.id, medicineId));

        const [sourceFacility, destFacility] = await Promise.all([
          db.select().from(facilitiesTable).where(eq(facilitiesTable.id, surplus.facilityId)),
          db.select().from(facilitiesTable).where(eq(facilitiesTable.id, deficit.facilityId)),
        ]);

        const confidence = Math.min(0.95, 0.5 + qty / (deficit.reorderPoint + 1) * 0.3);
        const estimatedDaysSaved = Math.round((qty / Math.max(1, deficit.reorderPoint)) * 5 * 10) / 10;

        const [row] = await db
          .insert(redistributionSuggestionsTable)
          .values({
            sourceFacilityId: surplus.facilityId,
            destFacilityId: deficit.facilityId,
            medicineId,
            qty,
            reasonEn: `${sourceFacility[0]?.name} has surplus ${medicine?.name} (${surplus.currentQty} ${medicine?.unit}) while ${destFacility[0]?.name} is at or below reorder point (${deficit.currentQty} ${medicine?.unit}).`,
            reasonHi: `${sourceFacility[0]?.name} के पास अतिरिक्त ${medicine?.name} (${surplus.currentQty} ${medicine?.unit}) है जबकि ${destFacility[0]?.name} पुनः-आदेश स्तर पर या उससे नीचे है (${deficit.currentQty} ${medicine?.unit})।`,
            confidence,
            estimatedDaysSaved,
            status: "suggested",
          })
          .returning();

        created.push(await withFacilityNames(row));
      }
    }

    req.log.info({ count: created.length }, "Redistribution suggestions generated");

    res.json(GenerateRedistributionSuggestionsResponse.parse(created));
  },
);

router.patch(
  "/redistribution-suggestions/:id",
  async (req, res): Promise<void> => {
    const params = UpdateRedistributionSuggestionParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }

    const body = UpdateRedistributionSuggestionBody.safeParse(req.body);
    if (!body.success) {
      res.status(400).json({ error: body.error.message });
      return;
    }

    const [row] = await db
      .update(redistributionSuggestionsTable)
      .set({ status: body.data.status })
      .where(eq(redistributionSuggestionsTable.id, params.data.id))
      .returning();

    if (!row) {
      res.status(404).json({ error: "Suggestion not found" });
      return;
    }

    res.json(
      UpdateRedistributionSuggestionResponse.parse(
        await withFacilityNames(row),
      ),
    );
  },
);

export default router;

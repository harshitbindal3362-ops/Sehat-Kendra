import { Router, type IRouter } from "express";
import { eq, and } from "drizzle-orm";
import {
  db,
  stockItemsTable,
  stockLedgerTable,
  medicinesTable,
} from "@workspace/db";
import {
  ListFacilityStockParams,
  ListFacilityStockResponse,
  AdjustStockParams,
  AdjustStockBody,
  AdjustStockResponse,
  GetStockForecastParams,
  GetStockForecastResponse,
} from "@workspace/api-zod";
import { computeForecast } from "../lib/forecast";
import { daysAgoString } from "../lib/dates";

const router: IRouter = Router();

function stockStatus(currentQty: number, reorderPoint: number): string {
  if (currentQty <= 0) return "stockout";
  if (currentQty <= reorderPoint) return "at_risk";
  return "healthy";
}

router.get("/facilities/:id/stock", async (req, res): Promise<void> => {
  const params = ListFacilityStockParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const rows = await db
    .select({
      id: stockItemsTable.id,
      facilityId: stockItemsTable.facilityId,
      medicineId: stockItemsTable.medicineId,
      medicineName: medicinesTable.name,
      unit: medicinesTable.unit,
      category: medicinesTable.category,
      currentQty: stockItemsTable.currentQty,
      reorderPoint: stockItemsTable.reorderPoint,
      lastUpdated: stockItemsTable.lastUpdated,
    })
    .from(stockItemsTable)
    .innerJoin(medicinesTable, eq(stockItemsTable.medicineId, medicinesTable.id))
    .where(eq(stockItemsTable.facilityId, params.data.id));

  const since = daysAgoString(30);
  const enriched = await Promise.all(
    rows.map(async (row) => {
      const ledger = await db
        .select({ delta: stockLedgerTable.delta, reason: stockLedgerTable.reason, timestamp: stockLedgerTable.timestamp })
        .from(stockLedgerTable)
        .where(eq(stockLedgerTable.stockItemId, row.id));
      const recent = ledger
        .filter((l) => l.timestamp.toISOString().slice(0, 10) >= since)
        .map((l) => ({
          date: l.timestamp.toISOString().slice(0, 10),
          delta: l.delta,
          reason: l.reason,
        }));
      const { daysOfStockLeft } = computeForecast(row.currentQty, recent);
      return {
        ...row,
        daysOfStockLeft,
        status: stockStatus(row.currentQty, row.reorderPoint),
      };
    }),
  );

  res.json(ListFacilityStockResponse.parse(enriched));
});

router.post(
  "/facilities/:id/stock/:medicineId/adjust",
  async (req, res): Promise<void> => {
    const params = AdjustStockParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }

    const body = AdjustStockBody.safeParse(req.body);
    if (!body.success) {
      res.status(400).json({ error: body.error.message });
      return;
    }

    const [stockItem] = await db
      .select()
      .from(stockItemsTable)
      .where(
        and(
          eq(stockItemsTable.facilityId, params.data.id),
          eq(stockItemsTable.medicineId, params.data.medicineId),
        ),
      );

    if (!stockItem) {
      res.status(404).json({ error: "Stock item not found" });
      return;
    }

    const newQty = Math.max(0, stockItem.currentQty + body.data.delta);

    const [updated] = await db
      .update(stockItemsTable)
      .set({
        currentQty: newQty,
        lastUpdated: new Date(),
        updatedBy: body.data.staffId,
      })
      .where(eq(stockItemsTable.id, stockItem.id))
      .returning();

    await db.insert(stockLedgerTable).values({
      stockItemId: stockItem.id,
      delta: body.data.delta,
      reason: body.data.reason,
      staffId: body.data.staffId,
    });

    const [medicine] = await db
      .select()
      .from(medicinesTable)
      .where(eq(medicinesTable.id, updated.medicineId));

    req.log.info(
      { stockItemId: stockItem.id, delta: body.data.delta },
      "Stock adjusted",
    );

    res.json(
      AdjustStockResponse.parse({
        ...updated,
        medicineName: medicine?.name ?? "",
        unit: medicine?.unit ?? "",
        category: medicine?.category ?? "",
        daysOfStockLeft: null,
        status: stockStatus(updated.currentQty, updated.reorderPoint),
      }),
    );
  },
);

router.get(
  "/facilities/:id/stock/:medicineId/forecast",
  async (req, res): Promise<void> => {
    const params = GetStockForecastParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }

    const [stockItem] = await db
      .select()
      .from(stockItemsTable)
      .where(
        and(
          eq(stockItemsTable.facilityId, params.data.id),
          eq(stockItemsTable.medicineId, params.data.medicineId),
        ),
      );

    if (!stockItem) {
      res.status(404).json({ error: "Stock item not found" });
      return;
    }

    const [medicine] = await db
      .select()
      .from(medicinesTable)
      .where(eq(medicinesTable.id, stockItem.medicineId));

    const ledger = await db
      .select({
        delta: stockLedgerTable.delta,
        reason: stockLedgerTable.reason,
        timestamp: stockLedgerTable.timestamp,
      })
      .from(stockLedgerTable)
      .where(eq(stockLedgerTable.stockItemId, stockItem.id));

    const ledgerPoints = ledger.map((l) => ({
      date: l.timestamp.toISOString().slice(0, 10),
      delta: l.delta,
      reason: l.reason,
    }));

    const { history, projectedDailyUse, daysOfStockLeft, forecast } =
      computeForecast(stockItem.currentQty, ledgerPoints);

    res.json(
      GetStockForecastResponse.parse({
        medicineId: stockItem.medicineId,
        medicineName: medicine?.name ?? "",
        unit: medicine?.unit ?? "",
        currentQty: stockItem.currentQty,
        history,
        projectedDailyUse,
        daysOfStockLeft,
        forecast,
      }),
    );
  },
);

export default router;

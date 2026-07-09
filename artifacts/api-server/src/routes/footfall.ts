import { Router, type IRouter } from "express";
import { eq, and, sql } from "drizzle-orm";
import { db, footfallTable } from "@workspace/db";
import {
  GetFootfallQueryParams,
  GetFootfallResponse,
  IncrementFootfallParams,
  IncrementFootfallBody,
  IncrementFootfallResponse,
  LockFootfallParams,
  LockFootfallBody,
  LockFootfallResponse,
  GetFootfallTrendQueryParams,
  GetFootfallTrendResponse,
} from "@workspace/api-zod";
import { todayString, daysAgoString } from "../lib/dates";

const router: IRouter = Router();

function toEntry(row: typeof footfallTable.$inferSelect) {
  return {
    id: row.id,
    facilityId: row.facilityId,
    date: row.date,
    departmentCounts: {
      opd: row.opd,
      emergency: row.emergency,
      maternity: row.maternity,
    },
    locked: row.locked,
  };
}

router.get("/footfall", async (req, res): Promise<void> => {
  const query = GetFootfallQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  const date = query.data.date ?? todayString();

  const [row] = await db
    .select()
    .from(footfallTable)
    .where(
      and(
        eq(footfallTable.facilityId, query.data.facilityId),
        eq(footfallTable.date, date),
      ),
    );

  res.json(
    GetFootfallResponse.parse(
      row
        ? toEntry(row)
        : {
            id: 0,
            facilityId: query.data.facilityId,
            date,
            departmentCounts: { opd: 0, emergency: 0, maternity: 0 },
            locked: false,
          },
    ),
  );
});

router.post(
  "/facilities/:id/footfall/increment",
  async (req, res): Promise<void> => {
    const params = IncrementFootfallParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }

    const body = IncrementFootfallBody.safeParse(req.body);
    if (!body.success) {
      res.status(400).json({ error: body.error.message });
      return;
    }

    const date = body.data.date ?? todayString();

    const [existing] = await db
      .select()
      .from(footfallTable)
      .where(
        and(
          eq(footfallTable.facilityId, params.data.id),
          eq(footfallTable.date, date),
        ),
      );

    let row;
    if (existing) {
      const column = body.data.department as "opd" | "emergency" | "maternity";
      [row] = await db
        .update(footfallTable)
        .set({ [column]: existing[column] + 1 })
        .where(eq(footfallTable.id, existing.id))
        .returning();
    } else {
      [row] = await db
        .insert(footfallTable)
        .values({
          facilityId: params.data.id,
          date,
          opd: body.data.department === "opd" ? 1 : 0,
          emergency: body.data.department === "emergency" ? 1 : 0,
          maternity: body.data.department === "maternity" ? 1 : 0,
        })
        .returning();
    }

    res.json(IncrementFootfallResponse.parse(toEntry(row)));
  },
);

router.post("/facilities/:id/footfall/lock", async (req, res): Promise<void> => {
  const params = LockFootfallParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = LockFootfallBody.safeParse(req.body ?? {});
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const date = body.data.date ?? todayString();

  const [existing] = await db
    .select()
    .from(footfallTable)
    .where(
      and(
        eq(footfallTable.facilityId, params.data.id),
        eq(footfallTable.date, date),
      ),
    );

  if (!existing) {
    res.status(404).json({ error: "No footfall entry to lock" });
    return;
  }

  const [row] = await db
    .update(footfallTable)
    .set({ locked: true })
    .where(eq(footfallTable.id, existing.id))
    .returning();

  res.json(LockFootfallResponse.parse(toEntry(row)));
});

router.get("/footfall/trend", async (req, res): Promise<void> => {
  const query = GetFootfallTrendQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  const days = query.data.days ?? 7;
  const since = daysAgoString(days);

  const rows = await db
    .select()
    .from(footfallTable)
    .where(
      and(
        eq(footfallTable.facilityId, query.data.facilityId),
        sql`${footfallTable.date} >= ${since}`,
      ),
    )
    .orderBy(footfallTable.date);

  res.json(
    GetFootfallTrendResponse.parse(
      rows.map((r) => ({
        date: r.date,
        total: r.opd + r.emergency + r.maternity,
      })),
    ),
  );
});

export default router;

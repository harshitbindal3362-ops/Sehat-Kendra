import { Router, type IRouter } from "express";
import { eq, and, sql } from "drizzle-orm";
import { db, attendanceTable, staffTable } from "@workspace/db";
import {
  ListAttendanceQueryParams,
  ListAttendanceResponse,
  GetAttendanceTrendQueryParams,
  GetAttendanceTrendResponse,
  CheckInBody,
  CheckInResponse,
  CheckOutBody,
  CheckOutResponse,
} from "@workspace/api-zod";
import { todayString, daysAgoString } from "../lib/dates";

const router: IRouter = Router();

router.get("/attendance", async (req, res): Promise<void> => {
  const query = ListAttendanceQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  const date = query.data.date ?? todayString();

  const rows = await db
    .select({
      id: attendanceTable.id,
      facilityId: attendanceTable.facilityId,
      staffId: attendanceTable.staffId,
      staffName: staffTable.name,
      date: attendanceTable.date,
      checkInTs: attendanceTable.checkInTs,
      checkOutTs: attendanceTable.checkOutTs,
      rosterExpected: attendanceTable.rosterExpected,
    })
    .from(attendanceTable)
    .innerJoin(staffTable, eq(attendanceTable.staffId, staffTable.id))
    .where(
      and(
        eq(attendanceTable.facilityId, query.data.facilityId),
        eq(attendanceTable.date, date),
      ),
    );

  res.json(ListAttendanceResponse.parse(rows));
});

router.get("/attendance/trend", async (req, res): Promise<void> => {
  const query = GetAttendanceTrendQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  const days = query.data.days ?? 14;
  const since = daysAgoString(days);

  const rows = await db
    .select()
    .from(attendanceTable)
    .where(
      and(
        eq(attendanceTable.facilityId, query.data.facilityId),
        sql`${attendanceTable.date} >= ${since}`,
      ),
    );

  const byDate = new Map<string, { expected: number; present: number }>();
  for (const row of rows) {
    const bucket = byDate.get(row.date) ?? { expected: 0, present: 0 };
    if (row.rosterExpected) {
      bucket.expected += 1;
      if (row.checkInTs) bucket.present += 1;
    }
    byDate.set(row.date, bucket);
  }

  const trend = [...byDate.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, { expected, present }]) => ({
      date,
      attendanceRate: expected > 0 ? present / expected : 1,
    }));

  res.json(GetAttendanceTrendResponse.parse(trend));
});

router.post("/attendance/checkin", async (req, res): Promise<void> => {
  const body = CheckInBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const date = todayString();

  const [existing] = await db
    .select()
    .from(attendanceTable)
    .where(
      and(
        eq(attendanceTable.staffId, body.data.staffId),
        eq(attendanceTable.date, date),
      ),
    );

  const [staffRow] = await db
    .select()
    .from(staffTable)
    .where(eq(staffTable.id, body.data.staffId));

  let row;
  if (existing) {
    [row] = await db
      .update(attendanceTable)
      .set({ checkInTs: new Date() })
      .where(eq(attendanceTable.id, existing.id))
      .returning();
  } else {
    [row] = await db
      .insert(attendanceTable)
      .values({
        facilityId: body.data.facilityId,
        staffId: body.data.staffId,
        date,
        rosterExpected: true,
        checkInTs: new Date(),
      })
      .returning();
  }

  res.json(
    CheckInResponse.parse({ ...row, staffName: staffRow?.name ?? "" }),
  );
});

router.post("/attendance/checkout", async (req, res): Promise<void> => {
  const body = CheckOutBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const date = todayString();

  const [existing] = await db
    .select()
    .from(attendanceTable)
    .where(
      and(
        eq(attendanceTable.staffId, body.data.staffId),
        eq(attendanceTable.date, date),
      ),
    );

  if (!existing) {
    res.status(404).json({ error: "No check-in found for today" });
    return;
  }

  const [staffRow] = await db
    .select()
    .from(staffTable)
    .where(eq(staffTable.id, body.data.staffId));

  const [row] = await db
    .update(attendanceTable)
    .set({ checkOutTs: new Date() })
    .where(eq(attendanceTable.id, existing.id))
    .returning();

  res.json(
    CheckOutResponse.parse({ ...row, staffName: staffRow?.name ?? "" }),
  );
});

export default router;

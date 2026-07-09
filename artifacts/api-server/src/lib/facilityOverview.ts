import { eq, and, sql } from "drizzle-orm";
import {
  db,
  facilitiesTable,
  stockItemsTable,
  wardsTable,
  bedsTable,
  attendanceTable,
  diagnosticsTable,
  footfallTable,
  alertsTable,
} from "@workspace/db";
import { computeHealthScore } from "./healthScore";
import { todayString, daysAgoString } from "./dates";

export interface FacilitySnapshot {
  facility: {
    id: number;
    name: string;
    type: string;
    district: string;
    block: string;
    lat: number;
    lng: number;
  };
  healthScore: number;
  scoreBreakdown: {
    stockoutRatio: number;
    doctorAbsenceRate: number;
    bedOverloadRatio: number;
    diagnosticGapRatio: number;
    footfallSurgeUnstaffed: number;
  };
  reasonEn: string;
  reasonHi: string;
  patientsToday: number;
  bedsFree: number;
  bedsTotal: number;
  activeAlertCount: number;
}

export async function computeFacilitySnapshot(
  facilityId: number,
): Promise<FacilitySnapshot | null> {
  const [facility] = await db
    .select()
    .from(facilitiesTable)
    .where(eq(facilitiesTable.id, facilityId));
  if (!facility) return null;

  const today = todayString();
  const weekAgo = daysAgoString(7);

  const [stockRows, beds, attendanceRows, diagnosticRows, footfallToday, footfallWeek, alertRows] =
    await Promise.all([
      db
        .select()
        .from(stockItemsTable)
        .where(eq(stockItemsTable.facilityId, facilityId)),
      db
        .select({ id: bedsTable.id, status: bedsTable.status })
        .from(bedsTable)
        .innerJoin(wardsTable, eq(bedsTable.wardId, wardsTable.id))
        .where(eq(wardsTable.facilityId, facilityId)),
      db
        .select()
        .from(attendanceTable)
        .where(
          and(
            eq(attendanceTable.facilityId, facilityId),
            eq(attendanceTable.date, today),
          ),
        ),
      db
        .select()
        .from(diagnosticsTable)
        .where(eq(diagnosticsTable.facilityId, facilityId)),
      db
        .select()
        .from(footfallTable)
        .where(
          and(
            eq(footfallTable.facilityId, facilityId),
            eq(footfallTable.date, today),
          ),
        ),
      db
        .select()
        .from(footfallTable)
        .where(
          and(
            eq(footfallTable.facilityId, facilityId),
            sql`${footfallTable.date} >= ${weekAgo}`,
            sql`${footfallTable.date} < ${today}`,
          ),
        ),
      db
        .select()
        .from(alertsTable)
        .where(
          and(
            eq(alertsTable.facilityId, facilityId),
            sql`${alertsTable.status} != 'resolved'`,
          ),
        ),
    ]);

  const stockoutRatio =
    stockRows.length > 0
      ? stockRows.filter((s) => s.currentQty <= s.reorderPoint).length /
        stockRows.length
      : 0;

  const rosterExpectedRows = attendanceRows.filter((a) => a.rosterExpected);
  const doctorAbsenceRate =
    rosterExpectedRows.length > 0
      ? rosterExpectedRows.filter((a) => !a.checkInTs).length /
        rosterExpectedRows.length
      : 0;

  const bedsTotal = beds.length;
  const bedsOccupied = beds.filter((b) => b.status === "occupied").length;
  const bedOverloadRatio = bedsTotal > 0 ? bedsOccupied / bedsTotal : 0;
  const bedsFree = beds.filter((b) => b.status === "vacant").length;

  const diagnosticGapRatio =
    diagnosticRows.length > 0
      ? diagnosticRows.filter((d) => d.status !== "available").length /
        diagnosticRows.length
      : 0;

  const todayTotal = footfallToday.reduce(
    (sum, f) => sum + f.opd + f.emergency + f.maternity,
    0,
  );
  const weekTotal = footfallWeek.reduce(
    (sum, f) => sum + f.opd + f.emergency + f.maternity,
    0,
  );
  const weekAvg = footfallWeek.length > 0 ? weekTotal / footfallWeek.length : 0;
  const surgeRatio =
    weekAvg > 0 ? Math.max(0, (todayTotal - weekAvg) / weekAvg) : 0;
  const footfallSurgeUnstaffed = Math.min(
    1,
    Math.min(1, surgeRatio) * (0.5 + doctorAbsenceRate),
  );

  const { healthScore, reasonEn, reasonHi } = computeHealthScore({
    stockoutRatio,
    doctorAbsenceRate,
    bedOverloadRatio,
    diagnosticGapRatio,
    footfallSurgeUnstaffed,
  });

  return {
    facility,
    healthScore,
    scoreBreakdown: {
      stockoutRatio,
      doctorAbsenceRate,
      bedOverloadRatio,
      diagnosticGapRatio,
      footfallSurgeUnstaffed,
    },
    reasonEn,
    reasonHi,
    patientsToday: todayTotal,
    bedsFree,
    bedsTotal,
    activeAlertCount: alertRows.length,
  };
}

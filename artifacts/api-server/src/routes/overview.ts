import { Router, type IRouter } from "express";
import { db, facilitiesTable } from "@workspace/db";
import { GetDistrictOverviewResponse } from "@workspace/api-zod";
import { computeFacilitySnapshot } from "../lib/facilityOverview";

const router: IRouter = Router();

router.get("/overview", async (_req, res): Promise<void> => {
  const facilities = await db.select().from(facilitiesTable);

  const snapshots = (
    await Promise.all(
      facilities.map((f) => computeFacilitySnapshot(f.id)),
    )
  ).filter((s): s is NonNullable<typeof s> => s !== null);

  const facilitiesAtRiskCount = snapshots.filter(
    (s) => s.healthScore < 60,
  ).length;
  const totalActiveAlerts = snapshots.reduce(
    (sum, s) => sum + s.activeAlertCount,
    0,
  );
  const avgBedOccupancy =
    snapshots.length > 0
      ? snapshots.reduce((sum, s) => sum + s.scoreBreakdown.bedOverloadRatio, 0) /
        snapshots.length
      : 0;
  const doctorAttendanceRateToday =
    snapshots.length > 0
      ? 1 -
        snapshots.reduce(
          (sum, s) => sum + s.scoreBreakdown.doctorAbsenceRate,
          0,
        ) /
          snapshots.length
      : 1;

  const ranked = [...snapshots].sort((a, b) => a.healthScore - b.healthScore);

  res.json(
    GetDistrictOverviewResponse.parse({
      facilitiesAtRiskCount,
      totalActiveAlerts,
      avgBedOccupancy,
      doctorAttendanceRateToday,
      facilities: ranked.map((s) => ({
        facility: s.facility,
        healthScore: s.healthScore,
        reasonEn: s.reasonEn,
        reasonHi: s.reasonHi,
        activeAlertCount: s.activeAlertCount,
      })),
    }),
  );
});

export default router;

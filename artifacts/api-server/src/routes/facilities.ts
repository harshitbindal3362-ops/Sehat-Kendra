import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, facilitiesTable } from "@workspace/db";
import {
  GetFacilityParams,
  GetFacilityResponse,
  GetFacilityOverviewParams,
  GetFacilityOverviewResponse,
  ListFacilitiesResponse,
} from "@workspace/api-zod";
import { computeFacilitySnapshot } from "../lib/facilityOverview";

const router: IRouter = Router();

router.get("/facilities", async (_req, res): Promise<void> => {
  const facilities = await db
    .select()
    .from(facilitiesTable)
    .orderBy(facilitiesTable.name);
  res.json(ListFacilitiesResponse.parse(facilities));
});

router.get("/facilities/:id", async (req, res): Promise<void> => {
  const params = GetFacilityParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [facility] = await db
    .select()
    .from(facilitiesTable)
    .where(eq(facilitiesTable.id, params.data.id));

  if (!facility) {
    res.status(404).json({ error: "Facility not found" });
    return;
  }

  res.json(GetFacilityResponse.parse(facility));
});

router.get("/facilities/:id/overview", async (req, res): Promise<void> => {
  const params = GetFacilityOverviewParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const snapshot = await computeFacilitySnapshot(params.data.id);
  if (!snapshot) {
    res.status(404).json({ error: "Facility not found" });
    return;
  }

  res.json(GetFacilityOverviewResponse.parse(snapshot));
});

export default router;

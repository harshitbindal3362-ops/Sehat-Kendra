import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, wardsTable, bedsTable } from "@workspace/db";
import {
  ListWardsParams,
  ListWardsResponse,
  UpdateBedParams,
  UpdateBedBody,
  UpdateBedResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/facilities/:id/wards", async (req, res): Promise<void> => {
  const params = ListWardsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const wards = await db
    .select()
    .from(wardsTable)
    .where(eq(wardsTable.facilityId, params.data.id));

  const withBeds = await Promise.all(
    wards.map(async (ward) => {
      const beds = await db
        .select()
        .from(bedsTable)
        .where(eq(bedsTable.wardId, ward.id));
      return { ...ward, beds };
    }),
  );

  res.json(ListWardsResponse.parse(withBeds));
});

router.patch("/beds/:id", async (req, res): Promise<void> => {
  const params = UpdateBedParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = UpdateBedBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const [bed] = await db
    .update(bedsTable)
    .set({ status: body.data.status })
    .where(eq(bedsTable.id, params.data.id))
    .returning();

  if (!bed) {
    res.status(404).json({ error: "Bed not found" });
    return;
  }

  res.json(UpdateBedResponse.parse(bed));
});

export default router;

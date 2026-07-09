import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, staffTable, facilitiesTable } from "@workspace/db";
import { ListStaffQueryParams, ListStaffResponse } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/staff", async (req, res): Promise<void> => {
  const query = ListStaffQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  const rows = await db
    .select({
      id: staffTable.id,
      name: staffTable.name,
      phone: staffTable.phone,
      role: staffTable.role,
      languagePref: staffTable.languagePref,
      facilityId: staffTable.facilityId,
      facilityName: facilitiesTable.name,
    })
    .from(staffTable)
    .leftJoin(facilitiesTable, eq(staffTable.facilityId, facilitiesTable.id))
    .where(
      query.data.facilityId != null
        ? eq(staffTable.facilityId, query.data.facilityId)
        : undefined,
    );

  res.json(ListStaffResponse.parse(rows));
});

export default router;

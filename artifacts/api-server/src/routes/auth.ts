import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, staffTable, facilitiesTable } from "@workspace/db";
import { LoginBody, LoginResponse } from "@workspace/api-zod";

const router: IRouter = Router();

router.post("/auth/login", async (req, res): Promise<void> => {
  const parsed = LoginBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [row] = await db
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
    .where(eq(staffTable.phone, parsed.data.phone));

  if (!row) {
    res.status(404).json({ error: "No staff found for this phone number" });
    return;
  }

  res.json(LoginResponse.parse(row));
});

export default router;

import { Router, type IRouter } from "express";
import { db, medicinesTable } from "@workspace/db";
import { ListMedicinesResponse } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/medicines", async (_req, res): Promise<void> => {
  const rows = await db
    .select()
    .from(medicinesTable)
    .orderBy(medicinesTable.name);
  res.json(ListMedicinesResponse.parse(rows));
});

export default router;

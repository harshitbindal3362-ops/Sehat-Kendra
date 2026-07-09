import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, diagnosticsTable } from "@workspace/db";
import {
  ListDiagnosticsParams,
  ListDiagnosticsResponse,
  UpdateDiagnosticParams,
  UpdateDiagnosticBody,
  UpdateDiagnosticResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/facilities/:id/diagnostics", async (req, res): Promise<void> => {
  const params = ListDiagnosticsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const rows = await db
    .select()
    .from(diagnosticsTable)
    .where(eq(diagnosticsTable.facilityId, params.data.id));

  res.json(ListDiagnosticsResponse.parse(rows));
});

router.patch("/diagnostics/:id", async (req, res): Promise<void> => {
  const params = UpdateDiagnosticParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = UpdateDiagnosticBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const [row] = await db
    .update(diagnosticsTable)
    .set({ status: body.data.status, lastAudited: new Date() })
    .where(eq(diagnosticsTable.id, params.data.id))
    .returning();

  if (!row) {
    res.status(404).json({ error: "Diagnostic test not found" });
    return;
  }

  res.json(UpdateDiagnosticResponse.parse(row));
});

export default router;

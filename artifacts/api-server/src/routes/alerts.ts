import { Router, type IRouter } from "express";
import { eq, and, sql } from "drizzle-orm";
import { db, alertsTable, facilitiesTable } from "@workspace/db";
import {
  ListAlertsQueryParams,
  ListAlertsResponse,
  GenerateAlertsBody,
  GenerateAlertsResponse,
  UpdateAlertParams,
  UpdateAlertBody,
  UpdateAlertResponse,
} from "@workspace/api-zod";
import { computeFacilitySnapshot } from "../lib/facilityOverview";

const router: IRouter = Router();

router.get("/alerts", async (req, res): Promise<void> => {
  const query = ListAlertsQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  const conditions = [];
  if (query.data.facilityId != null) {
    conditions.push(eq(alertsTable.facilityId, query.data.facilityId));
  }
  if (query.data.status != null) {
    conditions.push(eq(alertsTable.status, query.data.status));
  }

  const rows = await db
    .select({
      id: alertsTable.id,
      facilityId: alertsTable.facilityId,
      facilityName: facilitiesTable.name,
      type: alertsTable.type,
      severity: alertsTable.severity,
      messageEn: alertsTable.messageEn,
      messageHi: alertsTable.messageHi,
      status: alertsTable.status,
      createdAt: alertsTable.createdAt,
    })
    .from(alertsTable)
    .innerJoin(facilitiesTable, eq(alertsTable.facilityId, facilitiesTable.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(sql`${alertsTable.createdAt} desc`);

  res.json(ListAlertsResponse.parse(rows));
});

router.post("/alerts/generate", async (req, res): Promise<void> => {
  const body = GenerateAlertsBody.safeParse(req.body ?? {});
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const facilities = await db
    .select()
    .from(facilitiesTable)
    .where(
      body.data.facilityId != null
        ? eq(facilitiesTable.id, body.data.facilityId)
        : undefined,
    );

  const created = [];
  for (const facility of facilities) {
    const snapshot = await computeFacilitySnapshot(facility.id);
    if (!snapshot) continue;

    const candidates: {
      type: string;
      severity: string;
      messageEn: string;
      messageHi: string;
    }[] = [];

    if (snapshot.scoreBreakdown.stockoutRatio > 0.2) {
      candidates.push({
        type: "stockout",
        severity: snapshot.scoreBreakdown.stockoutRatio > 0.5 ? "critical" : "warning",
        messageEn: `${Math.round(snapshot.scoreBreakdown.stockoutRatio * 100)}% of medicines are at or below reorder point at ${facility.name}.`,
        messageHi: `${facility.name} में ${Math.round(snapshot.scoreBreakdown.stockoutRatio * 100)}% दवाइयाँ पुनः-आदेश स्तर पर या उससे नीचे हैं।`,
      });
    }
    if (snapshot.scoreBreakdown.doctorAbsenceRate > 0.2) {
      candidates.push({
        type: "understaffed",
        severity: snapshot.scoreBreakdown.doctorAbsenceRate > 0.5 ? "critical" : "warning",
        messageEn: `${Math.round(snapshot.scoreBreakdown.doctorAbsenceRate * 100)}% of rostered staff have not checked in at ${facility.name}.`,
        messageHi: `${facility.name} में ${Math.round(snapshot.scoreBreakdown.doctorAbsenceRate * 100)}% रोस्टर्ड स्टाफ ने चेक-इन नहीं किया।`,
      });
    }
    if (snapshot.scoreBreakdown.bedOverloadRatio > 0.85) {
      candidates.push({
        type: "overcrowded",
        severity: snapshot.scoreBreakdown.bedOverloadRatio > 0.95 ? "critical" : "warning",
        messageEn: `Bed occupancy at ${facility.name} is at ${Math.round(snapshot.scoreBreakdown.bedOverloadRatio * 100)}%.`,
        messageHi: `${facility.name} में बेड अधिभोग ${Math.round(snapshot.scoreBreakdown.bedOverloadRatio * 100)}% है।`,
      });
    }
    if (snapshot.healthScore < 50) {
      candidates.push({
        type: "underperforming",
        severity: "critical",
        messageEn: `${facility.name}'s health score has dropped to ${snapshot.healthScore}. ${snapshot.reasonEn}`,
        messageHi: `${facility.name} का स्वास्थ्य स्कोर घटकर ${snapshot.healthScore} हो गया है। ${snapshot.reasonHi}`,
      });
    }

    for (const candidate of candidates) {
      const [existingOpen] = await db
        .select()
        .from(alertsTable)
        .where(
          and(
            eq(alertsTable.facilityId, facility.id),
            eq(alertsTable.type, candidate.type),
            eq(alertsTable.status, "open"),
          ),
        );
      if (existingOpen) continue;

      const [row] = await db
        .insert(alertsTable)
        .values({ facilityId: facility.id, ...candidate })
        .returning();
      created.push({ ...row, facilityName: facility.name });
    }
  }

  req.log.info({ count: created.length }, "Alerts generated");

  res.json(GenerateAlertsResponse.parse(created));
});

router.patch("/alerts/:id", async (req, res): Promise<void> => {
  const params = UpdateAlertParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = UpdateAlertBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const [row] = await db
    .update(alertsTable)
    .set({ status: body.data.status })
    .where(eq(alertsTable.id, params.data.id))
    .returning();

  if (!row) {
    res.status(404).json({ error: "Alert not found" });
    return;
  }

  const [facility] = await db
    .select()
    .from(facilitiesTable)
    .where(eq(facilitiesTable.id, row.facilityId));

  res.json(
    UpdateAlertResponse.parse({ ...row, facilityName: facility?.name ?? "" }),
  );
});

export default router;

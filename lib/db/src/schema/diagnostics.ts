import { pgTable, serial, integer, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { facilitiesTable } from "./facilities";

export const diagnosticsTable = pgTable("diagnostics", {
  id: serial("id").primaryKey(),
  facilityId: integer("facility_id")
    .notNull()
    .references(() => facilitiesTable.id),
  name: text("name").notNull(),
  status: text("status").notNull().default("available"), // available | unavailable | awaiting_technician
  lastAudited: timestamp("last_audited", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const insertDiagnosticSchema = createInsertSchema(
  diagnosticsTable,
).omit({ id: true });
export type InsertDiagnostic = z.infer<typeof insertDiagnosticSchema>;
export type DiagnosticRow = typeof diagnosticsTable.$inferSelect;

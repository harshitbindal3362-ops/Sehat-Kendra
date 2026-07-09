import { pgTable, serial, text, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { facilitiesTable } from "./facilities";

export const staffTable = pgTable("staff", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  phone: text("phone").notNull().unique(),
  role: text("role").notNull(), // health_worker | medical_officer | district_admin
  facilityId: integer("facility_id").references(() => facilitiesTable.id),
  languagePref: text("language_pref").notNull().default("en"), // en | hi
});

export const insertStaffSchema = createInsertSchema(staffTable).omit({
  id: true,
});
export type InsertStaff = z.infer<typeof insertStaffSchema>;
export type StaffRow = typeof staffTable.$inferSelect;

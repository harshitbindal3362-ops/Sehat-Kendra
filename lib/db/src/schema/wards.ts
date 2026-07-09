import { pgTable, serial, integer, text } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { facilitiesTable } from "./facilities";

export const wardsTable = pgTable("wards", {
  id: serial("id").primaryKey(),
  facilityId: integer("facility_id")
    .notNull()
    .references(() => facilitiesTable.id),
  name: text("name").notNull(),
});

export const insertWardSchema = createInsertSchema(wardsTable).omit({
  id: true,
});
export type InsertWard = z.infer<typeof insertWardSchema>;
export type WardRow = typeof wardsTable.$inferSelect;

export const bedsTable = pgTable("beds", {
  id: serial("id").primaryKey(),
  wardId: integer("ward_id")
    .notNull()
    .references(() => wardsTable.id),
  label: text("label").notNull(),
  status: text("status").notNull().default("vacant"), // vacant | occupied | reserved | cleaning
});

export const insertBedSchema = createInsertSchema(bedsTable).omit({
  id: true,
});
export type InsertBed = z.infer<typeof insertBedSchema>;
export type BedRow = typeof bedsTable.$inferSelect;

import {
  pgTable,
  serial,
  integer,
  text,
  real,
  timestamp,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { facilitiesTable } from "./facilities";
import { medicinesTable } from "./medicines";

export const redistributionSuggestionsTable = pgTable(
  "redistribution_suggestions",
  {
    id: serial("id").primaryKey(),
    sourceFacilityId: integer("source_facility_id")
      .notNull()
      .references(() => facilitiesTable.id),
    destFacilityId: integer("dest_facility_id")
      .notNull()
      .references(() => facilitiesTable.id),
    medicineId: integer("medicine_id")
      .notNull()
      .references(() => medicinesTable.id),
    qty: integer("qty").notNull(),
    reasonEn: text("reason_en").notNull(),
    reasonHi: text("reason_hi").notNull(),
    confidence: real("confidence").notNull(),
    estimatedDaysSaved: real("estimated_days_saved").notNull(),
    status: text("status").notNull().default("suggested"), // suggested | approved | dismissed | in_transit
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
);

export const insertRedistributionSuggestionSchema = createInsertSchema(
  redistributionSuggestionsTable,
).omit({ id: true });
export type InsertRedistributionSuggestion = z.infer<
  typeof insertRedistributionSuggestionSchema
>;
export type RedistributionSuggestionRow =
  typeof redistributionSuggestionsTable.$inferSelect;

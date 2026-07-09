import {
  pgTable,
  serial,
  integer,
  date,
  boolean,
  unique,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { facilitiesTable } from "./facilities";

export const footfallTable = pgTable(
  "footfall",
  {
    id: serial("id").primaryKey(),
    facilityId: integer("facility_id")
      .notNull()
      .references(() => facilitiesTable.id),
    date: date("date", { mode: "string" }).notNull(),
    opd: integer("opd").notNull().default(0),
    emergency: integer("emergency").notNull().default(0),
    maternity: integer("maternity").notNull().default(0),
    locked: boolean("locked").notNull().default(false),
  },
  (table) => [unique().on(table.facilityId, table.date)],
);

export const insertFootfallSchema = createInsertSchema(footfallTable).omit({
  id: true,
});
export type InsertFootfall = z.infer<typeof insertFootfallSchema>;
export type FootfallRow = typeof footfallTable.$inferSelect;

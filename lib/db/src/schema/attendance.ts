import {
  pgTable,
  serial,
  integer,
  date,
  timestamp,
  boolean,
  unique,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { facilitiesTable } from "./facilities";
import { staffTable } from "./staff";

export const attendanceTable = pgTable(
  "attendance",
  {
    id: serial("id").primaryKey(),
    facilityId: integer("facility_id")
      .notNull()
      .references(() => facilitiesTable.id),
    staffId: integer("staff_id")
      .notNull()
      .references(() => staffTable.id),
    date: date("date", { mode: "string" }).notNull(),
    rosterExpected: boolean("roster_expected").notNull().default(true),
    checkInTs: timestamp("check_in_ts", { withTimezone: true }),
    checkOutTs: timestamp("check_out_ts", { withTimezone: true }),
  },
  (table) => [unique().on(table.staffId, table.date)],
);

export const insertAttendanceSchema = createInsertSchema(
  attendanceTable,
).omit({ id: true });
export type InsertAttendance = z.infer<typeof insertAttendanceSchema>;
export type AttendanceRow = typeof attendanceTable.$inferSelect;

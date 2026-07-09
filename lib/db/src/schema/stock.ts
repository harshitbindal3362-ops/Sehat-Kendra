import {
  pgTable,
  serial,
  integer,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { facilitiesTable } from "./facilities";
import { medicinesTable } from "./medicines";
import { staffTable } from "./staff";

export const stockItemsTable = pgTable(
  "stock_items",
  {
    id: serial("id").primaryKey(),
    facilityId: integer("facility_id")
      .notNull()
      .references(() => facilitiesTable.id),
    medicineId: integer("medicine_id")
      .notNull()
      .references(() => medicinesTable.id),
    currentQty: integer("current_qty").notNull().default(0),
    reorderPoint: integer("reorder_point").notNull().default(0),
    lastUpdated: timestamp("last_updated", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedBy: integer("updated_by").references(() => staffTable.id),
  },
  (table) => [unique().on(table.facilityId, table.medicineId)],
);

export const insertStockItemSchema = createInsertSchema(stockItemsTable).omit(
  { id: true },
);
export type InsertStockItem = z.infer<typeof insertStockItemSchema>;
export type StockItemRow = typeof stockItemsTable.$inferSelect;

export const stockLedgerTable = pgTable("stock_ledger", {
  id: serial("id").primaryKey(),
  stockItemId: integer("stock_item_id")
    .notNull()
    .references(() => stockItemsTable.id),
  delta: integer("delta").notNull(),
  reason: text("reason").notNull(), // received | dispensed | expired | adjusted
  timestamp: timestamp("timestamp", { withTimezone: true })
    .notNull()
    .defaultNow(),
  staffId: integer("staff_id")
    .notNull()
    .references(() => staffTable.id),
});

export const insertStockLedgerSchema = createInsertSchema(
  stockLedgerTable,
).omit({ id: true });
export type InsertStockLedger = z.infer<typeof insertStockLedgerSchema>;
export type StockLedgerRow = typeof stockLedgerTable.$inferSelect;

import { pgTable, serial, text } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const medicinesTable = pgTable("medicines", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  unit: text("unit").notNull(),
  category: text("category").notNull(),
});

export const insertMedicineSchema = createInsertSchema(medicinesTable).omit({
  id: true,
});
export type InsertMedicine = z.infer<typeof insertMedicineSchema>;
export type MedicineRow = typeof medicinesTable.$inferSelect;

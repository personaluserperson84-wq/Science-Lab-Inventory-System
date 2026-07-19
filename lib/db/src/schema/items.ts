import { pgTable, serial, text, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const itemsTable = pgTable("items", {
  id: serial("id").primaryKey(),
  itemCode: text("item_code").notNull().unique(),
  barcode: text("barcode").notNull().unique(),
  name: text("name").notNull(),
  category: text("category").notNull(),
  description: text("description"),
  quantity: integer("quantity").notNull().default(0),
  availableStock: integer("available_stock").notNull().default(0),
  unit: text("unit").notNull(),
  storageLocation: text("storage_location"),
  status: text("status").notNull().default("available"),
  dateAdded: timestamp("date_added").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertItemSchema = createInsertSchema(itemsTable).omit({
  id: true,
  itemCode: true,
  barcode: true,
  dateAdded: true,
  updatedAt: true,
  availableStock: true,
});

export type InsertItem = z.infer<typeof insertItemSchema>;
export type Item = typeof itemsTable.$inferSelect;

import { pgTable, serial, text, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const returnsTable = pgTable("returns", {
  id: serial("id").primaryKey(),
  returnCode: text("return_code").notNull().unique(),
  borrowId: integer("borrow_id").notNull(),
  borrowCode: text("borrow_code").notNull(),
  borrowerName: text("borrower_name").notNull(),
  itemId: integer("item_id").notNull(),
  itemName: text("item_name").notNull(),
  itemBarcode: text("item_barcode").notNull(),
  quantityReturned: integer("quantity_returned").notNull(),
  returnDate: text("return_date").notNull(),
  condition: text("condition").notNull(),
  remarks: text("remarks"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertReturnSchema = createInsertSchema(returnsTable).omit({
  id: true,
  returnCode: true,
  borrowCode: true,
  borrowerName: true,
  itemName: true,
  itemBarcode: true,
  createdAt: true,
});

export type InsertReturn = z.infer<typeof insertReturnSchema>;
export type Return = typeof returnsTable.$inferSelect;

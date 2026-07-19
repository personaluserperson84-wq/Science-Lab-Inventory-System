import { pgTable, serial, text, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const borrowsTable = pgTable("borrows", {
  id: serial("id").primaryKey(),
  borrowCode: text("borrow_code").notNull().unique(),
  borrowerName: text("borrower_name").notNull(),
  studentId: text("student_id").notNull(),
  gradeSection: text("grade_section").notNull(),
  teacher: text("teacher").notNull(),
  subject: text("subject").notNull(),
  itemId: integer("item_id").notNull(),
  itemName: text("item_name").notNull(),
  itemBarcode: text("item_barcode").notNull(),
  quantity: integer("quantity").notNull(),
  borrowDate: text("borrow_date").notNull(),
  dueDate: text("due_date").notNull(),
  returnDate: text("return_date"),
  status: text("status").notNull().default("borrowed"),
  remarks: text("remarks"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertBorrowSchema = createInsertSchema(borrowsTable).omit({
  id: true,
  borrowCode: true,
  itemName: true,
  itemBarcode: true,
  returnDate: true,
  status: true,
  createdAt: true,
});

export type InsertBorrow = z.infer<typeof insertBorrowSchema>;
export type Borrow = typeof borrowsTable.$inferSelect;

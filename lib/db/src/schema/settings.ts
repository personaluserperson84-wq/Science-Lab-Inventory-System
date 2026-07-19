import { pgTable, serial, text } from "drizzle-orm/pg-core";

export const settingsTable = pgTable("settings", {
  id: serial("id").primaryKey(),
  schoolName: text("school_name").notNull().default("Science Laboratory"),
  logoUrl: text("logo_url"),
  adminUsername: text("admin_username").notNull().default("admin"),
  adminPasswordHash: text("admin_password_hash").notNull(),
});

export type Settings = typeof settingsTable.$inferSelect;

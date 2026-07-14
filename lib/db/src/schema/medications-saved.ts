import { pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";

/** Medications a user has saved from lookups or manual entry. */
export const savedMedicationsTable = pgTable("saved_medications", {
  id: serial("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  aiExplanation: text("ai_explanation"),
  source: text("source").notNull().default("lookup").$type<"lookup" | "manual">(),
  userNotes: text("user_notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertSavedMedicationSchema = createInsertSchema(savedMedicationsTable).omit({
  id: true,
  createdAt: true,
});
export type InsertSavedMedication = z.infer<typeof insertSavedMedicationSchema>;
export type SavedMedication = typeof savedMedicationsTable.$inferSelect;

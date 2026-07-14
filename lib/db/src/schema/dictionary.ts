import { pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const dictionaryEntriesTable = pgTable("dictionary_entries", {
  id: serial("id").primaryKey(),
  term: text("term").notNull().unique(),
  definition: text("definition").notNull(),
  simpleExplanation: text("simple_explanation").notNull(),
  pronunciation: text("pronunciation"),
  relatedTerms: text("related_terms").array(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertDictionaryEntrySchema = createInsertSchema(
  dictionaryEntriesTable
).omit({ id: true, createdAt: true });

export type InsertDictionaryEntry = z.infer<typeof insertDictionaryEntrySchema>;
export type DictionaryEntry = typeof dictionaryEntriesTable.$inferSelect;

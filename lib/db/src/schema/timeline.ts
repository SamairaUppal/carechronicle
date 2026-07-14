import { pgTable, serial, text, date, timestamp } from "drizzle-orm/pg-core";
import { usersTable } from "./users";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const TIMELINE_CATEGORIES = [
  "appointment",
  "medication",
  "lab_result",
  "symptom",
  "procedure",
  "diagnosis",
  "other",
] as const;

export type TimelineCategory = (typeof TIMELINE_CATEGORIES)[number];

export const timelineEntriesTable = pgTable("timeline_entries", {
  id: serial("id").primaryKey(),
  userId: text("user_id").references(() => usersTable.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description"),
  category: text("category").notNull().$type<TimelineCategory>(),
  eventDate: date("event_date").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertTimelineEntrySchema = createInsertSchema(
  timelineEntriesTable
).omit({ id: true, createdAt: true });

export type InsertTimelineEntry = z.infer<typeof insertTimelineEntrySchema>;
export type TimelineEntry = typeof timelineEntriesTable.$inferSelect;

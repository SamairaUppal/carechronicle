import { pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";

/** Saved medical report uploads and their AI analyses. */
export const reportAnalysesTable = pgTable("report_analyses", {
  id: serial("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  fileName: text("file_name").notNull(),
  aiAnalysis: text("ai_analysis").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertReportAnalysisSchema = createInsertSchema(reportAnalysesTable).omit({
  id: true,
  createdAt: true,
});
export type InsertReportAnalysis = z.infer<typeof insertReportAnalysisSchema>;
export type ReportAnalysis = typeof reportAnalysesTable.$inferSelect;

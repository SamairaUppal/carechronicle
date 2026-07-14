import { Router } from "express";
import { db } from "@workspace/db";
import {
  conversationsTable,
  reportAnalysesTable,
  timelineEntriesTable,
  savedMedicationsTable,
} from "@workspace/db/schema";
import { eq, desc } from "drizzle-orm";
import { requireAuth, type AuthedRequest } from "../middlewares/requireAuth";

const router = Router();

// GET /api/dashboard — aggregated summary for the dashboard page
router.get("/dashboard", requireAuth, async (req, res) => {
  const userId = (req as AuthedRequest).userId;

  const [conversations, reports, timeline, medications] = await Promise.all([
    db
      .select()
      .from(conversationsTable)
      .where(eq(conversationsTable.userId, userId))
      .orderBy(desc(conversationsTable.updatedAt))
      .limit(5),
    db
      .select()
      .from(reportAnalysesTable)
      .where(eq(reportAnalysesTable.userId, userId))
      .orderBy(desc(reportAnalysesTable.createdAt))
      .limit(5),
    db
      .select()
      .from(timelineEntriesTable)
      .where(eq(timelineEntriesTable.userId, userId))
      .orderBy(desc(timelineEntriesTable.eventDate))
      .limit(5),
    db
      .select()
      .from(savedMedicationsTable)
      .where(eq(savedMedicationsTable.userId, userId))
      .orderBy(desc(savedMedicationsTable.createdAt))
      .limit(5),
  ]);

  res.json({ conversations, reports, timeline, medications });
});

export default router;

import { Router } from "express";
import { db } from "@workspace/db";
import { reportAnalysesTable } from "@workspace/db/schema";
import { eq, and, desc } from "drizzle-orm";
import { requireAuth, type AuthedRequest } from "../middlewares/requireAuth";
import { z } from "zod";

const router = Router();

// GET /api/reports/history
router.get("/reports/history", requireAuth, async (req, res) => {
  const userId = (req as AuthedRequest).userId;
  const reports = await db
    .select()
    .from(reportAnalysesTable)
    .where(eq(reportAnalysesTable.userId, userId))
    .orderBy(desc(reportAnalysesTable.createdAt));
  res.json(reports);
});

// GET /api/reports/history/:id
router.get("/reports/history/:id", requireAuth, async (req, res) => {
  const userId = (req as AuthedRequest).userId;
  const id = Number(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [report] = await db
    .select()
    .from(reportAnalysesTable)
    .where(and(eq(reportAnalysesTable.id, id), eq(reportAnalysesTable.userId, userId)));

  if (!report) { res.status(404).json({ error: "Not found" }); return; }
  res.json(report);
});

// POST /api/reports/history — save a completed analysis
router.post("/reports/history", requireAuth, async (req, res) => {
  const userId = (req as AuthedRequest).userId;

  const Schema = z.object({
    fileName: z.string().min(1),
    aiAnalysis: z.string().min(1),
  });

  const parsed = Schema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid body" }); return; }

  const [saved] = await db
    .insert(reportAnalysesTable)
    .values({ userId, ...parsed.data })
    .returning();

  res.status(201).json(saved);
});

// DELETE /api/reports/history/:id
router.delete("/reports/history/:id", requireAuth, async (req, res) => {
  const userId = (req as AuthedRequest).userId;
  const id = Number(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [report] = await db
    .select()
    .from(reportAnalysesTable)
    .where(and(eq(reportAnalysesTable.id, id), eq(reportAnalysesTable.userId, userId)));

  if (!report) { res.status(404).json({ error: "Not found" }); return; }

  await db.delete(reportAnalysesTable).where(eq(reportAnalysesTable.id, id));
  res.status(204).end();
});

export default router;

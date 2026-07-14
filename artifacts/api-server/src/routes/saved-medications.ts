import { Router } from "express";
import { db } from "@workspace/db";
import { savedMedicationsTable } from "@workspace/db/schema";
import { eq, and, desc } from "drizzle-orm";
import { requireAuth, type AuthedRequest } from "../middlewares/requireAuth";
import { z } from "zod";

const router = Router();

// GET /api/saved-medications
router.get("/saved-medications", requireAuth, async (req, res) => {
  const userId = (req as AuthedRequest).userId;
  const meds = await db
    .select()
    .from(savedMedicationsTable)
    .where(eq(savedMedicationsTable.userId, userId))
    .orderBy(desc(savedMedicationsTable.createdAt));
  res.json(meds);
});

// POST /api/saved-medications
router.post("/saved-medications", requireAuth, async (req, res) => {
  const userId = (req as AuthedRequest).userId;

  const Schema = z.object({
    name: z.string().min(1).max(200),
    aiExplanation: z.string().optional(),
    source: z.enum(["lookup", "manual"]).default("lookup"),
    userNotes: z.string().optional(),
  });

  const parsed = Schema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid body" }); return; }

  const [saved] = await db
    .insert(savedMedicationsTable)
    .values({ userId, ...parsed.data })
    .returning();

  res.status(201).json(saved);
});

// DELETE /api/saved-medications/:id
router.delete("/saved-medications/:id", requireAuth, async (req, res) => {
  const userId = (req as AuthedRequest).userId;
  const id = Number(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [med] = await db
    .select()
    .from(savedMedicationsTable)
    .where(and(eq(savedMedicationsTable.id, id), eq(savedMedicationsTable.userId, userId)));

  if (!med) { res.status(404).json({ error: "Not found" }); return; }

  await db.delete(savedMedicationsTable).where(eq(savedMedicationsTable.id, id));
  res.status(204).end();
});

export default router;

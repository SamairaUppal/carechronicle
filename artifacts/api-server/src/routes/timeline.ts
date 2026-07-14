import { Router, type Request, type Response } from "express";
import { db, timelineEntriesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { TIMELINE_CATEGORIES } from "@workspace/db";

const router = Router();

const TimelineInputSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  category: z.enum(TIMELINE_CATEGORIES),
  eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

// GET /health-timeline
router.get("/health-timeline", async (req: Request, res: Response) => {
  try {
    const entries = await db
      .select()
      .from(timelineEntriesTable)
      .orderBy(timelineEntriesTable.eventDate);
    res.json(
      entries.map((e) => ({
        id: e.id,
        title: e.title,
        description: e.description,
        category: e.category,
        eventDate: e.eventDate,
        createdAt: e.createdAt?.toISOString(),
      }))
    );
  } catch (err) {
    req.log.error({ err }, "Failed to list timeline entries");
    res.status(500).json({ error: "Failed to list timeline entries" });
  }
});

// POST /health-timeline
router.post("/health-timeline", async (req: Request, res: Response) => {
  const parsed = TimelineInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input", details: parsed.error.issues });
    return;
  }

  try {
    const [entry] = await db
      .insert(timelineEntriesTable)
      .values(parsed.data)
      .returning();
    res.status(201).json({
      id: entry.id,
      title: entry.title,
      description: entry.description,
      category: entry.category,
      eventDate: entry.eventDate,
      createdAt: entry.createdAt?.toISOString(),
    });
  } catch (err) {
    req.log.error({ err }, "Failed to create timeline entry");
    res.status(500).json({ error: "Failed to create timeline entry" });
  }
});

// DELETE /health-timeline/:id
router.delete("/health-timeline/:id", async (req: Request, res: Response) => {
  const id = parseInt(req.params.id as string, 10);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }

  try {
    await db.delete(timelineEntriesTable).where(eq(timelineEntriesTable.id, id));
    res.status(204).end();
  } catch (err) {
    req.log.error({ err }, "Failed to delete timeline entry");
    res.status(500).json({ error: "Failed to delete timeline entry" });
  }
});

export default router;

import { Router } from "express";
import { db } from "@workspace/db";
import { userSettingsTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { requireAuth, type AuthedRequest } from "../middlewares/requireAuth";
import { z } from "zod";

const router = Router();

// GET /api/settings
router.get("/settings", requireAuth, async (req, res) => {
  const userId = (req as AuthedRequest).userId;
  const [settings] = await db
    .select()
    .from(userSettingsTable)
    .where(eq(userSettingsTable.userId, userId));

  if (!settings) {
    // Auto-create defaults
    const [created] = await db
      .insert(userSettingsTable)
      .values({ userId, preferredLanguage: "en", theme: "dark" })
      .returning();
    res.json(created);
    return;
  }
  res.json(settings);
});

// PUT /api/settings
router.put("/settings", requireAuth, async (req, res) => {
  const userId = (req as AuthedRequest).userId;

  const Schema = z.object({
    preferredLanguage: z.enum(["en", "hi", "es", "zh"]).optional(),
    theme: z.enum(["light", "dark"]).optional(),
  });

  const parsed = Schema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid body" }); return; }

  const [updated] = await db
    .insert(userSettingsTable)
    .values({ userId, preferredLanguage: "en", theme: "dark", ...parsed.data })
    .onConflictDoUpdate({
      target: userSettingsTable.userId,
      set: { ...parsed.data, updatedAt: new Date() },
    })
    .returning();

  res.json(updated);
});

export default router;

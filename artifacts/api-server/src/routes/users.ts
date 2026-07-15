import { Router } from "express";
import { getAuth } from "@clerk/express";
import { db } from "@workspace/db";
import { usersTable, userSettingsTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { z } from "zod";

const router = Router();

// POST /api/users/sync — JIT-provision user row from Clerk claims
router.post("/users/sync", async (req, res) => {
  const auth = getAuth(req);
  const userId = auth?.userId;
  if (!userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const SyncSchema = z.object({
    name: z.string().optional(),
    email: z.string().email(),
  });

  const parsed = SyncSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid body" });
    return;
  }

  const { name, email } = parsed.data;

  // Upsert user — on conflict only update email, never overwrite a name the user set
  await db
    .insert(usersTable)
    .values({ id: userId, name: name ?? null, email })
    .onConflictDoUpdate({
      target: usersTable.id,
      set: { email },
    });

  // Ensure settings row exists
  await db
    .insert(userSettingsTable)
    .values({ userId, preferredLanguage: "en", theme: "dark" })
    .onConflictDoNothing();

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId));
  res.json(user);
});

// GET /api/users/me — return the current user's DB record
router.get("/users/me", async (req, res) => {
  const auth = getAuth(req);
  const userId = auth?.userId;
  if (!userId) { res.status(401).json({ error: "Unauthorized" }); return; }
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId));
  if (!user) { res.status(404).json({ error: "Not found" }); return; }
  res.json(user);
});

// PUT /api/users/name — update display name in our DB
router.put("/users/name", async (req, res) => {
  const auth = getAuth(req);
  const userId = auth?.userId;
  if (!userId) { res.status(401).json({ error: "Unauthorized" }); return; }

  const Schema = z.object({ name: z.string().min(1).max(100) });
  const parsed = Schema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid body" }); return; }

  await db
    .update(usersTable)
    .set({ name: parsed.data.name })
    .where(eq(usersTable.id, userId));

  res.json({ ok: true });
});

export default router;

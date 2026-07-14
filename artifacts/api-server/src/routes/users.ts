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

  // Upsert user
  await db
    .insert(usersTable)
    .values({ id: userId, name: name ?? null, email })
    .onConflictDoUpdate({
      target: usersTable.id,
      set: { name: name ?? null, email },
    });

  // Ensure settings row exists
  await db
    .insert(userSettingsTable)
    .values({ userId, preferredLanguage: "en", theme: "dark" })
    .onConflictDoNothing();

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId));
  res.json(user);
});

export default router;

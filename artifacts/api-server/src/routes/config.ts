import { Router } from "express";

const router = Router();

// Returns the Clerk publishable key (a public value — safe to expose to clients)
router.get("/config", (_req, res) => {
  const clerkPublishableKey = process.env.CLERK_PUBLISHABLE_KEY ?? "";
  res.json({ clerkPublishableKey });
});

export default router;

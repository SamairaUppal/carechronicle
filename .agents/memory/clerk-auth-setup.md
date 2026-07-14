---
name: Clerk Auth Setup
description: How Clerk is wired in VitaLens (api-server + healthguide-ai)
---

## Rules
- publishableKeyFromHost from @clerk/react/internal — never raw env var in frontend
- Routes: /sign-in/*? and /sign-up/*? (/*? required for Clerk OAuth sub-paths)
- Web auth is cookie-based — no getToken(), no Authorization header on fetch calls
- UserSync component (in Layout) JIT-provisions /api/users/sync on every sign-in
- clerkMiddleware added to Express before body parsers

**Why:** Replit-managed Clerk requires proxy middleware in production; dev hits FAPI directly.

---
name: User Account System
description: Database schema and API routes for VitaLens user accounts
---

## DB Tables Added
- users (Clerk userId PK, name, email)
- conversations (userId FK, openaiThreadId, title, updatedAt)
- messages (conversationId FK, userId FK, role, content, citations jsonb, fileIds jsonb)
- report_analyses (userId FK, fileName, aiAnalysis text)
- saved_medications (userId FK, name, aiExplanation, source, userNotes)
- user_settings (userId PK, preferredLanguage, theme)
- timeline_entries: added nullable userId FK

## API Routes (all under /api/)
- POST /users/sync — JIT provision user from Clerk claims
- GET/POST /conversations, DELETE/PATCH /conversations/:id
- GET/POST /conversations/:id/messages — SSE streaming
- GET/POST/DELETE /reports/history/:id
- GET/POST/DELETE /saved-medications/:id
- GET/PUT /settings
- GET /dashboard — top-5 of each entity

## Frontend Pages
- /landing — unauthenticated home
- /dashboard — authenticated home with quick actions + 4-card grid
- /settings — language/theme prefs + account info
- chat.tsx — uses /api/conversations (conversations sidebar + SSE streaming)
- reports.tsx — Upload tab + History tab

**Why:** requireAuth middleware uses getAuth(req).userId from @clerk/express.

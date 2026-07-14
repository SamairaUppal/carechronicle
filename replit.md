# HealthGuide AI

An AI-powered health literacy assistant that helps users understand complex medical information — lab results, diagnoses, medications, and research papers — in plain language.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/healthguide-ai run dev` — run the frontend (auto-assigned port)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string (auto-managed by Replit)
- Required env: `OPENAI_API_KEY` — OpenAI API key (stored as Replit Secret)

## Vector Store Configuration

Edit `config.json` at the project root to set your pre-existing OpenAI vector store ID:

```json
{ "vector_store_id": "vs_abc123..." }
```

If left empty, the assistant still works — users can upload their own documents in chat.

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- Frontend: React + Vite, TanStack Query, Tailwind CSS, Wouter
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod v3, drizzle-zod
- AI: OpenAI Assistants API (gpt-4o) with file_search tool + streaming SSE
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — single source of truth for API contracts
- `lib/db/src/schema/` — Drizzle DB schema (timeline_entries, dictionary_entries)
- `artifacts/api-server/src/routes/` — Express route handlers
- `artifacts/api-server/src/lib/openai.ts` — OpenAI client + assistant initialization
- `artifacts/healthguide-ai/src/` — React frontend (Chat, Timeline, Dictionary pages)
- `config.json` — vector store ID configuration

## Architecture decisions

- The OpenAI assistant is initialized in the background on server startup (non-blocking) so the health check passes immediately.
- Streaming chat uses raw SSE via fetch in the frontend, not React Query hooks, since React Query doesn't handle SSE natively.
- File uploads go directly to OpenAI with `purpose="assistants"` and are attached per-message — the corpus vector store is never modified.
- Medical term lookups are cached in the `dictionary_entries` table to avoid redundant OpenAI API calls.
- Dark mode is the default; users can toggle via the sidebar.

## Product

- **Chat** — Streaming AI responses with expandable citation references, file upload, and starter questions
- **Health Timeline** — Chronological log of health events (appointments, medications, lab results, diagnoses)
- **Medical Dictionary** — AI-powered term lookup with simple explanations, pronunciation, and related terms

## User preferences

_Populate as you build._

## Gotchas

- After any OpenAPI spec change, run codegen before implementing routes or frontend changes
- The `threadId` Express param must be cast with `as string` due to Express types returning `string | string[]`
- `zod/v4` import path doesn't work in the api-server — use `zod` directly
- File upload is NOT in the OpenAPI spec (multipart/form-data causes codegen issues) — it's a plain Express route at `POST /api/upload`

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details

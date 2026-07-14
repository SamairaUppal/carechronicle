import { Router, type Request, type Response } from "express";
import { db, dictionaryEntriesTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { z } from "zod";
import { openai, getAssistantId, isReady } from "../lib/openai";

const router = Router();

const LookupSchema = z.object({
  term: z.string().min(1),
});

// GET /dictionary — list recent entries
router.get("/dictionary", async (req: Request, res: Response) => {
  try {
    const entries = await db
      .select()
      .from(dictionaryEntriesTable)
      .orderBy(desc(dictionaryEntriesTable.createdAt))
      .limit(50);
    res.json(
      entries.map((e) => ({
        id: e.id,
        term: e.term,
        definition: e.definition,
        simpleExplanation: e.simpleExplanation,
        pronunciation: e.pronunciation,
        relatedTerms: e.relatedTerms ?? [],
        createdAt: e.createdAt?.toISOString(),
      }))
    );
  } catch (err) {
    req.log.error({ err }, "Failed to list dictionary entries");
    res.status(500).json({ error: "Failed to list dictionary entries" });
  }
});

// POST /dictionary/lookup — look up or fetch a medical term
router.post("/dictionary/lookup", async (req: Request, res: Response) => {
  const parsed = LookupSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }

  const { term } = parsed.data;

  // Check cache first
  try {
    const cached = await db
      .select()
      .from(dictionaryEntriesTable)
      .where(eq(dictionaryEntriesTable.term, term.toLowerCase().trim()))
      .limit(1);

    if (cached.length > 0) {
      const e = cached[0];
      res.json({
        id: e.id,
        term: e.term,
        definition: e.definition,
        simpleExplanation: e.simpleExplanation,
        pronunciation: e.pronunciation,
        relatedTerms: e.relatedTerms ?? [],
        createdAt: e.createdAt?.toISOString(),
      });
      return;
    }
  } catch (err) {
    req.log.warn({ err }, "Cache lookup failed, proceeding to OpenAI");
  }

  // Use OpenAI to generate definition
  if (!isReady()) {
    res.status(503).json({ error: "Assistant not ready yet" });
    return;
  }

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content:
            "You are a medical dictionary. Respond ONLY with valid JSON in this exact format: { \"term\": string, \"definition\": string (technical medical definition), \"simpleExplanation\": string (plain language for patients), \"pronunciation\": string | null (phonetic pronunciation), \"relatedTerms\": string[] (2-4 related medical terms) }",
        },
        {
          role: "user",
          content: `Define the medical term: "${term}"`,
        },
      ],
      response_format: { type: "json_object" },
    });

    const raw = JSON.parse(completion.choices[0].message.content || "{}") as {
      term?: string;
      definition?: string;
      simpleExplanation?: string;
      pronunciation?: string | null;
      relatedTerms?: string[];
    };

    const normalizedTerm = term.toLowerCase().trim();
    const entry = {
      term: normalizedTerm,
      definition: raw.definition ?? "Definition not available",
      simpleExplanation:
        raw.simpleExplanation ?? "Simple explanation not available",
      pronunciation: raw.pronunciation ?? null,
      relatedTerms: raw.relatedTerms ?? [],
    };

    const [saved] = await db
      .insert(dictionaryEntriesTable)
      .values(entry)
      .onConflictDoUpdate({
        target: dictionaryEntriesTable.term,
        set: {
          definition: entry.definition,
          simpleExplanation: entry.simpleExplanation,
          pronunciation: entry.pronunciation,
          relatedTerms: entry.relatedTerms,
        },
      })
      .returning();

    res.json({
      id: saved.id,
      term: saved.term,
      definition: saved.definition,
      simpleExplanation: saved.simpleExplanation,
      pronunciation: saved.pronunciation,
      relatedTerms: saved.relatedTerms ?? [],
      createdAt: saved.createdAt?.toISOString(),
    });
  } catch (err) {
    req.log.error({ err }, "Failed to look up medical term");
    res.status(500).json({ error: "Failed to look up medical term" });
  }
});

export default router;

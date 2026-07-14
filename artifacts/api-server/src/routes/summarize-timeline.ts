import { Router, type Request, type Response } from "express";
import { db, timelineEntriesTable } from "@workspace/db";
import { openai } from "../lib/openai";
import { orderBy } from "drizzle-orm";

const router = Router();

const LANG_INSTRUCTIONS: Record<string, string> = {
  en: "",
  hi: "IMPORTANT: Respond entirely in Hindi (हिन्दी) using Devanagari script.",
  es: "IMPORTANT: Respond entirely in Spanish (Español).",
  zh: "IMPORTANT: Respond entirely in Simplified Chinese (简体中文).",
};

// POST /health-timeline/summarize — streams an AI health progress summary
router.post("/health-timeline/summarize", async (req: Request, res: Response) => {
  const lang = (req.query.lang as string) || "en";
  const langInstruction = LANG_INSTRUCTIONS[lang] ? `\n\n${LANG_INSTRUCTIONS[lang]}` : "";
  try {
    const entries = await db
      .select()
      .from(timelineEntriesTable)
      .orderBy(timelineEntriesTable.eventDate);

    if (entries.length === 0) {
      res.status(400).json({ error: "No timeline entries to summarize" });
      return;
    }

    const entriesText = entries
      .map(
        (e) =>
          `- [${e.eventDate}] (${e.category.replace("_", " ")}): ${e.title}${e.description ? " — " + e.description : ""}`
      )
      .join("\n");

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders();

    const stream = await openai.chat.completions.create({
      model: "gpt-4o",
      stream: true,
      messages: [
        {
          role: "system",
          content:
            "You are a compassionate health literacy assistant. You help patients understand their own medical history in clear, plain language. Never diagnose — always recommend speaking with a healthcare provider.",
        },
        {
          role: "user",
          content: `Here is a patient's health timeline:\n\n${entriesText}\n\nPlease write a warm, easy-to-understand health progress summary with these sections:\n\n## Overview\nA brief 2–3 sentence narrative of the patient's health journey based on the timeline.\n\n## Key Milestones\nThe most significant events and what they suggest about the patient's health trajectory.\n\n## Patterns & Trends\nAny recurring themes, patterns, or connections between entries worth noting.\n\n## Areas to Discuss with Your Doctor\n3–5 specific points from this timeline the patient should bring up at their next appointment.\n\n## Encouragement\nA short, genuine closing note acknowledging the patient's effort in tracking their health.\n\nKeep the tone warm, clear, and never alarming.${langInstruction}`,
        },
      ],
    });

    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta?.content;
      if (delta) {
        res.write(`data: ${JSON.stringify({ type: "delta", text: delta })}\n\n`);
      }
      if (chunk.choices[0]?.finish_reason === "stop") {
        res.write(`data: ${JSON.stringify({ type: "done" })}\n\n`);
      }
    }

    res.end();
  } catch (err) {
    res.write(`data: ${JSON.stringify({ type: "error", error: "Failed to generate summary" })}\n\n`);
    res.end();
  }
});

export default router;

import { Router, type Request, type Response } from "express";
import { openai } from "../lib/openai";
import { z } from "zod";

const router = Router();

const LANG_INSTRUCTIONS: Record<string, string> = {
  en: "",
  hi: "\n\nIMPORTANT: Respond entirely in Hindi (हिन्दी) using Devanagari script.",
  es: "\n\nIMPORTANT: Respond entirely in Spanish (Español).",
  zh: "\n\nIMPORTANT: Respond entirely in Simplified Chinese (简体中文).",
};

const LookupSchema = z.object({ name: z.string().min(1).max(200) });

// POST /medicines/lookup — streams structured medicine info
router.post("/medicines/lookup", async (req: Request, res: Response) => {
  const parsed = LookupSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Medicine name is required" });
    return;
  }

  const lang = (req.query.lang as string) || "en";
  const langInstruction = LANG_INSTRUCTIONS[lang] ?? "";

  const { name } = parsed.data;

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders();

  try {
    const prompt = `Provide comprehensive, patient-friendly information about the medication: **${name}**

Structure your response with these exact sections:

## What It Is
What type of medication this is (e.g. antibiotic, blood pressure medication, etc.) and its generic and brand names if applicable.

## What It's Used For
The primary and common secondary medical conditions or symptoms this medication treats or manages. Be specific and clear.

## Dosage & Serving
Typical dosage ranges for adults (and children if relevant), how it's taken (tablet, liquid, injection, etc.), how often, and with or without food. Note that actual dosage must be set by a doctor.

## Common Side Effects
List the most frequently reported side effects patients experience. Separate mild/common from more notable ones.

## Serious Warnings
Any important warnings, contraindications, or serious side effects that require immediate medical attention. Include any black box warnings if applicable.

## Drug Interactions
Key medications, supplements, or foods that interact with this drug and why they matter.

## Prescription Status
Whether this is prescription-only, over-the-counter, or controlled. Include any special storage requirements.

## Tips for Taking It
Practical patient tips: what to do if you miss a dose, how to take it correctly, what to avoid while on it.

---
Always remind the reader to follow their doctor's or pharmacist's specific instructions, as individual needs vary.${langInstruction}`;

    const stream = await openai.chat.completions.create({
      model: "gpt-4o",
      stream: true,
      messages: [
        {
          role: "system",
          content:
            "You are CareChronicle, a health literacy assistant. Provide accurate, clear, patient-friendly medication information. Never replace a pharmacist or doctor — always encourage professional consultation.",
        },
        { role: "user", content: prompt },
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
    res.write(`data: ${JSON.stringify({ type: "error", error: "Failed to look up medicine" })}\n\n`);
    res.end();
  }
});

export default router;

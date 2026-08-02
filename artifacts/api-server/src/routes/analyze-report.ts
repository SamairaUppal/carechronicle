import { Router, type Request, type Response } from "express";
import multer from "multer";
import { openai, getAssistantId, isReady } from "../lib/openai";
import { toFile } from "openai";
import { logger } from "../lib/logger";
import { getAuth } from "@clerk/express";
import { requireAuth, type AuthedRequest } from "../middlewares/requireAuth";
import { db } from "@workspace/db";
import { reportAnalysesTable } from "@workspace/db/schema";

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
});

const ANALYSIS_PROMPT = `Please analyze this medical report/document thoroughly and structure your response with these exact sections:

## What This Report Shows
Explain what type of document this is and what it's measuring or reporting on, in plain language a patient can understand.

## Key Findings
List the most important values, results, or information from the report. For lab results, indicate which values are normal, elevated, or low. Use simple language.

## What This Means For You
Explain what these findings mean for the patient's health in practical, reassuring terms. Avoid alarm but be honest.

## Recommended Next Steps
List 3–5 concrete action items the patient should consider based on these results.

## Questions to Ask Your Doctor
Provide 5–7 specific, thoughtful questions the patient should bring to their next appointment based on this report.

---
Remember: You are helping the patient understand their report, not diagnosing or prescribing. Always remind them to discuss findings with their healthcare provider.`;

const LANG_INSTRUCTIONS: Record<string, string> = {
  en: "",
  hi: "\n\nIMPORTANT: Respond entirely in Hindi (हिन्दी) using Devanagari script.",
  es: "\n\nIMPORTANT: Respond entirely in Spanish (Español).",
  zh: "\n\nIMPORTANT: Respond entirely in Simplified Chinese (简体中文).",
};

router.post(
  "/analyze-report",
  upload.single("file"),
  async (req: Request, res: Response) => {
    if (!req.file) {
      res.status(400).json({ error: "No file provided" });
      return;
    }

    const lang = (req.query.lang as string) || "en";
    const langInstruction = LANG_INSTRUCTIONS[lang] ?? "";
    const userId = getAuth(req)?.userId ?? null;

    const assistantId = getAssistantId();
    if (!isReady() || !assistantId) {
      res.status(503).json({ error: "Assistant not ready yet, please retry" });
      return;
    }

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders();

    let uploadedFileId: string | null = null;
    let threadId: string | null = null;

    try {
      res.write(`data: ${JSON.stringify({ type: "status", text: "Uploading document..." })}\n\n`);

      const file = await toFile(
        new Blob([new Uint8Array(req.file.buffer)], { type: req.file.mimetype }),
        req.file.originalname
      );

      const isImage = req.file.mimetype.startsWith("image/");
      const uploaded = await openai.files.create({ file, purpose: "assistants" });
      uploadedFileId = uploaded.id;

      res.write(`data: ${JSON.stringify({ type: "status", text: "Analyzing report..." })}\n\n`);

      const thread = await openai.beta.threads.create();
      threadId = thread.id;

      if (isImage) {
        await openai.beta.threads.messages.create(threadId, {
          role: "user",
          content: [
            { type: "image_file", image_file: { file_id: uploadedFileId } },
            { type: "text", text: ANALYSIS_PROMPT + langInstruction },
          ],
        });
      } else {
        await openai.beta.threads.messages.create(threadId, {
          role: "user",
          content: ANALYSIS_PROMPT + langInstruction,
          attachments: [{ file_id: uploadedFileId, tools: [{ type: "file_search" }] }],
        });
      }

      const stream = openai.beta.threads.runs.stream(threadId, { assistant_id: assistantId });

      let fullText = "";

      for await (const event of stream) {
        if (event.event === "thread.message.delta") {
          const delta = event.data.delta;
          if (delta.content) {
            for (const part of delta.content) {
              if (part.type === "text" && part.text?.value) {
                fullText += part.text.value;
                res.write(`data: ${JSON.stringify({ type: "delta", text: part.text.value })}\n\n`);
              }
            }
          }
        }

        if (event.event === "thread.message.completed") {
          const msg = event.data;
          const textContent = msg.content
            .filter((c) => c.type === "text")
            .map((c) => (c.type === "text" ? c.text.value : ""))
            .join("");

          // Save to history if user is authenticated
          if (userId && textContent) {
            try {
              const [saved] = await db
                .insert(reportAnalysesTable)
                .values({ userId, fileName: req.file!.originalname, aiAnalysis: textContent })
                .returning();
              res.write(`data: ${JSON.stringify({ type: "done", content: textContent, filename: req.file!.originalname, savedId: saved.id })}\n\n`);
            } catch (saveErr) {
              logger.error({ saveErr }, "Failed to save report analysis");
              res.write(`data: ${JSON.stringify({ type: "done", content: textContent, filename: req.file!.originalname })}\n\n`);
            }
          } else {
            res.write(`data: ${JSON.stringify({ type: "done", content: textContent, filename: req.file!.originalname })}\n\n`);
          }
        }

        if (event.event === "thread.run.failed") {
          const run = event.data;
          res.write(`data: ${JSON.stringify({ type: "error", error: run.last_error?.message ?? "Analysis failed" })}\n\n`);
        }
      }

      res.end();
    } catch (err) {
      logger.error({ err }, "Report analysis error");
      res.write(`data: ${JSON.stringify({ type: "error", error: "Failed to analyze report" })}\n\n`);
      res.end();
    } finally {
      if (threadId) {
        openai.beta.threads.delete(threadId).catch(() => {});
      }
    }
  }
);

// POST /analyze-report-mobile — accepts { fileId, filename } JSON so mobile
// clients can upload via native fetch (which handles FormData correctly) and
// then stream the analysis result separately via expo/fetch.
router.post("/analyze-report-mobile", requireAuth, async (req: Request, res: Response) => {
  const { fileId, filename = "report", lang = "en" } = req.body ?? {};
  if (!fileId) { res.status(400).json({ error: "fileId required" }); return; }

  const langInstruction = LANG_INSTRUCTIONS[lang as string] ?? "";
  const userId = getAuth(req)?.userId ?? null;

  const assistantId = getAssistantId();
  if (!isReady() || !assistantId) {
    res.status(503).json({ error: "Assistant not ready, please retry" });
    return;
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders();

  let threadId: string | null = null;
  try {
    res.write(`data: ${JSON.stringify({ type: "status", text: "Analyzing report…" })}\n\n`);

    const thread = await openai.beta.threads.create();
    threadId = thread.id;

    await openai.beta.threads.messages.create(threadId, {
      role: "user",
      content: ANALYSIS_PROMPT + langInstruction,
      attachments: [{ file_id: fileId, tools: [{ type: "file_search" }] }],
    });

    const stream = openai.beta.threads.runs.stream(threadId, { assistant_id: assistantId });
    let fullText = "";

    for await (const event of stream) {
      if (event.event === "thread.message.delta") {
        const delta = event.data.delta;
        if (delta.content) {
          for (const part of delta.content) {
            if (part.type === "text" && part.text?.value) {
              fullText += part.text.value;
              res.write(`data: ${JSON.stringify({ type: "delta", text: part.text.value })}\n\n`);
            }
          }
        }
      }
      if (event.event === "thread.message.completed") {
        const msg = event.data;
        const textContent = msg.content
          .filter((c) => c.type === "text")
          .map((c) => (c.type === "text" ? c.text.value : ""))
          .join("");

        if (userId && textContent) {
          try {
            const [saved] = await db
              .insert(reportAnalysesTable)
              .values({ userId, fileName: filename, aiAnalysis: textContent })
              .returning();
            res.write(`data: ${JSON.stringify({ type: "done", content: textContent, filename, savedId: saved.id })}\n\n`);
          } catch {
            res.write(`data: ${JSON.stringify({ type: "done", content: textContent, filename })}\n\n`);
          }
        } else {
          res.write(`data: ${JSON.stringify({ type: "done", content: textContent, filename })}\n\n`);
        }
      }
      if (event.event === "thread.run.failed") {
        const run = event.data;
        res.write(`data: ${JSON.stringify({ type: "error", error: run.last_error?.message ?? "Analysis failed" })}\n\n`);
      }
    }
    res.end();
  } catch (err) {
    logger.error({ err }, "Mobile report analysis error");
    res.write(`data: ${JSON.stringify({ type: "error", error: "Failed to analyze report" })}\n\n`);
    res.end();
  } finally {
    if (threadId) openai.beta.threads.delete(threadId).catch(() => {});
  }
});

export default router;

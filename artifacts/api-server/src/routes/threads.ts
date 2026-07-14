import { Router, type Request, type Response } from "express";
import { openai, getAssistantId } from "../lib/openai";
import { logger } from "../lib/logger";

const router = Router();

// POST /threads — create a new conversation thread
router.post("/threads", async (req: Request, res: Response) => {
  try {
    const thread = await openai.beta.threads.create();
    res.status(201).json({
      threadId: thread.id,
      createdAt: thread.created_at,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to create thread");
    res.status(500).json({ error: "Failed to create thread" });
  }
});

// GET /threads/:threadId/messages — get messages in thread
router.get("/threads/:threadId/messages", async (req: Request, res: Response) => {
  const threadId = req.params.threadId as string;
  try {
    const messages = await openai.beta.threads.messages.list(threadId, {
      order: "asc",
    });

    const formatted = messages.data.map((msg) => {
      const textContent = msg.content
        .filter((c) => c.type === "text")
        .map((c) => (c.type === "text" ? c.text.value : ""))
        .join("");

      const citations = msg.content
        .filter((c) => c.type === "text")
        .flatMap((c) => {
          if (c.type !== "text") return [];
          return (c.text.annotations || [])
            .filter((a) => a.type === "file_citation")
            .map((a, i) => ({
              index: i,
              filename:
                a.type === "file_citation"
                  ? (a.file_citation as { file_id: string })?.file_id
                  : null,
              quote:
                a.type === "file_citation"
                  ? (a.file_citation as { quote?: string })?.quote ?? null
                  : null,
            }));
        });

      return {
        id: msg.id,
        role: msg.role,
        content: textContent,
        createdAt: msg.created_at,
        citations,
        fileIds: msg.attachments?.map((a) => a.file_id) ?? [],
      };
    });

    res.json(formatted);
  } catch (err) {
    req.log.error({ err }, "Failed to get thread messages");
    res.status(500).json({ error: "Failed to get thread messages" });
  }
});

const LANG_INSTRUCTIONS: Record<string, string> = {
  en: "",
  hi: "\n\nIMPORTANT: You must respond entirely in Hindi (हिन्दी) using Devanagari script. Do not use English in your response.",
  es: "\n\nIMPORTANT: You must respond entirely in Spanish (Español). Do not use English in your response.",
  zh: "\n\nIMPORTANT: You must respond entirely in Simplified Chinese (简体中文). Do not use English in your response.",
};

// POST /threads/:threadId/messages — send message with SSE streaming
router.post("/threads/:threadId/messages", async (req: Request, res: Response) => {
  const threadId = req.params.threadId as string;
  const { content, fileIds = [] } = req.body as {
    content: string;
    fileIds?: string[];
  };
  const lang = (req.query.lang as string) || "en";
  const langInstruction = LANG_INSTRUCTIONS[lang] ?? "";

  const assistantId = getAssistantId();
  if (!assistantId) {
    res.status(503).json({ error: "Assistant not ready yet, please retry" });
    return;
  }

  if (!content?.trim()) {
    res.status(400).json({ error: "content is required" });
    return;
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders();

  try {
    const attachments: Array<{
      file_id: string;
      tools: [{ type: "file_search" }];
    }> = (fileIds as string[]).map((id) => ({
      file_id: id,
      tools: [{ type: "file_search" as const }],
    }));

    await openai.beta.threads.messages.create(threadId, {
      role: "user",
      content: langInstruction ? content + langInstruction : content,
      ...(attachments.length > 0 ? { attachments } : {}),
    });

    const stream = openai.beta.threads.runs.stream(threadId, {
      assistant_id: assistantId,
    });

    for await (const event of stream) {
      if (event.event === "thread.message.delta") {
        const delta = event.data.delta;
        if (delta.content) {
          for (const part of delta.content) {
            if (part.type === "text" && part.text?.value) {
              res.write(
                `data: ${JSON.stringify({ type: "delta", text: part.text.value })}\n\n`
              );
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

        const citations = msg.content
          .filter((c) => c.type === "text")
          .flatMap((c) => {
            if (c.type !== "text") return [];
            return (c.text.annotations || [])
              .filter((a) => a.type === "file_citation")
              .map((a, i) => ({
                index: i,
                filename:
                  a.type === "file_citation"
                    ? (a.file_citation as { file_id: string })?.file_id
                    : null,
                quote:
                  a.type === "file_citation"
                    ? (a.file_citation as { quote?: string })?.quote ?? null
                    : null,
              }));
          });

        res.write(
          `data: ${JSON.stringify({
            type: "done",
            message: {
              id: msg.id,
              role: msg.role,
              content: textContent,
              createdAt: msg.created_at,
              citations,
            },
          })}\n\n`
        );
      }

      if (event.event === "thread.run.failed") {
        const run = event.data;
        res.write(
          `data: ${JSON.stringify({
            type: "error",
            error: run.last_error?.message ?? "Run failed",
          })}\n\n`
        );
      }
    }

    res.end();
  } catch (err) {
    logger.error({ err }, "Streaming error");
    res.write(
      `data: ${JSON.stringify({ type: "error", error: "Streaming failed" })}\n\n`
    );
    res.end();
  }
});

export default router;

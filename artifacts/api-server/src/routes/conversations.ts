import { Router } from "express";
import { db } from "@workspace/db";
import {
  conversationsTable,
  messagesTable,
  insertMessageSchema,
} from "@workspace/db/schema";
import { eq, and, desc, inArray } from "drizzle-orm";
import { requireAuth, type AuthedRequest } from "../middlewares/requireAuth";
import { openai, getAssistantId } from "../lib/openai";
import { z } from "zod";

const router = Router();

const LANG_INSTRUCTIONS: Record<string, string> = {
  en: "",
  hi: "\n\nIMPORTANT: Respond entirely in Hindi (हिन्दी) using Devanagari script.",
  es: "\n\nIMPORTANT: Respond entirely in Spanish (Español).",
  zh: "\n\nIMPORTANT: Respond entirely in Simplified Chinese (简体中文).",
};

// GET /api/conversations — list all conversations for user, with last message preview
router.get("/conversations", requireAuth, async (req, res) => {
  const userId = (req as AuthedRequest).userId;
  const convos = await db
    .select()
    .from(conversationsTable)
    .where(eq(conversationsTable.userId, userId))
    .orderBy(desc(conversationsTable.updatedAt));

  if (convos.length === 0) { res.json([]); return; }

  // Fetch last message for each conversation in one query
  const allMessages = await db
    .select({
      conversationId: messagesTable.conversationId,
      content: messagesTable.content,
      role: messagesTable.role,
      createdAt: messagesTable.createdAt,
    })
    .from(messagesTable)
    .where(inArray(messagesTable.conversationId, convos.map((c) => c.id)))
    .orderBy(desc(messagesTable.createdAt));

  // Keep only the first (most recent) message per conversation
  const lastMsgMap = new Map<number, { content: string; role: string }>();
  for (const msg of allMessages) {
    if (!lastMsgMap.has(msg.conversationId)) {
      lastMsgMap.set(msg.conversationId, { content: msg.content, role: msg.role });
    }
  }

  res.json(
    convos.map((c) => ({
      ...c,
      lastMessage: lastMsgMap.get(c.id)?.content ?? null,
      lastMessageRole: lastMsgMap.get(c.id)?.role ?? null,
    }))
  );
});

// POST /api/conversations — create a new conversation + OpenAI thread
router.post("/conversations", requireAuth, async (req, res) => {
  const userId = (req as AuthedRequest).userId;
  const thread = await openai.beta.threads.create();

  const [convo] = await db
    .insert(conversationsTable)
    .values({ userId, openaiThreadId: thread.id, title: "New Chat" })
    .returning();

  res.status(201).json(convo);
});

// DELETE /api/conversations/:id — delete a conversation
router.delete("/conversations/:id", requireAuth, async (req, res) => {
  const userId = (req as AuthedRequest).userId;
  const id = Number(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [convo] = await db
    .select()
    .from(conversationsTable)
    .where(and(eq(conversationsTable.id, id), eq(conversationsTable.userId, userId)));

  if (!convo) { res.status(404).json({ error: "Not found" }); return; }

  await db.delete(conversationsTable).where(eq(conversationsTable.id, id));
  res.status(204).end();
});

// PATCH /api/conversations/:id — update title
router.patch("/conversations/:id", requireAuth, async (req, res) => {
  const userId = (req as AuthedRequest).userId;
  const id = Number(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const { title } = z.object({ title: z.string().min(1).max(200) }).parse(req.body);

  const [updated] = await db
    .update(conversationsTable)
    .set({ title, updatedAt: new Date() })
    .where(and(eq(conversationsTable.id, id), eq(conversationsTable.userId, userId)))
    .returning();

  if (!updated) { res.status(404).json({ error: "Not found" }); return; }
  res.json(updated);
});

// GET /api/conversations/:id/messages — get messages for a conversation
router.get("/conversations/:id/messages", requireAuth, async (req, res) => {
  const userId = (req as AuthedRequest).userId;
  const id = Number(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [convo] = await db
    .select()
    .from(conversationsTable)
    .where(and(eq(conversationsTable.id, id), eq(conversationsTable.userId, userId)));

  if (!convo) { res.status(404).json({ error: "Not found" }); return; }

  const messages = await db
    .select()
    .from(messagesTable)
    .where(eq(messagesTable.conversationId, id))
    .orderBy(messagesTable.createdAt);

  res.json(messages);
});

// POST /api/conversations/:id/messages — send message, stream response, save both
router.post("/conversations/:id/messages", requireAuth, async (req, res) => {
  const userId = (req as AuthedRequest).userId;
  const id = Number(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const lang = (req.query.lang as string) || "en";
  const langInstruction = LANG_INSTRUCTIONS[lang] ?? "";

  const MsgSchema = z.object({
    content: z.string().min(1),
    fileIds: z.array(z.string()).optional().default([]),
    imageFileIds: z.array(z.string()).optional().default([]),
  });

  const parsed = MsgSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid body" }); return; }

  const { content, fileIds, imageFileIds } = parsed.data;

  const [convo] = await db
    .select()
    .from(conversationsTable)
    .where(and(eq(conversationsTable.id, id), eq(conversationsTable.userId, userId)));

  if (!convo) { res.status(404).json({ error: "Not found" }); return; }

  const assistantId = getAssistantId();
  if (!assistantId) { res.status(503).json({ error: "Assistant not ready" }); return; }

  // Save user message
  const userContent = langInstruction ? `${content}${langInstruction}` : content;
  await db.insert(messagesTable).values({
    conversationId: id,
    userId,
    role: "user",
    content,
    fileIds: fileIds as string[],
    citations: [],
  });

  // Update conversation timestamp + auto-title if first message
  const msgCount = await db
    .select()
    .from(messagesTable)
    .where(and(eq(messagesTable.conversationId, id), eq(messagesTable.userId, userId)));

  const updates: Partial<typeof conversationsTable.$inferInsert> = { updatedAt: new Date() };
  if (msgCount.length === 1 && convo.title === "New Chat") {
    updates.title = content.slice(0, 60) + (content.length > 60 ? "…" : "");
  }
  await db.update(conversationsTable).set(updates).where(eq(conversationsTable.id, id));

  // Add message to OpenAI thread
  const attachments = fileIds.length
    ? fileIds.map((fid) => ({ file_id: fid, tools: [{ type: "file_search" as const }] }))
    : undefined;

  if (imageFileIds.length > 0) {
    // Use vision content blocks for images
    await openai.beta.threads.messages.create(convo.openaiThreadId, {
      role: "user",
      content: [
        ...imageFileIds.map((fid) => ({ type: "image_file" as const, image_file: { file_id: fid } })),
        { type: "text" as const, text: userContent },
      ],
      ...(attachments ? { attachments } : {}),
    });
  } else {
    await openai.beta.threads.messages.create(convo.openaiThreadId, {
      role: "user",
      content: userContent,
      ...(attachments ? { attachments } : {}),
    });
  }

  // Stream the run
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders();

  let fullContent = "";
  const citations: { index: number; text: string; filename?: string }[] = [];

  try {
    const stream = openai.beta.threads.runs.stream(convo.openaiThreadId, {
      assistant_id: assistantId,
    });

    for await (const event of stream) {
      if (event.event === "thread.message.delta") {
        const delta = event.data.delta.content?.[0];
        if (delta?.type === "text") {
          const text = delta.text?.value ?? "";
          const annotations = delta.text?.annotations ?? [];
          for (const ann of annotations) {
            if (ann.type === "file_citation") {
              citations.push({
                index: ann.start_index ?? 0,
                text: ann.text ?? "",
                filename: (ann as any).file_citation?.quote?.slice(0, 100),
              });
            }
          }
          fullContent += text;
          res.write(`data: ${JSON.stringify({ type: "delta", text })}\n\n`);
        }
      } else if (event.event === "thread.run.completed") {
        // Save assistant message
        await db.insert(messagesTable).values({
          conversationId: id,
          userId,
          role: "assistant",
          content: fullContent,
          citations,
          fileIds: [],
        });
        res.write(`data: ${JSON.stringify({ type: "done" })}\n\n`);
      } else if (event.event === "thread.run.failed") {
        res.write(`data: ${JSON.stringify({ type: "error", error: "Run failed" })}\n\n`);
      }
    }
  } catch (err) {
    res.write(`data: ${JSON.stringify({ type: "error", error: "Stream error" })}\n\n`);
  }

  res.end();
});

export default router;

import OpenAI from "openai";
import { readFileSync, existsSync } from "fs";
import { resolve } from "path";
import { logger } from "./logger";

if (!process.env.OPENAI_API_KEY) {
  throw new Error("OPENAI_API_KEY environment variable is required");
}

export const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const SYSTEM_PROMPT = `You are CareChronicle, an AI-powered health literacy assistant designed to help users understand complex medical information. 
Your role is to explain medical reports, lab results, diagnoses, medications, and research papers in simple, understandable language. 
You help users organize their health information, identify important questions to ask healthcare providers, and better understand medical terminology.

You must never diagnose users or replace a healthcare professional. Always encourage users to consult qualified medical providers for medical decisions.`;

const ASSISTANT_NAME = "CareChronicle";

let assistantId: string | null = null;
let vectorStoreId: string | null = null;

function loadConfig(): { vector_store_id?: string } {
  // dist/index.mjs lives at artifacts/api-server/dist/, so go up 3 levels to workspace root
  const configPath = resolve(import.meta.dirname, "..", "..", "..", "config.json");
  if (existsSync(configPath)) {
    try {
      return JSON.parse(readFileSync(configPath, "utf-8"));
    } catch {
      return {};
    }
  }
  return {};
}

export async function initializeAssistant(): Promise<void> {
  try {
    const config = loadConfig();
    vectorStoreId = config.vector_store_id || null;

    const createParams: OpenAI.Beta.AssistantCreateParams = {
      name: ASSISTANT_NAME,
      instructions: SYSTEM_PROMPT,
      tools: [{ type: "file_search" }],
      model: "gpt-4o",
    };

    if (vectorStoreId) {
      createParams.tool_resources = {
        file_search: {
          vector_store_ids: [vectorStoreId],
        },
      };
    }

    const assistant = await openai.beta.assistants.create(createParams);
    assistantId = assistant.id;
    logger.info({ assistantId, vectorStoreId }, "CareChronicle assistant initialized");
  } catch (err) {
    logger.error({ err }, "Failed to initialize assistant");
  }
}

export function getAssistantId(): string | null {
  return assistantId;
}

export function getVectorStoreId(): string | null {
  return vectorStoreId;
}

export function isReady(): boolean {
  return assistantId !== null;
}

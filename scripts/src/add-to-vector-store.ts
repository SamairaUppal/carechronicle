/**
 * Uploads a new PDF and adds it to the existing vector store.
 * Run: pnpm --filter @workspace/scripts run add-to-vector-store
 */
import OpenAI, { toFile } from "openai";
import { readFileSync, existsSync } from "fs";
import { resolve, join } from "path";

const apiKey = process.env.OPENAI_API_KEY;
if (!apiKey) {
  console.error("OPENAI_API_KEY is not set");
  process.exit(1);
}

const openai = new OpenAI({ apiKey });

const ROOT = resolve(import.meta.dirname, "..", "..");
const CONFIG_PATH = join(ROOT, "config.json");
const ASSETS_DIR = join(ROOT, "attached_assets");

// File to add
const NEW_FILE = "WHO-MVP-EMP-IAU-2019.06-eng_1783995492305.pdf";

async function main() {
  // Read existing vector store id
  if (!existsSync(CONFIG_PATH)) {
    console.error("config.json not found");
    process.exit(1);
  }
  const config = JSON.parse(readFileSync(CONFIG_PATH, "utf-8")) as { vector_store_id?: string };
  const vsId = config.vector_store_id;
  if (!vsId) {
    console.error("No vector_store_id in config.json");
    process.exit(1);
  }
  console.log(`Adding to existing vector store: ${vsId}\n`);

  // Upload the file
  const filePath = join(ASSETS_DIR, NEW_FILE);
  if (!existsSync(filePath)) {
    console.error(`File not found: ${filePath}`);
    process.exit(1);
  }
  console.log(`Uploading ${NEW_FILE}...`);
  const buffer = readFileSync(filePath);
  const file = await toFile(
    new Blob([new Uint8Array(buffer)], { type: "application/pdf" }),
    NEW_FILE
  );
  const uploaded = await openai.files.create({ file, purpose: "assistants" });
  console.log(`  → file_id: ${uploaded.id}`);

  // Add it to the vector store
  console.log("\nAdding file to vector store...");
  await openai.vectorStores.files.create(vsId, { file_id: uploaded.id });

  // Poll until processed
  console.log("Waiting for processing...");
  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 3000));
    const vsFile = await openai.vectorStores.files.retrieve(vsId, uploaded.id);
    console.log(`  ${i + 1}. status=${vsFile.status}`);
    if (vsFile.status === "completed") {
      console.log("\nFile successfully added to vector store.");
      break;
    }
    if (vsFile.status === "failed") {
      console.error("\nFile processing failed:", vsFile);
      process.exit(1);
    }
  }

  // Print updated store info
  const vs = await openai.vectorStores.retrieve(vsId);
  console.log(`\nVector store now has ${vs.file_counts.completed} file(s) completed.`);
  console.log("No config changes needed — same vector_store_id is still in use.");
}

main().catch((err) => {
  console.error("Error:", err);
  process.exit(1);
});

/**
 * Creates an OpenAI vector store from the medical PDF corpus files
 * and writes the vector_store_id to config.json.
 *
 * Run: pnpm --filter @workspace/scripts run create-vector-store
 */
import OpenAI, { toFile } from "openai";
import { readFileSync, writeFileSync, existsSync } from "fs";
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

const PDF_FILES = [
  "Medical_Words_Reference_1783992087955.pdf",
  "disease-handbook-complete_1783992087957.pdf",
];

async function main() {
  console.log("Creating OpenAI vector store from corpus PDFs...\n");

  // Upload each PDF
  const fileIds: string[] = [];
  for (const filename of PDF_FILES) {
    const filePath = join(ASSETS_DIR, filename);
    if (!existsSync(filePath)) {
      console.warn(`File not found, skipping: ${filename}`);
      continue;
    }
    console.log(`Uploading ${filename}...`);
    const buffer = readFileSync(filePath);
    const file = await toFile(
      new Blob([new Uint8Array(buffer)], { type: "application/pdf" }),
      filename
    );
    const uploaded = await openai.files.create({ file, purpose: "assistants" });
    fileIds.push(uploaded.id);
    console.log(`  → file_id: ${uploaded.id}`);
  }

  if (fileIds.length === 0) {
    console.error("No files were uploaded. Aborting.");
    process.exit(1);
  }

  // Create vector store
  console.log("\nCreating vector store...");
  const vs = await openai.vectorStores.create({
    name: "HealthGuide Medical Corpus",
    file_ids: fileIds,
  });
  console.log(`  → vector_store_id: ${vs.id}`);

  // Wait for files to be processed
  console.log("\nWaiting for vector store to process files...");
  let ready = false;
  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 3000));
    const status = await openai.vectorStores.retrieve(vs.id);
    const counts = status.file_counts;
    console.log(`  ${i + 1}. status=${status.status} completed=${counts.completed}/${counts.total}`);
    if (status.status === "completed" || counts.completed === counts.total) {
      ready = true;
      break;
    }
  }

  if (!ready) {
    console.warn("Vector store did not finish processing in time, but continuing anyway.");
  }

  // Write to config.json
  const config = existsSync(CONFIG_PATH)
    ? JSON.parse(readFileSync(CONFIG_PATH, "utf-8")) as { vector_store_id?: string }
    : {};
  config.vector_store_id = vs.id;
  writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2) + "\n");
  console.log(`\nconfig.json updated with vector_store_id: ${vs.id}`);
  console.log("Done! Restart the API server to apply the new vector store.");
}

main().catch((err) => {
  console.error("Error:", err);
  process.exit(1);
});

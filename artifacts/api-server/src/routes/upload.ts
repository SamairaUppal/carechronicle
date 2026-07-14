import { Router, type Request, type Response } from "express";
import multer from "multer";
import { openai } from "../lib/openai";
import { toFile } from "openai";

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024 } });

// POST /upload — upload a file to OpenAI for analysis
router.post("/upload", upload.single("file"), async (req: Request, res: Response) => {
  if (!req.file) {
    res.status(400).json({ error: "No file provided" });
    return;
  }

  try {
    const file = await toFile(
      new Blob([new Uint8Array(req.file.buffer)], { type: req.file.mimetype }),
      req.file.originalname
    );

    const uploaded = await openai.files.create({
      file,
      purpose: "assistants",
    });

    res.json({
      fileId: uploaded.id,
      filename: uploaded.filename,
      size: uploaded.bytes,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to upload file");
    res.status(500).json({ error: "Failed to upload file" });
  }
});

export default router;

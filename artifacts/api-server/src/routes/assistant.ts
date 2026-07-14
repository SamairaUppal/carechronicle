import { Router } from "express";
import { getAssistantId, getVectorStoreId, isReady } from "../lib/openai";

const router = Router();

router.get("/assistant", (_req, res) => {
  res.json({
    assistantId: getAssistantId(),
    ready: isReady(),
    vectorStoreId: getVectorStoreId(),
  });
});

export default router;

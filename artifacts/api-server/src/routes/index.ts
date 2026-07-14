import { Router, type IRouter } from "express";
import healthRouter from "./health";
import assistantRouter from "./assistant";
import threadsRouter from "./threads";
import uploadRouter from "./upload";
import timelineRouter from "./timeline";
import dictionaryRouter from "./dictionary";
import analyzeReportRouter from "./analyze-report";

const router: IRouter = Router();

router.use(healthRouter);
router.use(assistantRouter);
router.use(threadsRouter);
router.use(uploadRouter);
router.use(timelineRouter);
router.use(dictionaryRouter);
router.use(analyzeReportRouter);

export default router;

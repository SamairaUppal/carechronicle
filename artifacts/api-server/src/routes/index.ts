import { Router, type IRouter } from "express";
import configRouter from "./config";
import healthRouter from "./health";
import assistantRouter from "./assistant";
import threadsRouter from "./threads";
import uploadRouter from "./upload";
import timelineRouter from "./timeline";
import dictionaryRouter from "./dictionary";
import analyzeReportRouter from "./analyze-report";
import summarizeTimelineRouter from "./summarize-timeline";
import medicinesRouter from "./medicines";
import usersRouter from "./users";
import conversationsRouter from "./conversations";
import reportHistoryRouter from "./report-history";
import savedMedicationsRouter from "./saved-medications";
import userSettingsRouter from "./user-settings";
import dashboardRouter from "./dashboard";

const router: IRouter = Router();

router.use(configRouter);
router.use(healthRouter);
router.use(assistantRouter);
router.use(threadsRouter);
router.use(uploadRouter);
router.use(timelineRouter);
router.use(dictionaryRouter);
router.use(analyzeReportRouter);
router.use(summarizeTimelineRouter);
router.use(medicinesRouter);
router.use(usersRouter);
router.use(conversationsRouter);
router.use(reportHistoryRouter);
router.use(savedMedicationsRouter);
router.use(userSettingsRouter);
router.use(dashboardRouter);

export default router;

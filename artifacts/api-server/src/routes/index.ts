import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import facilitiesRouter from "./facilities";
import overviewRouter from "./overview";
import staffRouter from "./staff";
import medicinesRouter from "./medicines";
import stockRouter from "./stock";
import footfallRouter from "./footfall";
import bedsRouter from "./beds";
import attendanceRouter from "./attendance";
import diagnosticsRouter from "./diagnostics";
import alertsRouter from "./alerts";
import redistributionRouter from "./redistribution";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(facilitiesRouter);
router.use(overviewRouter);
router.use(staffRouter);
router.use(medicinesRouter);
router.use(stockRouter);
router.use(footfallRouter);
router.use(bedsRouter);
router.use(attendanceRouter);
router.use(diagnosticsRouter);
router.use(alertsRouter);
router.use(redistributionRouter);

export default router;

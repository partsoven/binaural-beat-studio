import { Router, type IRouter } from "express";
import healthRouter from "./health";
import presetsRouter from "./presets";

const router: IRouter = Router();

router.use(healthRouter);
router.use(presetsRouter);

export default router;

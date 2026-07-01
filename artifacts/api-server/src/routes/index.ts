import { Router, type IRouter } from "express";
import healthRouter from "./health";
import statuesRouter from "./statues.js";

const router: IRouter = Router();

router.use(healthRouter);
router.use('/statues', statuesRouter);

export default router;

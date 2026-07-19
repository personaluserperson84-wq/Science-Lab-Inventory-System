import { Router } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import settingsRouter from "./settings";
import categoriesRouter from "./categories";
import itemsRouter from "./items";
import borrowsRouter from "./borrows";
import returnsRouter from "./returns";
import transactionsRouter from "./transactions";
import dashboardRouter from "./dashboard";

const router = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(settingsRouter);
router.use(categoriesRouter);
router.use(itemsRouter);
router.use(borrowsRouter);
router.use(returnsRouter);
router.use(transactionsRouter);
router.use(dashboardRouter);

export default router;

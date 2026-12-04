import e from "express";
import accountRouter from "./accountRoutes.js";
import transactionRouter from "./transactionRoutes.js";
import {
  generalLimiter,
  transferRateLimiter,
} from "../middlewares/rateLimiter.js";

const router = e.Router();

router.use("/accounts", generalLimiter, accountRouter);
router.use("/transactions", transferRateLimiter, transactionRouter);

export default router;

import e from "express";
import accountRouter from "./accountRoutes.js";
import {
  generalLimiter,
  transferRateLimiter,
} from "../middlewares/rateLimiter.js";

const router = e.Router();

router.use("/accounts", generalLimiter, accountRouter);

export default router;

import express from "express";

import {
  externalTransactionSchema,
  internalTransactionSchema,
} from "../validations/transactionValidation.js";
import { validate } from "../middlewares/validate.js";
import {
  depositToWallet,
  transferToWallet,
  withdrawFromWallet,
} from "../controllers/transactionController.js";
import { auth } from "../middlewares/authMiddleware.js";
import { idempotencyMiddleware } from "../middlewares/idempotency.js";

const router = express.Router();

router.post(
  "/webhooks/deposit",
  validate({ body: externalTransactionSchema }),
  idempotencyMiddleware,
  depositToWallet,
);
router.post(
  "/webhooks/withdraw",
  validate({ body: externalTransactionSchema }),
  idempotencyMiddleware,
  withdrawFromWallet,
);
router.post(
  "/transfer",
  auth,
  validate({ body: internalTransactionSchema }),
  idempotencyMiddleware,
  transferToWallet,
);

export default router;

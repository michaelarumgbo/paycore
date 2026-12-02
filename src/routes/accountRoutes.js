import express from "express";

import {
  createWalletSchema,
  getTokenSchema,
  getTransHistorySchema,
} from "../validations/accountValidations.js";
import { auth } from "../middlewares/authMiddleware.js";
import { validate } from "../middlewares/validate.js";
import {
  createWallet,
  getWalletAndToken,
  getWalletTransactionHistory,
} from "../controllers/accountController.js";

const router = express.Router();

router.post("/", validate({ body: createWalletSchema }), createWallet);
router.get("/", validate({ body: getTokenSchema }), getWalletAndToken);
router.get(
  "/ledger",
  auth,
  validate({ body: getTransHistorySchema }),
  getWalletTransactionHistory,
);

export default router;

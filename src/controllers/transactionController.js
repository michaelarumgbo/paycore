import * as transactionService from "../services/transactionService.js";

import { STATUS_CODES } from "../constants.js";

// external deposit controller
export const depositToWallet = async (req, res) => {
  const reciept = await transactionService.depositToAccount(req.body);

  res
    .status(STATUS_CODES.SUCCESS)
    .json({ message: "Deposit Successful", reciept });
};

// external withdrawal controller
export const withdrawFromWallet = async (req, res) => {
  const reciept = await transactionService.withdrawFromAccount(req.body);

  res
    .status(STATUS_CODES.SUCCESS)
    .json({ message: "Withdrawal Successful", reciept });
};

// internal transfer
export const transferToWallet = async (req, res) => {
  const reciept = await transactionService.executeTransfer({
    ...req.body,
    senderAccountId: req.wallet.id,
  });

  res
    .status(STATUS_CODES.SUCCESS)
    .json({ message: "Deposit Successful", reciept });
};

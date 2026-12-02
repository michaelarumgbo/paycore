import * as accountService from "../services/accountService.js";
import { STATUS_CODES } from "../constants.js";

// create Wallet
export const createWallet = async (req, res) => {
  const { account } = await accountService.createAccount(req.body);

  res
    .status(STATUS_CODES.CREATED)
    .json({ message: "Wallet created successfully", wallet: account });
};
// get token
export const getWalletAndToken = async (req, res) => {
  const { wallet } = await accountService.getAccountAndToken(req.body);

  res
    .status(STATUS_CODES.SUCCESS)
    .json({ message: "Token Request Successfully", wallet });
};
// get wallet ledger
export const getWalletTransactionHistory = async (req, res) => {
  const { result } = await accountService.getAccountTransactionHistory({
    accountId: req.wallet.id,
    interval: req.body.interval,
  });

  res
    .status(STATUS_CODES.SUCCESS)
    .json({ message: "Request Successfully", ledger_history: result });
};
// update wallet status
export const updateWalletStatus = async (req, res) => {
  const { status } = await accountService.updateAccountStatus({
    status: req.body.status,
    accountId: req.wallet.id,
  });

  res.status(STATUS_CODES.SUCCESS).json({ message: status });
};

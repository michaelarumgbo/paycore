import pool from "../config/db.js";

export const createAccount = async ({
  owner_name,
  email,
  currency = "NGN",
}) => {
  // check if wallet exists
  const walletExists = await pool.query(
    `
        SELECT email, currency FROM accounts WHERE email = $1 AND currency = $2
    `,
    [email, currency],
  );
  if (walletExists.fields) {
    return;
  }
};
export const getAccessToken = async ({ email, currency }) => {};
export const getAccountById = async (accountId) => {};
export const getAccountLedger = async (accountId) => {};
export const depositToAccount = async ({
  accountId,
  amount,
  reference,
  currency,
  description = "",
  metadata = {},
}) => {};
export const withdrawFromAccount = async ({
  accountId,
  amount,
  reference,
  currency,
  description = "",
  metadata = {},
}) => {};
export const updateAccountStatus = async (accountId) => {};

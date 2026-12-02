import pool from "../config/db.js";
import { STATUS_CODES } from "../constants.js";
import { ConflictError, ForbiddenError, NotFoundError } from "../errors.js";
import { newAccessToken } from "../utils/functions.js";

export const createAccount = async ({
  owner_name,
  email,
  currency = "NGN",
}) => {
  //   create wallet
  const { rows } = await pool.query(
    `
    INSERT INTO accounts (owner_name, email, currency) 
    VALUES ($1, $2, $3) 
    RETURNING id, owner_name, email, currency
    `,
    [owner_name, email, currency],
  );

  // generate token
  const accessToken = newAccessToken(rows[0]);

  return { account: { ...rows[0], accessToken } };
};
export const getAccountAndToken = async ({ email, currency }) => {
  const query = `
    SELECT id, owner_name, balance, email, currency FROM accounts WHERE email = $1 AND currency = $2
  `;
  const wallet = await pool.query(query, [email, currency]);

  if (wallet.rowCount === 0) {
    throw new NotFoundError("Wallet not Found");
  }

  const accessToken = newAccessToken(wallet.rows[0]);

  return { wallet: { ...wallet.rows[0], token: accessToken } };
};
export const getAccountTransactionHistory = async ({ accountId, interval }) => {
  const query = `
    SELECT
      le.id AS entry_id,
      le.entry_type,
      le.amount,
      le.balance_before,
      le.balance_after,
      le.created_at,
      t.id AS transaction_id,
      t.type AS transaction_type,
      t.status AS transaction_status,
      t.reference,
      t.description,
      t.metadata,
      COUNT(*) OVER() AS total_count
      FROM ledger_entries AS le
      INNER JOIN transactions AS t
      ON le.transaction_id = t.id
      WHERE le.account_id = $1 AND le.created_at >= NOW() - ($2::int * INTERVAL '1day')
      ORDER BY le.created_at DESC
  `;

  const { rows } = await pool.query(query, [accountId, interval]);

  return { result: rows };
};

export const updateAccountStatus = async ({ status, accountId }) => {
  const query = `
    UPDATE accounts SET status = $1 WHERE id = $2
  `;

  if (result.rowCount === 0) {
    throw new NotFoundError("Account not Found");
  }

  const result = await pool.query(query, [status, accountId]);

  return { status: "Account Status Updated Successfully" };
};

export const getAccountById = async ({ id }) => {
  const query =
    "SELECT id, owner_name, balance, email, currency FROM accounts WHERE id = $1 AND status = $2";

  const account = await pool.query(query, [id, "ACTIVE"]);
  if (account.rowCount === 0) throw new NotFoundError("Wallet not Found");
  return account.rows[0];
};

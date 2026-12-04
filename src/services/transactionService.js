import pool from "../config/db.js";
import crypto from "node:crypto";
import { STATUS_CODES } from "../constants.js";
import {
  ConflictError,
  NotFoundError,
  UnProcessableEntityError,
} from "../errors.js";

export const depositToAccount = async ({
  owner_name,
  email,
  amount,
  currency,
  description = "",
  metadata = {},
}) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    // lock the existing wallet for change
    const accountQuery = `
        SELECT id, currency, balance
        FROM accounts 
        WHERE email = $1 AND currency = $2 AND owner_name = $3 AND status = $4
        FOR UPDATE;
      `;
    const wallet = await client.query(accountQuery, [
      email,
      currency,
      owner_name,
      "ACTIVE",
    ]);

    if (wallet.rowCount === 0) {
      throw new NotFoundError(
        `Wallet with ${owner_name}, ${email} and ${currency} not found or is not active`,
      );
    }
    const balance_before = BigInt(wallet.rows[0].balance);
    const depositAmount = BigInt(amount * 100);
    const balance_after = balance_before + depositAmount;

    const reference = `DEP-${crypto.randomUUID()}`;

    const txQuery = `
        INSERT INTO transactions (reference, type, status, amount, currency, destination_account_id, description, metadata)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        RETURNING id, type, status, amount, currency, reference, description, metadata, created_at;
      `;
    const transaction = await client.query(txQuery, [
      reference,
      "DEPOSIT",
      "SUCCESSFUL",
      depositAmount.toString(),
      currency,
      wallet.rows[0].id,
      description,
      JSON.stringify(metadata),
    ]);

    const ledgerQuery = `
      INSERT INTO ledger_entries (transaction_id, account_id, entry_type, amount, balance_before, balance_after)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING id, entry_type, amount, balance_before, balance_after, created_at;
    `;
    const entry = await client.query(ledgerQuery, [
      transaction.rows[0].id,
      wallet.rows[0].id,
      "CREDIT",
      depositAmount.toString(),
      balance_before.toString(),
      balance_after.toString(),
    ]);

    const updateBalanceQuery = `
      UPDATE accounts
      SET balance = $1, updated_at = NOW()
      WHERE id = $2
      RETURNING id, owner_name, email, currency, balance, status, updated_at;
    `;

    const updated_wallet = await client.query(updateBalanceQuery, [
      balance_after.toString(),
      wallet.rows[0].id,
    ]);

    if (updated_wallet.rowCount !== 1) {
      throw new Error("Wallet balance update failed");
    }

    await client.query("COMMIT");

    return {
      transaction: transaction.rows[0],
      ledgerEntry: entry.rows[0],
      wallet: updated_wallet.rows[0],
    };
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error("Transaction rollback failed:", rollbackError);
    }
    throw error;
  } finally {
    client.release();
  }
};
export const withdrawFromAccount = async ({
  owner_name,
  email,
  amount,
  currency,
  description = "",
  metadata = {},
}) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // fetch and lock wallet for update
    const accountQuery = `
      SELECT id, balance 
      FROM accounts
      WHERE email = $1 AND currency = $2 AND owner_name = $3 AND status = $4
      FOR UPDATE
    `;

    const wallet = await client.query(accountQuery, [
      email,
      currency,
      owner_name,
      "ACTIVE",
    ]);

    if (wallet.rowCount === 0) {
      throw new NotFoundError(
        `Wallet with ${owner_name}, ${email} and ${currency} not found or is not active`,
      );
    }

    // compute balance check
    const balance_before = BigInt(wallet.rows[0].balance);
    const withdrawalAmount = BigInt(amount * 100);

    if (balance_before < withdrawalAmount) {
      throw new UnProcessableEntityError(
        "Insufficient funds to complete this transaction.",
      );
    }
    const balance_after = balance_before - withdrawalAmount;

    // insert into trxn and ledger
    const reference = `WDR-${crypto.randomUUID()}`;
    const trxnQuery = `
      INSERT INTO transactions (
        source_account_id,
        type,
        status,
        amount,
        currency,
        reference,
        description,
        metadata
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING id, type, status, amount, currency, reference, description, metadata, created_at;
    `;
    const transaction = await client.query(trxnQuery, [
      wallet.rows[0].id,
      "WITHDRAWAL",
      "SUCCESSFUL",
      withdrawalAmount.toString(),
      currency,
      reference,
      description,
      JSON.stringify(metadata),
    ]);

    const ledgerQuery = `
      INSERT INTO ledger_entries (transaction_id, account_id, entry_type, amount, balance_before, balance_after)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING id, entry_type, amount, balance_before, balance_after, created_at
    `;

    const entry = await client.query(ledgerQuery, [
      transaction.rows[0].id,
      wallet.rows[0].id,
      "DEBIT",
      withdrawalAmount.toString(),
      balance_before.toString(),
      balance_after.toString(),
    ]);

    // update wallet balance

    const updateBalanceQuery = `
      UPDATE accounts
      SET balance = $1, updated_at = NOW()
      WHERE id = $2
      RETURNING id, owner_name, email, currency, balance, status, updated_at;
    `;

    const updated_wallet = await client.query(updateBalanceQuery, [
      balance_after.toString(),
      wallet.rows[0].id,
    ]);

    if (updated_wallet.rowCount !== 1) {
      throw new Error("Wallet balance update failed");
    }

    await client.query("COMMIT");

    return {
      transaction: transaction.rows[0],
      ledgerEntry: entry.rows[0],
      wallet: updated_wallet.rows[0],
    };
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error("Transaction rollback failed:", rollbackError);
    }
    throw error;
  } finally {
    client.release();
  }
};
export const executeTransfer = async ({
  senderAccountId,
  reciever_email,
  currency,
  amount,
  description,
}) => {
  const transferAmount = BigInt(amount * 100);
  const txReference = `TRF-${crypto.randomUUID()}`;
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    // retrieve sender and reciever details
    // reciever
    const recieverQuery = `
      SELECT id, currency, balance
      FROM accounts
      WHERE email = $1, AND currency = $2 AND status = $3;
    `;

    const { rows: recieverRows } = await client.query(recieverQuery, [
      reciever_email,
      currency,
      "ACTIVE",
    ]);

    if (recieverRows.length === 0) {
      throw new NotFoundError(
        `Recipient wallet with ${reciever_email} in ${currency} not found or not active`,
      );
    }
    const recieverId = recieverRows[0].id;
    // check sender is not making self transfers
    if (senderAccountId == recieverId) {
      throw new UnProcessableEntityError(
        "Cannot transfer funds to the same wallet",
      );
    }

    // deterministic uuid locking to prevent db deadlock
    const sortedIds = [senderAccountId, recieverId].sort();

    const lockAccountsQuery = `
      SELECT id, owner_name, email, currency, balance, status
      FROM accounts
      WHERE id = ANY($1::uuid[]) and currency = $2 AND status = 'ACTIVE
      ORDER BY id ASC
      FOR UPDATE;
    `;

    const { rows: lockedAccounts } = await client.query(lockAccountsQuery, [
      sortedIds,
      currency,
    ]);
    const sender = lockAccountsQuery.find((acc) => acc.id === senderAccountId);
    const reciever = lockAccountsQuery.find((acc) => acc.id === recieverId);

    if (!sender) {
      throw new NotFoundError("Sender not found or wallet not active");
    }
    if (!reciever || reciever.status !== "ACTIVE") {
      throw new NotFoundError("Reciever not found or wallet not active");
    }

    const senderInitialBal = BigInt(sender.balance);
    const recieverInitialBal = BigInt(sender.balance);
    if (senderInitialBal < transferAmount) {
      throw new UnProcessableEntityError("Not enough funds to make a transfer");
    }
    const senderBalAfter = senderInitialBal - transferAmount;
    const recieverBalAfter = recieverInitialBal + transferAmount;

    const txnQuery = `
      INSERT INTO transactions (
        reference,
        type,
        status,
        amount,
        currency,
        source_account_id,
        destination_account_id,
        description,
        metadata
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING id, reference, type, status, amount, currency, source_account_id, destination_account_id, description, metadata, created_at;
    `;
    const { rows: txnRows } = await client.query(txnQuery, [
      txReference,
      "TRANSFER",
      "SUCCESSFUL",
      transferAmount.toString(),
      currency,
      sender.id,
      reciever.id,
      description,
      JSON.stringify({}),
    ]);
    const transaction = txnRows[0];

    // update locked bals
    const updateBalQuery = `
      UPDATE accounts
      SET balance = $1
      WHERE id = $2
      RETURNING id, owner_name, balance, currency, email, updated_at;
    `;

    const { rows: updatedSenderRows } = await client.query(updateBalQuery, [
      senderBalAfter.toString(),
      sender.id,
    ]);
    const { rows: updatedRecieverRows } = await client.query(updateBalQuery, [
      recieverBalAfter.toString(),
      reciever.id,
    ]);

    // insert ledger entries
    const ledgerQuery = `
      INSERT INTO ledger_entries (
        transaction_id,
        account_id,
        entry_type,
        amount,
        balance_before,
        balance_after
      )
      VALUES ($1, $2, 'DEBIT', $3, $4, $5), ($1, $6, 'CREDIT', $3, $7, $8)
      RETURNING id, account_id, entry_type, amount, balance_before, balance_after, created_at;
    `;

    const { rows: ledgerEntries } = await client.query(ledgerQuery, [
      transaction.id,
      sender.id,
      transferAmount.toString(),
      senderInitialBal.toString(),
      senderBalAfter.toString(),
      reciever.id,
      recieverInitialBal.toString(),
      recieverBalAfter.toString(),
    ]);

    await client.query("COMMIT");
    return {
      transaction,
      sender: updatedSenderRows[0],
      reciever: updatedRecieverRows[0],
      ledgerEntries,
    };
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error("Transaction rollback failed:", rollbackError);
    }
    throw error;
  } finally {
    client.release();
  }
};

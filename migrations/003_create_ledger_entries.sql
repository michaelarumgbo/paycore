CREATE TABLE IF NOT EXISTS ledger_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid (),
    transaction_id UUID NOT NULL REFERENCES transactions (id) ON DELETE RESTRICT,
    account_id UUID NOT NULL REFERENCES accounts (id) ON DELETE RESTRICT,
    entry_type VARCHAR(10) NOT NULL CHECK (
        entry_type IN ('CREDIT', 'DEBIT')
    ),
    amount BIGINT NOT NULL CHECK (amount > 0),
    balance_before BIGINT NOT NULL CHECK (balance_before >= 0),
    balance_after BIGINT NOT NULL CHECK (balance_after >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- Guarantees arithmetic consistency between balance_before, amount, and balance_after
    CONSTRAINT chk_ledger_balance_math CHECK (
        (
            entry_type = 'DEBIT'
            AND balance_after = balance_before - amount
        )
        OR (
            entry_type = 'CREDIT'
            AND balance_after = balance_before + amount
        )
    ),
    -- Ensures an account appears at most once per transaction (blocks self-transfers at the ledger level)
    CONSTRAINT uq_ledger_tx_account UNIQUE (transaction_id, account_id)
);

CREATE INDEX IF NOT EXISTS idx_ledger_entries_account_created ON ledger_entries (account_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ledger_entries_transactions_id ON ledger_entries (transaction_id);
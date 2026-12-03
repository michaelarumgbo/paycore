CREATE TABLE IF NOT EXISTS transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid (),
    reference VARCHAR(255) UNIQUE NOT NULL, --idempotency key
    type VARCHAR(25) NOT NULL CHECK (
        type IN (
            'TRANSFER',
            'DEPOSIT',
            'WITHDRAWAL'
        )
    ),
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (
        status IN (
            'PENDING',
            'SUCCESSFUL',
            'PROCESSING',
            'FAILED',
            'CANCELED',
            'REFUNDED'
        )
    ),
    amount BIGINT NOT NULL CHECK (amount > 0),
    currency CHAR(3) NOT NULL,
    source_account_id UUID REFERENCES accounts (id) ON DELETE RESTRICT,
    destination_account_id UUID REFERENCES accounts (id) ON DELETE RESTRICT,
    description TEXT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- Enforces valid source/destination account combinations per transaction type
    CONSTRAINT chk_transaction_accounts CHECK (
        (
            type = 'DEPOSIT'
            AND source_account_id IS NULL
            AND destination_account_id IS NOT NULL
        )
        OR (
            type = 'WITHDRAWAL'
            AND source_account_id IS NOT NULL
            AND destination_account_id IS NULL
        )
        OR (
            type = 'TRANSFER'
            AND source_account_id IS NOT NULL
            AND destination_account_id IS NOT NULL
            AND source_account_id <> destination_account_id
        )
    )
);

-- indexs for faster look ups
CREATE INDEX IF NOT EXISTS idx_transactions_source_account ON transactions (source_account_id);

CREATE INDEX IF NOT EXISTS idx_transactions_destination_account ON transactions (destination_account_id);

CREATE INDEX IF NOT EXISTS idx_transactions_created_at ON transactions (created_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS idx_transactions_provider_reference ON transactions (
    (
        metadata ->> 'provider_reference'
    )
)
WHERE
    metadata ? 'provider_reference';
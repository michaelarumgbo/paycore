# PayCore

**PayCore – Idempotent Payment & Double-Entry Ledger Engine**

PayCore is a payment processing and ledger engine designed to demonstrate reliable money movement through idempotent transactions, ACID guarantees, concurrency control, and double-entry bookkeeping for internal transfers at its core.

Currently it is in development mode - meaning not auth systems to identify users like, email and paassword or business authentication through API-KEY, but these features will be added in the future

## Folder Structure

```text
paycore/
├── .github/
│   └── workflows/
│       └── ci-cd.yml              # Runs Jest tests on Postgres/Redis services & triggers deploy
├── src/
│   ├── config/
│   │   ├── env.js                 # Validates required env vars (DATABASE_URL, REDIS_URL, etc.)
│   │   ├── db.js                  # PostgreSQL connection pool (pg) with SSL toggle for cloud DBs
│   │   ├── redis.js               # Redis client setup (ioredis) compatible with Upstash/local Redis
│   │   └── swagger.js             # OpenAPI / Swagger UI spec
│   ├── middlewares/
│   │   ├── auth.js                # API key / JWT authentication for user & merchant endpoints
│   │   ├── idempotency.js         # Redis Idempotency-Key deduplication & cached response replay
│   │   ├── rateLimiter.js         # Redis ZSET sliding-window rate limiter
│   │   ├── validate.js            # Request body/params schema validation (Zod or Joi)
│   │   └── errorHandler.js        # Maps Postgres error codes (deadlocks, constraints) to HTTP status
│   ├── repositories/
│   │   ├── accountRepo.js         # Account creation & SELECT FOR UPDATE row-level locks
│   │   └── ledgerRepo.js          # Double-entry DEBIT/CREDIT & transaction status queries
│   ├── services/
│   │   ├── accountService.js      # Wallet onboarding & balance queries
│   │   └── transactionService.js    # Orchestrates ACID transactions & deadlock-safe ID sorting
│   ├── controllers/
│   │   ├── accountController.js
│   │   └── transactionController.js
│   ├── routes/
│   │   ├── index.js               # Aggregates v1 routes
│   │   ├── accountRoutes.js
│   │   └── transactionRoutes.js
│   ├── app.js                     # Express app setup & middleware pipeline
│   └── server.js                  # HTTP listener & graceful shutdown (closes PG pool & Redis)
├── migrations/
│   ├── 001_create_accounts.sql
│   ├── 002_create_transactions.sql
│   └── 003_create_ledger_entries.sql
├── scripts/
│   └── migrate.js                 # Lightweight Node script to execute SQL migrations in order
├── tests/
│   ├── integration/
│   │   ├── concurrency.test.js    # Fires parallel transfers to prove zero double-spending
│   │   ├── idempotency.test.js    # Replays identical Idempotency-Keys to prove single execution
│   │   └── rateLimiter.test.js    # Verifies 429 Too Many Requests on sliding-window bursts
│   └── load/
│       └── transfer-load.js       # k6 benchmark script for RPS & p95 latency
├── docs/
│   └── postman_collection.json    # Exported API collection for quick reviewer testing
├── .env.example                   # Template for DATABASE_URL, REDIS_URL, WEBHOOK_SECRET, PORT
├── .gitignore
└── package.json
```

## API Documentation

### 1. Wallet & Ledger Domain

**Base path:** `/api/v1/accounts`

| Method | Endpoint                  | Middlewares             | Status Codes       | Description                                                                      |
| ------ | ------------------------- | ----------------------- | ------------------ | -------------------------------------------------------------------------------- |
| POST   | `/api/v1/accounts`        | Rate Limiter, Validate  | 201, 400, 409      | Creates a new wallet account with an initial balance of 0 (in minor units/kobo). |
| GET    | `/api/v1/accounts/`       | Rate Limiter, Auth      | 200, 404, 429      | Retrieves current balance, currency, and account status (ACTIVE/FROZEN).         |
| GET    | `/api/v1/accounts/ledger` | Rate Limiter, Auth(JWT) | 200, 401, 404, 429 | Retrieves a double-entry audit log (DEBIT/CREDIT entries).                       |

### 2. Money Movement Domain

**Base paths:** `/api/v1/transfers` and `/api/v1/webhooks`

| Method | Endpoint                    | Middlewares                               | Status Codes            | Description                                                                                                                                                                 |
| ------ | --------------------------- | ----------------------------------------- | ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| POST   | `/api/v1/transfers`         | Rate Limiter, Auth, Idempotency, Validate | 201, 400, 409, 422, 429 | Performs a peer-to-peer transfer. Requires an `Idempotency-Key` header. Locks accounts in ascending ID order inside an ACID transaction. Returns 422 on insufficient funds. |
| POST   | `/api/v1/webhooks/withdraw` | Idempotency, Validate                     | 200, 401, 409           | Simulates a payment gateway debits the target wallet through double-entry bookkeeping.                                                                                      |
| POST   | `/api/v1/webhooks/deposit`  | Idempotency, Validate                     | 200, 401, 409           | Simulates a payment gateway credits the target wallet through double-entry bookkeeping.                                                                                     |
| GET    | `/api/v1/transactions/:id`  | Rate Limiter, Auth                        | 200, 401, 404, 429      | Retrieves transaction status (PENDING, COMPLETED, FAILED) and reference metadata.                                                                                           |

### 3. System & Developer Experience

| Method | Endpoint  | Middlewares | Status Codes | Description                                                                                                                |
| ------ | --------- | ----------- | ------------ | -------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/health` | None        | 200, 503     | Checks PostgreSQL (`SELECT 1`) and Redis (`PING`) connectivity to report live system health for Render/Railway monitoring. |
| GET    | `/docs`   | None        | 200          | Provides interactive Swagger UI for testing API endpoints directly in the browser.                                         |

### Payment States

| State        | Meaning                    |
| ------------ | -------------------------- |
| `pending`    | Payment has been initiated |
| `processing` | Payment is being processed |
| `successful` | Payment was completed      |
| `failed`     | Payment was unsuccessful   |
| `cancelled`  | Payment was cancelled      |
| `refunded`   | Money was returned         |

# Paycore

PayCore - Idempotent Payment &amp; Double-Entry Ledger Engine

# Folder Structure

```
paycore/
├── .github/
│ └── workflows/
│ └── ci-cd.yml # Runs Jest tests on Postgres/Redis services & triggers deploy
├── src/
│ ├── config/
│ │ ├── env.js # Validates required env vars (DATABASE_URL, REDIS_URL, etc.)
│ │ ├── db.js # PostgreSQL connection pool (pg) with SSL toggle for cloud DBs
│ │ ├── redis.js # Redis client setup (ioredis) compatible with Upstash/local Redis
│ │ └── swagger.js # OpenAPI / Swagger UI spec
│ ├── middlewares/
│ │ ├── auth.js # API key / JWT authentication for user & merchant endpoints
│ │ ├── idempotency.js # Redis Idempotency-Key deduplication & cached response replay
│ │ ├── rateLimiter.js # Redis ZSET sliding-window rate limiter
│ │ ├── validate.js # Request body/params schema validation (Zod or Joi)
│ │ └── errorHandler.js # Maps Postgres error codes (deadlocks, constraints) to HTTP status
│ ├── repositories/
│ │ ├── accountRepo.js # Account creation & SELECT FOR UPDATE row-level locks
│ │ └── ledgerRepo.js # Double-entry DEBIT/CREDIT & transaction status queries
│ ├── services/
│ │ ├── accountService.js # Wallet onboarding & balance queries
│ │ └── transferService.js # Orchestrates ACID transactions & deadlock-safe ID sorting
│ ├── controllers/
│ │ ├── accountController.js
│ │ └── transferController.js
│ ├── routes/
│ │ ├── index.js # Aggregates v1 routes
│ │ ├── accountRoutes.js
│ │ └── transferRoutes.js
│ ├── app.js # Express app setup & middleware pipeline
│ └── server.js # HTTP listener & graceful shutdown (closes PG pool & Redis)
├── migrations/
│ ├── 001_create_accounts.sql
│ ├── 002_create_transactions.sql
│ └── 003_create_ledger_entries.sql
├── scripts/
│ └── migrate.js # Lightweight Node script to execute SQL migrations in order
├── tests/
│ ├── integration/
│ │ ├── concurrency.test.js # Fires parallel transfers to prove zero double-spending
│ │ ├── idempotency.test.js # Replays identical Idempotency-Keys to prove single execution
│ │ └── rateLimiter.test.js # Verifies 429 Too Many Requests on sliding-window bursts
│ └── load/
│ └── transfer-load.js # k6 benchmark script for RPS & p95 latency
├── docs/
│ └── postman_collection.json # Exported API collection for quick reviewer testing
├── .env.example # Template for DATABASE_URL, REDIS_URL, WEBHOOK_SECRET, PORT
├── .gitignore
└── package.json
```

# Routes

### Wallet &amp; Ledger Domain (/api/v1/accounts)

| Method | Endpoint                    | Middlewares            | Status Codes       | Description                                                              |
| ------ | --------------------------- | ---------------------- | ------------------ | ------------------------------------------------------------------------ |
| POST   | /api/v1/accounts            | Rate Limiter, Validate | 201, 400, 409, 429 | Creates a new wallet account (0 initial balance in minor units/kobo).    |
| GET    | /api/v1/accounts/:id        | Rate Limiter, Auth     | 200, 401, 404, 429 | Retrieves current balance, currency, and account status (ACTIVE/FROZEN). |
| GET    | /api/v1/accounts/:id/ledger | Rate Limiter, Auth     | 200, 401, 404, 429 | Cursor/offset paginated double-entry audit log (DEBIT / CREDIT entries). |

### Money Movement Domain (/api/v1/transfers &amp; /api/v1/webhooks)

| Method | Endpoint                 | Middlewares                               | Status Codes            | Description                                                                                                                                            |
| ------ | ------------------------ | ----------------------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ----- |
| POST   | /api/v1/transfers        | Rate Limiter, Auth, Idempotency, Validate | 201, 400, 409, 422, 429 | Peer-to-peer transfer. Requires Idempotency-Key header. Locks accounts in ascending ID order inside an ACID transaction. Returns 422 on insufficient f | unds. |
| POST   | /api/v1/webhooks/deposit | Idempotency, Validate                     | 200, 401, 409           | Simulated payment gateway callback (charge.success). Verifies X-Webhook-Signature (HMAC-SHA256) and credits the target wallet via double-entry ledger. |
| GET    | /api/v1/transactions/:id | Rate Limiter, Auth                        | 200, 401, 404, 429      | Fetches transaction status (PENDING, COMPLETED, FAILED) and reference metadata.                                                                        |

### System &amp; Developer Experience

| Method | Endpoint | Middlewares | Status Codes | Description                                                                                              |
| ------ | -------- | ----------- | ------------ | -------------------------------------------------------------------------------------------------------- |
| GET    | /health  | None        | 200, 503     | Pings PostgreSQL (SELECT 1) and Redis (PING) to report live system health for Render/Railway monitoring. |
| GET    | /docs    | None        | 200          | Interactive Swagger UI for testing endpoints directly in the browser.                                    |

# db

Prisma Client and the mapping from Postgres errors to HTTP errors.

| File | Exports |
|---|---|
| `service/index.js` | `db`, a Prisma Client on the `@prisma/adapter-pg` driver adapter, connected with `DATABASE_URL` as the app role, pool size `DATABASE_POOL_MAX`; `serial(run, options = SERIAL)`, a `Serializable` transaction retried up to `SERIAL_RETRIES` times when Postgres reports a serialization clash |
| `utils/index.js` | `pgCode(error)`, the Postgres error code behind a Prisma error; `isSerialClash(error)` |
| `constants/index.js` | `DEFAULT_TIMEZONE` (`Asia/Kolkata`, the default for `children.timezone` and for dates with no child); `PG_ERRORS`: Postgres error code → `[status, message]`; `SERIAL`, the options for a `Serializable` transaction; `SERIAL_RETRIES` |
| `exception/index.js` | `fromPostgres(error)` → `HttpError` or `null` (used by the error middleware) |

## Rules
- No raw SQL in app code. Use the model APIs (`db.children.findMany`, `tx.lessons.update`, …).
- Transactions: `db.$transaction(async (tx) => …)`. When the transaction reads a row and writes it back, use `serial(async (tx) => …)` instead: it runs `Serializable` and retries a clash, so a transient conflict can recover. Keep calls to outside services (Firebase, storage) out of the function, because a retry runs it again.
- Relations load with joins (`relationJoins` preview feature): an `include` or nested `select` is one query. A read with three or more relations still splits into queries Prisma runs at once, which pg 9 will refuse inside a transaction, so keep such reads outside the transaction or split them.
- Sessions run in UTC: the `utc_timezone` migration sets it on the database and `test/setup.js` stops the tests if it is anything else. Store instants; turn them into dates and weeks in JavaScript.
- jsonb columns take plain objects and arrays. Merge `metadata` in JavaScript.
- The client is generated into `node_modules/.prisma-client` by `bun run generate` (also on install).
- Postgres error codes can arrive directly on `error.cause.originalCode` or on `error.meta.driverAdapterError.cause.originalCode` (`23505` duplicate, `23503` still referenced, `23514` check, `22P02` bad format, `42501` not allowed, for example writing `audit_logs`). A `Serializable` clash (`P2034`) that is still failing after the retries is 409.

Tests: `tests/index.test.js` (jsonb round trip, error mapping, clashing writes are retried).

Run `bun run bench:writes` with local Postgres, Valkey and the Firebase emulator. It recreates `speechomania_writes`, creates 500 synthetic families and reports first-attempt status counts and p95 for signup, start and completion. Failed signups are retried separately to keep the completion workload constant. A nonzero exit means an unexpected HTTP status or fewer than 500 completed attempts.

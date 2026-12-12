# http

Shared HTTP building blocks for every feature: the error type, paging, and small request helpers.

| File | Exports |
|---|---|
| `exception/index.js` | `HttpError(status, message, details)`, `notFound(what)`, `forbidden()`, and the middleware errors `invalidJson`, `invalidFields(details)`, `signInRequired`, `sessionExpired`, `accountInactive`, `accountUnknown`, `tooManyRequests` |
| `utils/index.js` | `requestCtx(c)` (ip and request id for the audit log), `containsText(text)` (case-insensitive Prisma `contains` with `%` and `_` escaped), `isoDate(date)` (UTC), `localDay(date, zone)` (`YYYY-MM-DD` in a time zone, India by default), `fieldMessage(detail)` and `joiDetails(error)` (Joi errors as `{ field, message }` with field names in words), `pageMeta`, `pageOf(model, args, window)` (`findMany` with skip/take plus `count` on the same `where`), `pageArray(all, window)` |
| `validation/index.js` | `pageQuery`: `page` 1–10000 (default 1), `page_size` 1–100 (default 25); `pageOnly` (a query with just those); `idParams` (`:id` as a UUID) |
| `constants/index.js` | `PAGE` limits used by `pageQuery` |

## Contracts
- Every list returns `{ items, page, page_size, total, total_pages }`. `pageOf` runs the count as a separate query, so a page past the end still reports the real total.
- Errors reach the client as `{ error: { message, details? } }` through `src/middleware/error.js`. Unauthorised records are 404, wrong-role actions 403.

Tests: `tests/index.test.js`.

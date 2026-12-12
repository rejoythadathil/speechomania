# soft-delete

How a deleted row is marked so Backup can list and restore it. Rows with a `deleted_at` column set it; lessons and assessments use `status: 'soft_deleted'`. Either way `metadata.deleted` holds who deleted it, when, and anything the restore needs (for example the earlier status).

| File | Exports |
|---|---|
| `constants/index.js` | `SOFT_DELETED` (the status), `ERASED_EMAIL` (suffix given to a person's email when they are erased for good) |
| `utils/index.js` | `deletedMark(user, extra, now)`, `withoutMark(metadata)` |

Retention, purge and restore live in the `backup` feature. Tests: `tests/index.test.js`.

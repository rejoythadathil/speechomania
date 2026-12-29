# backup

Deleted children, people, mentor notes, lesson drafts and assessment drafts are listed here, where an admin can restore them at any time. For the backup period (60 or 90 days, default 90) their state is In Backup, then Deleted. Nothing is removed. Admin only.

| Method | Path | Input | Returns |
|---|---|---|---|
| GET | `/backup` | | `{ retention_days, counts: { children, people, notes, lessons, assessments } }` |
| GET | `/backup/settings` | | `{ retention_days }` |
| PUT | `/backup/settings` | `{ retention_days: 60 \| 90 }` | `{ retention_days }`; written as a `settings.backup_updated` audit entry, and the latest one is the setting |
| GET | `/backup/:type` | `page`, `page_size` | page of `{ id, type, title, detail, deleted_at, deleted_by, purge_on, days_left }`, newest first |
| POST | `/backup/:type/:id/restore` | | `{ id, type, restored }`; audited as `backup.restored`. 404 if the item is not in Backup |

States: active → soft deleted (In Backup) → Deleted once `days_left` reaches 0 (`purge_on` is that day). The state is worked out from the date; no job runs and the row, its results and its files stay. Restoring makes it active again from either state.

- Soft deleted means `deleted_at` set for children, people and notes (as before), and `status: 'soft_deleted'` for lesson and assessment drafts. Every delete also writes `metadata.deleted` (`at`, `by`, the status before, and for mentors the children that lost them).
- Restore puts the previous status back. A child whose parent is deleted, or a note whose child is deleted, is 409 until that is restored first; a lesson draft is 409 if the lesson has a newer draft. A restored person can sign in again, and a restored mentor gets back the children that still have no mentor, including children that are still in Backup.
- A parent's erasure request (`POST /users/:id/erase`) is immediate and never goes to Backup. It is the only thing that deletes rows and files.

## Errors (`exception/index.js`)
- `backupItemNotFound` 404
- `restoreParentFirst` 409 (a child whose parent is deleted), `restoreChildFirst` 409 (a note whose child is deleted), `draftExists` 409 (a lesson draft while the lesson already has a newer draft)

Files: `route/index.js`, `controller/index.js`, `service/index.js`, `validation/index.js`, `constants/index.js`, `exception/index.js`, `utils/index.js` (`daysLeft`, `purgeOn`), `tests/index.test.js`. The deletion mark (`deletedMark`, `withoutMark`, `SOFT_DELETED`) lives in `common-service/soft-delete`.

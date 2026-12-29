# users

Admins manage staff and parent accounts. Every route is admin only.

| Method | Path | Input | Returns |
|---|---|---|---|
| GET | `/users` | `role`, `status` (one, or several comma-separated: `active,invited` for pickers), `q` (name or email), `deletion` (`pending`, `declined`), `page`, `page_size` | page of users; `metadata.deletion_request` carries a parent's deletion request |
| POST | `/users` | `email`, `full_name`, `phone`, `role` (`admin`, `mentor`, `parent`) | `{ user, inviteLink }`: the Firebase link the admin sends. `metadata` is server-owned and never taken from the client |
| PATCH | `/users/:id` | `full_name`, `phone`, `status` (`active`, `disabled`) | user; whenever `status` is sent the Firebase account is set to match (disabled or enabled), even if the row already had that status, so a retry repairs a failed sync |
| DELETE | `/users/:id` | | 204; moves the person to Backup and disables sign-in; a mentor's children become unassigned and are given back on restore, see `backup` |
| POST | `/users/:id/erase` | | 204; only for a parent with a pending deletion request (see `account`). Deletes their children, every photo of them, and every attempt and remark about them, replaces the parent's email, name, phone and metadata, removes the Firebase account, and logs `user.erased` with counts only |
| POST | `/users/:id/deletion/decline` | `note` | user; the request becomes `declined` with the note, which the parent sees. They can ask again |

## Errors (`exception/index.js`)
- `userNotFound` 404
- `cannotDisableSelf`, `cannotRemoveSelf` 400
- `emailTaken` 409: a live account already uses the email
- `emailInBackup` 409: the email belongs to a removed person; restore them from Backup
- `parentHasChildren` 409: a parent with children cannot be removed
- `noDeletionRequest` 409: erase or decline without a pending request

Files: `route/index.js`, `controller/index.js`, `service/index.js`, `validation/index.js`, `constants/index.js`, `exception/index.js`, `tests/index.test.js`.

# remarks

Notes about a child from mentors and admins, internal or shared with the parent.

| Method | Path | Roles | Input | Returns |
|---|---|---|---|---|
| GET | `/children/:childId/remarks` | all | `page`, `page_size` | page of remarks, newest first; parents get `shared` only |
| POST | `/children/:childId/remarks` | admin, mentor | `body`, `visibility` (`internal` default, `shared`), `metadata` | remark |
| PATCH | `/remarks/:id` | admin, mentor | `body`, `visibility` | remark (authors only) |
| DELETE | `/remarks/:id` | admin, mentor | | 204 (author or admin); moves the note to Backup, see `backup` |

Every write rechecks that the child is still in the user's scope, so a mentor moved off a child loses edit access too.

## Errors (`exception/index.js`)
- `remarkNotFound` 404; editing someone else's remark is 403.

Files: `route/index.js`, `controller/index.js`, `service/index.js`, `validation/index.js`, `exception/index.js`, `tests/index.test.js`.

- Every write keeps `children.last_remark_at` (the newest non-deleted remark): set on create, recomputed by `refreshLastRemark` on delete and on restore from Backup.

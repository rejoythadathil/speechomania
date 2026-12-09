# Database schema
The schema is defined in `api.speechomania/prisma/schema.prisma`; every change since is a migration in `prisma/migrations/`. Those two are the only source of truth for the tables; there is no separate SQL copy. It has **8 data tables** (the eighth, `assessments`, was added on 2026-11-01) and, since 2026-12-07, a config table (`dashboard_charts`) and a rollup table (`play_weeks`) for the dashboard.

| Table | Holds | Replaces |
|-------|-------|----------|
| `users` | Admins, mentors, parents. `role` column; `status = invited` until the Firebase invite is accepted. | invites |
| `children` | Profile, parent, current mentor, sensory settings, PIN, assigned lesson slugs (a JSON array), assigned assessments (`[{ assessment_id, due_on, assigned_by, assigned_at }]`), consent version and date. | consents, mentor assignments, lesson and assessment assignments |
| `lessons` | One row per version (`slug` + `version`). At most one draft and one published per slug; published rows never change. | separate versions table |
| `attempts` | One row per lesson or assessment attempt (exactly one of `lesson_id`, `assessment_id`; a CHECK enforces it), pinned to the exact lesson version. Step events as JSON, stars earned (lessons), score in `metadata.result` (assessments). | attempt events, reward ledger, assessment results |
| `assessments` | Assessments built from lesson questions: `items` (copied questions), `settings` (scoring, play, data collected, who sees the score), `status` draft, published or archived. See [11-assessments](11-assessments.md). | question banks, assessment versions |
| `remarks` | Notes on a child written by a mentor or an admin, internal or shared. `seen_at` drives the unread count. | notifications |
| `change_requests` | Mentor requests to change a lesson, with admin review. | |
| `play_weeks` | Rollup: finished lesson plays per child, week and level (plus `all`), kept up to date when a play finishes. Charts read it instead of `attempts`. See `common-service/rollup/docs`. | counting attempts per request |
| `dashboard_charts` | Config: one row per dashboard chart (source, roles, series, filters, cache time, headline). See `src/routes/v1/charts/docs`. | hard-coded charts |
| `audit_logs` | Append-only record of every change and every view of a child's data. Also the history of mentor reassignments. | |

Not in the database:
- **Media and generated audio:** S3 only. The audio file name is a hash of text + voice + settings, which is the cache.
- **Reports and background jobs:** BullMQ job state in Valkey, PDFs in S3.
- **Data export and erasure:** an admin action, written to `audit_logs`.

Rules:
- **IDs:** UUID v7 (`uuidv7()`, built into Postgres 18), so IDs are time-ordered and index-friendly.
- **App DB role:** the API connects as `speechomania_app` (not the table owner) and cannot update or delete `audit_logs`. Migrations run as a separate owner role.
- **`metadata` column:** every table has `metadata jsonb NOT NULL DEFAULT '{}'` for extra values that don't have a column yet (imports, migrations, data transfer). Anything that is filtered, joined or must be valid gets a real column instead. Joi validates what goes into it, and personal data is not dumped there.
- **Soft delete:** `deleted_at` on users, children and remarks. Hard delete only through the erasure action.
- **Total stars** for a child are `SUM(attempts.stars)`; badges are computed from attempts, not stored.
- **Lesson content** (`lessons.content`): `player` picks how the lesson plays. `story` (`steps: [{ text }]`), `pick` (`contrast`, `lines` for intro/quiz/retry/skip/outro/reward, steps with `text`, `choices`, `answer`, `actor`, `act`, `praise`, `teach`), or a game with `rounds` (how many steps one play uses, at most 20): `shark` and `balloons` (steps with `word` and a picture; the other steps' pictures are the wrong options, so at least three), `yesno` (`answer` true or false), `match` (opposite pairs: `first`, `second` and two `art`; three pairs per board), `place` (`art` is the thing and the place, `choices` are positions such as in, on, under), `compare` (one `art` per choice), and `bubbles`, `squish` (plus `first`, `second`), `train` (gap marked `…`), `why` (each with `choices` and an `answer` from them). Any step can have `art` (1–3 illustration names from the app's OpenMoji library) or `image_key` (an S3 key, signed into `image_url` when a parent opens it), and `praise` and `sentence` lines. Any line can carry `audio: { key, duration, words }`, written by `bun run audio <slug>`. Joi in `src/routes/v1/lessons/validation/index.js` is the definition.
- **Attempts:** a `pick` attempt has two pages per step (Learn and Show me); `events` holds one entry per answered page (`step`, `index`, `choice`, `correct`, `wrongs`, `latency_ms`). Stars are set by the API when the attempt completes.

Add a table only when a column stops being enough, for example a child who needs two mentors at once.

Analytics (mentor performance, child progress) will be read from materialized views refreshed by the worker, not computed live on every page load. The current dashboard counts are simple live queries; they move to materialized views when the data grows.

Prisma Migrate adds one bookkeeping table, `_prisma_migrations`, which holds no product data and is revoked from the app role.

New migrations: `bun run migrate:new <name>` diffs `schema.prisma` against the local database (`prisma migrate diff`) and writes a comment-free `migration.sql`. `prisma migrate dev` is not used, because its shadow database cannot replay the migration that revokes `_prisma_migrations` from the app role.

Prisma cannot express CHECK constraints, the `citext` extension or grants, so those live as hand-written SQL inside the migration files. Partial unique indexes are in `schema.prisma` (preview feature `partialIndexes`). `bun run migrate:check` fails CI if `schema.prisma` and the migrations disagree.

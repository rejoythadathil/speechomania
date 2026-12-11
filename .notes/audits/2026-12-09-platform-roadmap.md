# Platform roadmap, 2026-12-09

Everything the platform needs after the [code audit](2026-12-09-code-audit.md) and the [storage plan](2026-12-09-storage-plan.md), as an ordered list of PRs. Each PR is one concern, is tested locally in the browser before it is opened, and is merged only on a go-ahead. Item numbers like "audit 8.3" point to section 8 of the code audit.

## Where the platform stands

- **Sound.** The API is lean: 1.8% repeated code, rules kept, and no path from one family to another's data across all 84 endpoints. Sign-in and permissions are layered properly (token, then session, then the role from Postgres, then a role guard, then ownership in the query).
- **Weak spots**, in order of risk:
  1. Backups and media recovery (storage plan).
  2. A few places where the client can write what only the server should (`metadata`, stars).
  3. Hot screens that count raw rows instead of reading rollups.
  4. Shared rules living inside features.
  5. An app that grew by copying screens.
  6. About 20 endpoints without a scoping test.
- **Not built yet** (from the notes README): audio and report workers, media uploads, invite emails, error tracking.

## Status, end of 2026-12-09
Phase 2 is done, and so is most of what the second audit found (see section 10 of the code audit).
- **Where it lives:** the work is on local branches, merged into `review-all` and tested there.
  - Sessions and errors: `server-owned-fields`, `errors-and-logs`, `atomic-writes`, `public-endpoints`.
  - Small fixes: `test-db-name`, `date-only-values`, `picker-statuses`.
  - Security and housekeeping: `dependency-updates` (patched Hono, Joi, React Router, Firebase; no critical advisories left) and `doctor` (investigation scripts with rules, stale schema copies removed).
  - Fix groups: `fix-shell`, `fix-children`, `fix-assessments`, `fix-identity`, `fix-lessons`, `fix-learning`.
- **Order:** each branch is built on `review-all` as it was when the branch started, so the PRs go in after the seven Phase 0 branches, in the order above, rebased onto `main` one at a time.
- **Not started:** Phases 1 and 3 to 8.

## Order of work

| Phase | What | PRs | Why this order |
|---|---|---|---|
| 0 | Ship the seven branches already built and tested (`review-all`) | 7 | Done work; session timeouts close the biggest gap |
| 1 | Backup, storage safety and the library layout (storage plan Phase A) | 6 (one done) | Data loss is the only failure we can't undo. This is the next piece of work |
| 2 | Security and correctness fixes from the audit | 6 (done) | Client-writable fields and silent data loss |
| 2b | Security hardening ([security review](2026-12-09-security.md)) | 3, plus console settings | Admin multi-factor sign-in, a Content-Security-Policy, a shorter admin session |
| 3 | Rollups and caching for the hot screens | 5 | Restores the dashboards rule; the sidebar and child home stop scanning tables |
| 4 | Children's audio speed (storage plan Phase B) | 3 | Largest win children will feel |
| 5 | API structure: shared rules into `common-service`, tests, docs | 3 | Makes every later change safer |
| 6 | App reuse and app bugs | 6 | About 880 lines out, and the copied bugs fixed once |
| 7 | Storage housekeeping and monitoring (storage plan Phase C) | 4 | |
| 8 | Product work not built yet | — | Planned separately |

**Total: 43 PRs** before product work. Phases 2-3 and 5-6 can run in parallel with the storage phases, because they touch different files.

## Phase 0. Open PRs for the finished branches

In this order, after the localhost look:
1. `session-timeouts`
2. `release-after-ci`
3. `child-mode-safety`
4. `api-stability`
5. `split-bundle` (built on 3)
6. `db-speed` (built on 4)
7. `backup-plan` (docs)

## Phase 1. Backup and storage safety

Storage plan PRs 1-6 (PR 5 is already done on `fix-lessons`):
1. Media backup off the box.
2. Fix, encrypt and expire the dump.
3. Protect backups from the server.
4. Lock the media location down.
5. Sign only known paths.

Needs answers first: which backup provider and whether it supports Object Lock; where the backup passphrase is kept; which RustFS key the API uses.

## Phase 2. Security and correctness

| PR | Fixes | Audit | Size |
|---|---|---|---|
| 2.1 Server-owned fields | Whitelist client `metadata` keys on children and remarks; cap stars at `maxStars` and reject event indexes past the attempt; drop the unused `avatar_key` and step `audio_key` | 8.1, 8.3 | S |
| 2.2 Errors and logs | Prisma `P2025` → 404; server-generated request ids; nested redaction of `email`, `phone` and `authorization` with a test; exit code 1 on an uncaught exception; timeouts on `/health` | 8.4-8.6, core | S |
| 2.3 Sign-in paths | Audit the invited → active switch through a users service call; tests for no token, bad token, unknown, disabled, deleted and invited users; the right message for a non-Google signup | 8.10, 8.22 | S |
| 2.4 Firebase consistency | `createUser` removes the Firebase user if the insert fails; the purge deletes Firebase users one by one, logs failures and keeps a retry list | 8.7, 8.8 | S |
| 2.5 `serial()` everywhere it belongs | `deleteChild` (one read), `assignMentor` and `assignLessons`, `lessons-sync give()` with an audit row, `startAttempt` with retakes off, `rebuildRollup` reading inside its transaction with `NO_LEVEL` as the default; `recordProgress` checks the child is active | 8.9, 8.11 | M |
| 2.6 Public endpoints | `/showcase` under `publicLimit`; expression indexes for `/verify` (`diff->>'code'`, `diff->>'sha256'` where `action = 'report.issued'`); limit repeated `report.flagged` writes | 8.15, core | S |

## Phase 2b. Security hardening

| PR | Change | Size |
|---|---|---|
| S1 Admin multi-factor sign-in | Turn on TOTP multi-factor in Firebase Identity Platform; the app enrols admins on their next sign-in; `requireAuth` refuses an admin token without `firebase.sign_in_second_factor` | M |
| S2 Content-Security-Policy | One policy in nginx for the app (our origin, our API, the Firebase auth hosts, `data:` and `blob:` images); a week as report-only, then enforced | S |
| S3 Shorter admin sessions | `SESSION_MAX_HOURS` by role, admins 8 hours | S |
| Console, no PR | Restrict the Firebase web API key to our domains, email-enumeration protection on, email-and-password self sign-up off; limit the service account to the Firebase Auth admin role and add a yearly key rotation to the runbook | — |

## Phase 3. Rollups and caching

| PR | Change | Audit | Size |
|---|---|---|---|
| 3.1 Care rollup | Per-child "last remark at" and "has lessons", kept on write; `careRows`, the badges and follow-up read it; the sidebar fetches badges once per navigation | 8.2, 8.18 | M |
| 3.2 Remark weeks | A `remark_weeks` rollup like `play_weeks`, written in the remark transaction; `remarksByWeek` reads it; a rebuild script | 8.2 | M |
| 3.3 Child totals | Star total and best per lesson per child, kept in `recordProgress`; `getLearner` and `listShelf` read them | 7 (table) | M |
| 3.4 Read caches | Valkey for published lessons (`currentOnly`, by id) and the showcase, cleared on publish, archive and delete; an in-process cache for chart configs; `/auth/me` without counts | 7 (table) | M |
| 3.5 Assessments and exports | Batch `assignAssessment` (one scoped `findMany`); `select` instead of `include` on lists; bound `listResults` and `resultSummary`; `resultsWorkbook` reads once, signs nothing and caps at 5,000; reports check `limitExports` first | 8.13-8.17 | M |

API benchmark for phase 3:
- Locally, with the seed and about 500 extra children and 5,000 attempts from a bench seed, count queries per request.
- Use Prisma's query event, logged in a test helper, and time p50/p95 over 200 calls each.
- Endpoints: `/dashboard/badges`, `/dashboard`, `/learning/children/:id`, `/lessons`, `/showcase`, `/assessments/:id/summary`.
- Targets: no endpoint's query count grows with the number of children or attempts, and p95 stays flat as the bench data doubles.

## Phase 4. Children's audio speed

Storage plan PRs 7-9:
- Cacheable audio.
- Preload and fall back.
- Smaller files.

Measured in the storage plan's benchmark table.

## Phase 5. API structure

| PR | Change | Audit | Size |
|---|---|---|---|
| 5.1 Shared rules into `common-service` | New `common-service/scope` (`childScope`, `requestScope`, `findScopedChild`) and `common-service/soft-delete` (`SOFT_DELETED`, `deletedMark`, `withoutMark`); one rounds-per-play helper for `stepsTotal`, `maxStars` and `perPlay`; `playerOf`; move `weekKeys` and `remarkSeries` next to `weekKey`. Removes most of the ~30 cross-feature imports and the duplicate scope rules | 4, 8.21 | M |
| 5.2 Shared small helpers | `idParams` and `pageOnly` in `common-service/http/validation`; one Joi error mapper; one atomic per-minute counter; one date-to-day helper with a zone; one sha256; `avatarOf` and the key-word highlighter in one place each | 4 | S |
| 5.3 Tests and docs | Delete the dead `GET /remarks/unread` and `POST /remarks/:id/seen`; scoping tests for the ~20 endpoints listed in audit 8.22; `tests/` for change-requests and audit; unit tests for the 12 untested utils; audit filter with `assessment`, `attempt` and `settings`, ordered by `created_at`; fix the 8 docs mismatches | 8.22-8.24 | M |

## Phase 6. App reuse and bugs

| PR | Change | Lines out | Size |
|---|---|---|---|
| 6.1 `useSubmit` and `FormModal` | 26 submit sites and 10 modals; fixes the missing error handling in settings and the success-styled error | ~250 | M |
| 6.2 List pages | `useListQuery`, `SearchInput` and `ListPanel` for 7 screens; reset on a new `?q` and on a role switch in People | ~120 | M |
| 6.3 Games | `useChoice` for the 9 answer handlers; merge `choose` and `compare`; reuse the intro flow in `say` and `story` | ~150 | M |
| 6.4 Detail screens and players | Shared header and actions for the lesson and assessment detail screens; one player route for lessons and assessments; `BackLink` | ~140 | M |
| 6.5 Fewer requests | Dashboard requests in parallel and none for parents; `/children/:id` returns assigned lesson titles (no 100-lesson lookup); AssignPanel uses the picked child | — | S |
| 6.6 Smaller bundle and cleanup | Lazy-load the avatar library and the preview player; delete the dead template-copy file, unused BoardUI exports and `compact`; replace the hand-drawn settings cover; record BrandMark in `assets.md` | ~200 KB less on work pages | S |

App benchmark: the build's chunk sizes before and after 6.6 (`bun run build` output); requests and time to first chart on the dashboard (DevTools, Fast 4G) before and after 6.5.

## Phase 7. Storage housekeeping

Storage plan PRs 10-13:
- `audio:prune`
- WAL safety
- Monitoring with outside checks and error tracking
- Restore drill

## Phase 8. Product work not built yet

Each of these gets its own plan when it is picked up:
- Invite emails (today the admin copies the link).
- Media uploads (lesson photos). Goes under `library/pictures/` from storage PR 6.
- Audio and report workers (moving long jobs off the request).
- Error tracking, if not already done in storage PR 12.

## Success measures

| Measure | Now | After |
|---|---|---|
| Endpoints | 84, 4 unused, about 21 without a scoping test | 80 now; most have a scoping test; the rest are in 5.3 |
| Client-writable server fields | `metadata` on children and remarks, stars | none |
| Dashboard screens counting raw rows | 2 | 0 |
| Cross-feature imports | ~30 | only feature-to-feature service calls that are real dependencies (exports → assessments, reports → learning) |
| App repeated code (4-line window) | 9% | under 3% |
| Work-page JavaScript before first paint | entry 470 KB + avatars 171 KB | avatars lazy |
| Data with an off-box copy the server can't delete | database only, deletable | database and media, protected |
| Replay of a lesson | ~35 downloads | 0 |
| Time to notice an outage | never, from outside | ≤ 15 minutes |

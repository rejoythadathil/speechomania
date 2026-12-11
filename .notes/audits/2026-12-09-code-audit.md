# Code audit, 2026-12-09

A line-by-line audit of `api.speechomania` and `app.speechomania` on branch `review-all` (main plus the seven open fix branches from 2026-12-08). Every non-test file was read in full. Nothing was changed while auditing.

Companion documents:
- [Storage and S3 plan](2026-12-09-storage-plan.md), the second step
- [Platform roadmap](2026-12-09-platform-roadmap.md), everything the platform needs, in order

## 1. Audit log

Every audit run on the platform so far, newest last.

| Date | Audit | What it covered | Outcome |
|---|---|---|---|
| 2026-11-04 | Prod hardening | Droplet firewall, SSH, Docker, nginx, pull-based releases | Shipped with the first deploy |
| 2026-11-23 | Network audit | Response headers, caching of personal data, what mentors receive, nginx version leak | PR #52: `no-store` on the API, consent records hidden from mentors, nginx version hidden |
| 2026-12-08 | Platform stability audit | Full test run, API review, app review, deploy and CI review | 7 fix branches: `session-timeouts`, `release-after-ci`, `child-mode-safety`, `split-bundle`, `api-stability`, `db-speed`, `backup-plan`; merged locally into `review-all`, not yet PRs |
| 2026-12-08 | Sign-in, data segregation and env review | Where authentication and authorisation happen, whether one family can reach another's data or media, S3 paths, env strength | No cross-family path found. Env stays as one `.env` on the Droplet (decision). Session timeouts added (branch `session-timeouts`) |
| 2026-12-08 | Backup audit | `08-backup-recovery.md` against what `deploy.speechomania` does | 8 gaps, plan in [12-backup-plan.md](../12-backup-plan.md) |
| 2026-12-09 | Line-by-line code audit | This document: imports, endpoints, every Prisma call, Valkey use, architecture rules, duplication, dead code, bugs | 2 high, 63 medium, about 220 low (section 3); storage in the companion plan |
| 2026-12-09 | Second pass, code as the only source of truth | Eight reviewers, every line, flows traced from the tap to the database and back, no comparison with docs | 14 high, 57 medium, about 125 low (section 10); fixed on 13 branches, merged into `review-all` |
| 2026-12-09 | Security review | What each credential unlocks, token storage and leaks (URLs, logs, storage, bundle, git history), open ports, server login, known vulnerable packages | No leak found; dependency advisories 24 and 17 down to 5 and 4 with none critical; gaps ranked in [the security review](2026-12-09-security.md) |

## 2. How this audit was done

- Five reviewers, each with a fixed slice and the same checklist (CLAUDE.md and `10-folder-structure.md` as the rulebook): API core (server, app, middleware, config, all 11 `common-service` modules, scripts, schema), API routes part A (account, assessments, audit, auth, backup, change-requests, charts, children, dashboard), API routes part B (exports, learning, lessons, remarks, reports, search, showcase, signup, users, verify), the app (all 139 files), and storage.
- For each file: imports, endpoints (method, path, roles, validation, pagination, scope, test, docs), every Prisma call (scope, `take`, N+1, over-fetch, `serial()`), Valkey use, the folder and zero-comment rules, duplication, dead exports, bugs.
- Duplication was also measured mechanically: a script normalises every line (drops blanks, imports and bracket-only lines) and finds every run of 4 or 6 identical lines that appears in more than one place.
- The serious findings were re-checked by hand against the code before being written here (child and remark `metadata`, uncapped stars, Prisma `P2025`, log redaction, request ids, the nginx media location, the `pg_dump` pipe).
- The full per-file reports are the appendices at the end of this file.

Checks that passed everywhere: Prettier and ESLint clean, zero comments, no raw SQL outside migrations, no mock data, every `common-service` module has `tests/` and `docs/`, every app API call goes through `services/api.js`, child mode never imports BoardUI.

## 3. Headline numbers

### Size

| | Files (non-test) | Lines | Code lines* | Endpoints |
|---|---|---|---|---|
| API (`src`, `common-service`, `scripts`, `config`) | 164 | 7,789 | 5,300 | 84 |
| App (`src`) | 139 | 14,607 | 10,888 | |

\* Without blank lines, imports and bracket-only lines.

### Findings by severity

| Slice | High | Medium | Low |
|---|---|---|---|
| API core | 0 | 11 | 41 |
| API routes A | 2 | 20 | 50 |
| API routes B | 0 | 19 | 63 |
| App | 0 | 13 | ~68 |
| **Total** | **2** | **63** | **~222** |

The child `metadata` finding is rated medium in the slice report and raised to high in section 8 after checking it.

## 4. Reuse: are we bloated?

**API: no.** Duplicated code is 13 lines with a 6-line window and 94 lines (1.8%) with a 4-line window. The folder rules (one concern per file, shared code in `common-service`) are working. What repeats is small helpers, not blocks:

| Repeated function | Copies | Where |
|---|---|---|
| Child scope rule (`mentor_id` / `parent_id`) | 4 | `children/utils:3`, `dashboard/service:8`, `charts/service:19` (different meaning, same name), inline in `auth/service:7` |
| Change-request scope (`requested_by`) | 3 | `change-requests/service:34`, `dashboard/service:9`, inline in `auth/service:9` |
| Rounds per play (pool capped, match counted in boards) | 3 | `learning/utils` `stepsTotal` and `maxStars`, `lessons/utils` `perPlay` (already drifted: `maxStars` returns 1 for story and cards) |
| `content.player ?? 'story'` | 4 API + 8 app | `assessments/utils:19`, `learning/service:92`, `lessons/utils:7`, `lessons/service:110`; app `lesson-content.jsx:22` and 7 inline copies |
| Per-minute Valkey counter | 2 | `middleware/rate-limit.js:6-19`, `common-service/reports/service:41-51` |
| Joi error to field errors | 2 | `middleware/validate.js:26-31`, `charts/service:128-133` |
| Date to `YYYY-MM-DD` | 3 | `http/utils` `isoDate` (UTC), `reports/utils` `isoDay` (server time, so export names show yesterday before 05:30 IST), `rollup/utils` `localDay` (zone) |
| `Joi.object(pageQuery)` / `idParams` | 7 / 10 | every feature's `validation/`; `learning/validation` has the same id schema twice |
| `signAudio` loop over assessment items | 2 | `learning/service:279`, `assessments/service:169` |
| `avatarOf` | 3 | `remarks/utils:1`, `search/service:45`, `auth/service:41` |
| Key-word highlighter `bare()` | 4 | `reports/utils:81`, app `landing.jsx:22`, `games/card.jsx:9`, `read-along.jsx:9` |
| sha256 hex, drop-a-metadata-key, "draft else published by slug" | 2 each | storage/reports utils; `backup/utils` and `account/utils`; both lesson scripts |

Exception factories with the same name (`lessonNotFound`, `attemptNotFound`, `assessmentNotFound`, `onlyDraftsEditable`, `cannotRemove`) appear in two features each. Each feature owning its errors is the rule, so these are fine.

**App: moderately.** 441 lines repeat with a 6-line window and 986 (9%) with a 4-line window. About 880 lines (6%) could go by sharing, and five patterns account for 550 of them:

| Pattern | Copies | Lines to save |
|---|---|---|
| Submit boilerplate (`pending`, `error`, try/catch/finally) | 26 | ~150 (`useSubmit`) |
| List page scaffold (search, filters, table, footer) | 7 screens | ~120 (`useListQuery`, `ListPanel`) |
| Form modal (Cancel/Submit footer, form id, alert) | 10 modals | ~100 (`FormModal`) |
| Game answer handler and class set | 9 games | ~90 (`useChoice`), plus ~40 by merging `choose` and `compare` |
| Lesson and assessment detail header and actions | 2 screens | ~90 |

The rest (lesson and assessment players, combobox shell, reorder list, `StatCard` vs `KpiTile`, local page slice, child row, back link, and so on) is listed in Appendix D.

**Verdict.** The API is lean and keeps its rules. The app works but grew by copying the first working screen; it needs one round of shared hooks and components, not a rewrite.

## 5. Dead code

Nothing large is dead and no file is unused.
- API: no fully dead export. 18 functions are exported but only used in their own file or its tests (`pageMeta`, `pdfFile`, `isoDay`, `localDay`, `mediaReady`, `VOICE_SETTINGS`, `checkBudget`, `loadConfig`, `playerOf`, `contextFor`, `purgeOnce`, `CARD_TIPS`, `progressDocument`, `cardsDocument`, `cardWords`, `placePictures`, `rowPictures`, `exampleOf`). The `audio_key` step field in lesson validation and `children.avatar_key` are accepted but never read.
- App: `compact` in `charts/scale.js` is unused. The vendored BoardUI `template-copy.jsx` is effectively dead (its providers are never mounted), and 8 BoardUI exports are never used. 10 app exports are only used in their own file.

## 6. How sign-in and permissions are layered

Order of middleware on every `/v1` request (`src/app.js:20-48`, then `src/routes/v1/index.js:24-46`):

| # | Step | Effect |
|---|---|---|
| 1 | `requestId` | Request id. Today it accepts a client-sent `X-Request-Id` (finding) |
| 2 | `context` | Client IP (from `X-Real-IP` only when `TRUST_PROXY`), request log |
| 3-6 | `secureHeaders`, `cors` (exact origins), `Cache-Control: no-store`, 1 MB body limit | |
| 7 | `rateLimit` | 300 a minute per IP, in Valkey |
| 8 | `publicLimit` | 20 a minute per IP on `/signup/*` and `/verify/*` |
| 9 | Public routes | `/showcase`, `/signup` (its own Google check), `/verify` |
| 10 | `requireAuth` | Firebase token checked (401) → Valkey session: signed out, idle, or past the maximum (401) → `users` row by `firebase_uid`, not deleted: unknown or disabled is 403. **The role comes only from Postgres.** |
| 11 | `allow(roles)` per route | Wrong role is 403 |
| 12 | `validate` | Joi on params, query and body; 400 with field details |
| 13 | Service | Ownership in the Prisma `where`. A record outside your scope is not found, so 404 |
| 14 | `onError` | Named errors to their status; Postgres codes mapped; everything else 500 |

**Can family X see family Y?** No path was found in any of the 84 endpoints. Every child-keyed read in child mode goes through `findLearner` (`parent_id = user.id`, active, not deleted). The attempt update scopes through `child.parent_id`. Lessons and assessments open only when they are in that child's assigned list. The media bucket holds only lesson voice files, keyed by a hash of the text and shared by everyone, so a signed URL never carries family data. Section 8 lists the two places where this could break in future (signing any key, client-writable metadata).

### Endpoints: are 84 too many?

The count comes from Hono's own route table (`app.routes`): 84 endpoints plus `/health`. A text search of the route files finds only 58, because many routes are written over several lines.

| Audience | Endpoints | Features |
|---|---|---|
| Public (no sign-in) | 7 | showcase 4, signup 1, verify 2 |
| Own sign-in and account | 7 | auth 4, account 3 |
| Child mode (parent only) | 8 | learning |
| Work views (admin, mentor, parent) | 62 | lessons 10, children 10, assessments 10 (+1 attempt), users 7, dashboard and charts 5, backup 5, remarks 4, change-requests 4, reports 2, exports 2, search 1, audit 1 |

By method: 44 GET, 22 POST, 8 PATCH, 3 PUT, 7 DELETE.

**Not too many.** That is about 6 per resource across four audiences, and each one maps to a single screen action with its own role guard and scope. The ones that look like they could merge are kept apart for a reason:
- `PUT /children/:id/mentor` and `/lessons` are not folded into `PATCH /children/:id`, because the roles differ: a mentor may assign lessons but not edit the child.
- `PATCH /lessons/:id/check` is separate because it changes a published lesson, which `PATCH /lessons/:id` (drafts only) must refuse.
- The staff `/children/:childId/assessments` and the child-mode `/learning/children/:id/assessments` return different shapes for different roles.
- `DELETE /users/:id`, `/erase` and `/deletion/decline` are three different actions with different audit trails.

A generic endpoint (one CRUD route per table, or GraphQL) would cut the count but move role and scope checks into one shared, harder-to-test place. That is the opposite of what keeps families apart today.

**What is wrong:**
1. **Four endpoints the app never calls.** Every request path the app builds was traced from the code (`api()`, `useResource()`, `download()`, template strings and paths passed between components) and matched against Hono's route table. Scripts and seeds call services directly, never HTTP. Only tests call these:

   | Endpoint | Why it is unused |
   |---|---|
   | `GET /remarks/unread` | The admin dashboard stopped using it on 2026-11-08 |
   | `POST /remarks/:id/seen` | Same redesign |
   | `GET /change-requests/:id` | The change-requests page shows everything from the list |
   | `GET /users/:id` | People edits from the list row |

   All four are removed in the fix branches, which brings the API to 80 endpoints. Two more are called only in part: parents fetch `GET /dashboard` and ignore the answer, and `GET /dashboard/follow-up` allows admins although only the mentor dashboard calls it.
2. **Three endpoints do the same expensive work.** `/dashboard`, `/dashboard/badges` and `/dashboard/follow-up` each run the full care scan (`careRows`); badges computes the whole follow-up list just to count it. Fixed by the care rollup (roadmap 3.1), not by merging.
3. **Mount points are inconsistent.** `remarks` and `assessments` mount at `/`, so their paths (`/children/:childId/remarks`, `/assessment-attempts/:attemptId`) are not visible in `v1/index.js`. Mounting each feature under its own prefix, or listing the paths in the module docs, makes the API easier to read.
4. **About 21 endpoints have no scoping or role test** (section 8, item 22), and 8 docs disagree with the code.

**How each endpoint is handled.** Every one of the 84 follows the same path, checked file by file:
- `route/` (path, `allow(roles)`, `validate(schema)`)
- `controller/` (reads `c.get('valid')`, calls one service function, sets the status)
- `service/` (Prisma with scope in the `where`; `serial()` for read-then-write; `audit()` inside the write; named errors from `exception/`)
- `onError` (status and message)

Every route that takes input validates it. Routes without `allow` are open to every signed-in role on purpose (for example `GET /children`) and narrow by role in the query. Lists use `pageOf` or `pageArray`.

## 7. Does every DB call go through Valkey?

No, and most should not. Postgres is the source of truth. Valkey holds short-lived state and a few caches. Every place the API uses it:

| Where | What for | How it is cleared |
|---|---|---|
| `middleware/rate-limit.js` | Per-IP counters per minute | 60 s TTL |
| `common-service/session` | Sign-in session marks (idle, maximum, signed out) | TTL |
| `common-service/reports` | Exports per user per minute (10) | 60 s TTL |
| `charts/service` | **The only read cache**: dashboard chart results | Key includes the chart config's `updated_at`; data writes do not clear it, so up to `cache_seconds` (60 s) stale by design |
| `backup/service` | Lock so only one API container runs the purge | `PX` TTL |
| `app.js` `/health`, `server.js` | Ping and close | |

Hot reads that go straight to Postgres every time and would gain from a rollup or a cache cleared on write:

| Read | Runs on | Fix |
|---|---|---|
| `dashboard/service` `careRows`: every child in scope plus a remarks `groupBy` | Every `/dashboard`, `/dashboard/badges` (the sidebar, on every navigation) and `/dashboard/follow-up` | Rollup per child (last remark, has lessons), or Valkey per scope cleared on remark and assignment writes |
| `charts/service` `remarksByWeek`: raw remark rows, up to 104 weeks | Each remarks chart | A `remark_weeks` rollup, like `play_weeks` |
| `learning` `getLearner`: sum of stars and best per lesson over all attempts | Every child-mode home load and every finished game | A per-child total kept on write |
| `showcase` `published()`: every published lesson with full content | Every public landing and "try" visit, not under `publicLimit` | Valkey, cleared on publish, archive or delete; add `publicLimit` |
| `lessons` `currentOnly()` and published lesson by id | Every lesson list and open | Valkey, same clearing |
| `charts` configs, read and re-validated | Every chart request | Small in-process cache keyed on the latest `updated_at` |
| `/auth/me` stats: 2-3 counts | Every app load | Drop from `/me` or cache |

The `/verify` lookup by `diff->>'code'` needs an index, not a cache.

## 8. Findings that matter, ranked

### High
1. **Clients can write any key into `metadata`.** `children` create and update (`children/validation:49,63`, merged at `children/service:102,139`) and remark create (`remarks/validation:12`) accept `Joi.object().unknown(true)`. A parent can set `metadata.demo = true` on a real child, and `seeds/demo-remove.js` then deletes that child with all its attempts and remarks. A parent or mentor can also forge server-owned keys such as the `deleted` mark. Fix: accept only named client keys.
2. **Dashboards count raw rows per request**, against the rollup rule: `dashboard/service` `careRows` (on every navigation through the badges) and `charts/service` `remarksByWeek`.

### Medium: correctness and safety
3. **Stars are never capped** (`learning/service:393`, `learning/utils:14`). A hand-edited request can bank up to 500 stars per attempt, inflating friends, badges and the weekly rollup. Fix: `Math.min(starsFor(events), maxStars(content))` and reject an event `index` past the attempt's steps.
4. **Prisma `P2025` (row to update or delete not found) becomes a 500** (`common-service/db/utils`). Map it to 404.
5. **The client sets the request id** that goes into `audit_logs.request_id` (`src/app.js:21`). Generate it on the server.
6. **Log redaction is top-level only** (`logger/constants:1`). A nested `email`, `phone` or `authorization` reaches the logs.
7. **Backup purge can orphan Firebase accounts** (`backup/service:267,303`). The uid is cleared in the database before Firebase deletes it; one failure stops the loop with no retry.
8. **`users` creates the Firebase account before the database row**, so a failed insert leaves an orphan.
9. **Read-modify-write outside `serial()`**: `children` `deleteChild` (and its double read), `assignMentor` and `assignLessons` audit diffs, `scripts/lessons-sync.js` `give()` (also no audit row), and `startAttempt` with retakes off.
10. **The invited → active switch in `auth.js:32-38` writes with no audit row.**
11. **`rebuildRollup` reads plays outside its transaction**, so a play finished during a rebuild is lost; a missing lesson leaves the level undefined.
12. **`mediaUrl` signs any key** (`storage/service:20-23`) and `image_key` is any 300-character string. Harmless while the bucket holds only voice files; it becomes a data leak the day anything private shares the bucket. Details in the storage plan.

### Medium: speed
13. **`assignAssessment`**: up to 200 queries inside one serializable transaction (one lookup and one update per child).
14. **Assessments over-fetch**: `listAssessments` and `listForChild` load full `items`; `listResults` and `resultSummary` load every attempt with events per request.
15. **`/verify` has no index** for its JSON lookup on a public endpoint.
16. **Reports**: `limitExports` runs after all the reads, so a limited user still costs the full load; `cardsDocument` runs the whole `getLearner` for a name.
17. **`exports resultsWorkbook`** reads the assessment 3 times, presigns audio it never uses, and has no 5,000-row cap although the docs promise one.
18. **App dashboard waterfall**: three round trips before a chart draws, and parents fetch `/dashboard` only to gate a panel. The sidebar fetches badges twice on mount.
19. **App bundle**: the avatar library (171 KB) loads on every work page; the preview player loads with lesson and assessment detail even if Preview is never clicked.
20. **`child-detail.jsx:243`** loads 100 lessons for every role, parents included, as a title lookup.

### Medium: architecture and tests
21. **About 30 cross-feature imports.** Shared rules live inside features: `childScope` and `findScopedChild` (children), `SOFT_DELETED` and `deletedMark` (backup), `DELETION_REQUEST` (account), `weekKeys` (dashboard), lesson constants, and the assessment scoring utils used by learning. No cycles, but these belong in `common-service` (a `scope` and a `soft-delete` module).
22. **Missing scoping and role tests**: auth paths (no token, bad token, unknown, disabled, deleted, invited); assessment PATCH, publish and DELETE, unassign, summary; `/audit`; `DELETE /children/:id`; lessons admin writes; `POST /remarks/:id/seen`; single-user routes; learning assessment detail and exit for another parent. `change-requests` and `audit` have no `tests/` folder.
23. **Docs that disagree with the code**: `PATCH /lessons/:id/check` is undocumented; users POST returns `invite_link`, not `inviteLink`; missing errors (`lessonLocked`, `onlyCurrentChecks`, `voiceUnavailable`); audit filter docs; cache, firebase and voice docs; change-requests docs claim a test that does not exist.
24. **Audit log filter** leaves out `assessment`, `attempt` and `settings`, which the API writes; the list is ordered by `id` while the indexes are on `created_at`.
25. **Rule breaks in the app**: `settings.jsx:41-65` is a hand-drawn SVG cover; BrandMark is not recorded in `assets.md`.

### App bugs (low, but users will hit them)
- AssignPanel fetches each picked child again with no error handling; two quick picks send a duplicate id.
- The settings password-reset button has no error handling; the avatar picker shows errors in the success style.
- People keeps one role's search when switching between mentors and parents.
- Lessons, assessments and people ignore a new `?q` from global search when already on the page.
- A child that was archived can still finish an open attempt (`recordProgress` does not check `status`).
- A child whose parent was erased can never be restored from Backup.

## 9. Is the architecture kept?

| Rule | Kept? |
|---|---|
| One concern per file, kinds in sub-folders, `index.js` names | Yes, every module |
| Zero comments, Prettier | Yes |
| Prisma only, no raw SQL in app code | Yes |
| Ownership in the `where`, 404 vs 403 | Yes, every endpoint checked |
| Every list paginated with `pageQuery` and `pageOf`/`pageArray` | Yes, but `pageArray` sits on top of unbounded reads in assessment results and follow-up |
| Read-modify-write through `serial()` | Mostly; 5 places missed (item 9) |
| Dashboards read rollups | No, in 2 places (item 2) |
| Services throw named errors | Yes, except `voice` (plain `Error`) |
| Pure helpers in `utils/` with tests | Mostly; 12 helpers without tests (Appendix C) |
| Every endpoint has a scoping test | No, about 20 endpoints (item 22) |
| Module docs match the code | Mostly; 8 mismatches (item 23) |
| Shared code in `common-service`, not across features | No, about 30 cross-feature imports (item 21) |
| Child mode: own folders, no BoardUI, `/learning` only | Yes |
| No mock data | Yes |
| Download, never hand-draw | One break (item 25) |

The fixes are planned as PRs in the [platform roadmap](2026-12-09-platform-roadmap.md).

## 10. Second pass: the code as the only source of truth

The first pass compared code with rules and docs and missed behaviour bugs. The second pass ignored every `.md` file, read every line again in eight smaller slices, and followed each flow end to end: from the tap, through the request, route, middleware, validation and service, to every Prisma call and back to what the screen does with the answer. One reviewer reproduced the worst bug in a browser.

### What it found

| Slice | High | Medium | Low |
|---|---|---|---|
| Sign-in, sessions, people | 3 | 9 | 18 |
| Children, remarks, change requests, backup | 1 | 6 | 17 |
| Lessons, voice, scripts | 2 | 8 | 14 |
| Learning API, showcase, rollup | 1 | 5 | 16 |
| Assessments, reports, dashboards | 1 | 4 | 13 |
| App: child mode | 1 | 9 | 15 |
| App: work views | 3 | 9 | 14 |
| App: shell and public pages | 2 | 7 | 18 |

Several findings were found by two or three slices (the child lessons dialog, Publish dropping edits, the sign-out at load).

### The high ones, all fixed

| Finding | What happened | Fix |
|---|---|---|
| Flashcards and story pages never finished | The stale-round guard added on 2026-12-08 gave games a new `onDone` every render; story audio restarted thousands of times a second and Next never appeared on cards | The guard lives inside the memoised `done`; checked in the browser by playing a 15-card lesson through three sets |
| Saving a child's lessons dropped 16 of them | The dialog loaded 100 of 116 published lessons and the save replaces the list | The dialog starts from the child's own list and pages the rest; checked in the browser |
| A network error at load signed people out | Any failure of `/auth/me` called sign-out, so every deploy signed everyone out | Sign out on 401/403 only; otherwise a retry screen |
| An idle tab signed out a tab in use | Idle time was per tab, sign-out was for all | Activity shared through localStorage |
| An erased Google parent could sign up again and then be locked out | A cached token for a deleted Firebase user was still accepted for signup | Signup checks revocation |
| Hidden scores reached parents | "Child sees score" defaulted on and child mode is the parent's sign-in | The child sees a score only when parents may |
| Pick and flashcard lessons with rounds could never earn a badge | The server scored against the whole pool | Totals and stars use what one play shows |
| Publish dropped unsaved edits (lessons and assessments) | Publish used the saved copy without a warning | Publish is disabled while there are unsaved changes |
| Assessment drafts couldn't be saved after a source lesson was republished | Every save re-resolved every question from published lessons | Unchanged questions keep their stored copy |
| The demo could never be removed on prod | The removal deleted audit rows, which the app role may not do | Demo users in the audit log are erased in place |

### Medium fixes, by area
- **Scores and data:** check-in answers checked on the server, first answer counts, `first_try` stored; retakes-off enforced at completion; progress refused for paused children or unassigned check-ins; accuracy right when wrong tries aren't collected; due dates kept on re-assign; counts never above their totals ("5 of 4"); completed counts only assigned children.
- **Safety:** exit PIN limited per child; only lesson media can be signed; client `metadata` refused everywhere; re-enabling a user always fixes the Firebase account; token infrastructure failures are 503, not 401.
- **Child mode:** voice stops when its screen is left; Skip can't turn a right answer into a skip; Shark's timer cleared; the default reduced motion really stops floating animations; check-in questions keep hiding answer words; "Said it" always ends the round; sheets hold focus and never stack; a failed reload keeps the result screen; too-many-events is not retried and nothing is lost on completion.
- **Work views:** detail pages never show the previous record while loading; the change-requests page can't get stuck on an empty page; pickers show invited people; mentor suggestion links follow republishing; Versions hide deleted drafts; a restored mentor gets their children back; voice recording neither times out nor marks the lesson as admin-edited, and keeps its audio after save; dates of birth show the right day everywhere; search results follow `?q` on every list; editing an invited person keeps them invited; after sign-in the app returns to the page asked for.

### Still open
Product decisions:
- "Parent area" from the child picker needs no PIN.
- Child status (paused, archived) can't be set from any screen.
- The time zone list shows both `Asia/Calcutta` and `Asia/Kolkata`.
- `start.jsx` says "Continue to pay" with no payment step.

Planned in the roadmap:
- Rollups for the care list and the remarks chart (3.1, 3.2).
- Shared code into `common-service` and the app's shared hooks (5.x, 6.x).

Smaller items:
- `lessons:sync --assign` re-adds part 1 lessons a mentor removed, and can stop halfway through.
- The voice budget check can be passed by two recordings at once.
- Invite links can't be re-issued.
- A signed-out visitor on a mistyped URL goes to the login page.
- `/dashboard/follow-up` still allows admins.
- Play preview plays the saved draft, not unsaved edits.
- The assessment list doesn't keep its status filter in the URL.
- A device can still claim no wrong tries.

---

# Appendix A. API core, file by file

Slice: `server.js`, `src/app.js`, `src/routes/v1/index.js`, `src/middleware/*`, `config/index.js`, `common-service/*` (11 modules), `scripts/*.js`, `prisma/schema.prisma`, `package.json`. Every non-test file read in full. Branch `review-all`, nothing edited.

Global checks on the slice:
- Prettier: `prettier --check` on all slice files passes.
- Zero-comments rule: no `//` or `/* */` comments found in slice JS.
- Every `common-service/<name>/` has `tests/index.test.js` and `docs/index.md`.
- No raw SQL (`$queryRaw`, `$executeRaw`, `Bun.sql`) anywhere in the slice.

---

### 1. How a `/v1` request is handled (middleware order)

Registered in `src/app.js:20-48`, then `src/routes/v1/index.js:24-46`. Hono runs them in registration order:

| # | Where | Middleware | What it does |
|---|---|---|---|
| 1 | app.js:21 | `requestId()` | sets `c.get('requestId')`; **accepts a client-sent `X-Request-Id`** (Hono default) |
| 2 | app.js:22 | `context` (middleware/context.js) | `ip` from `X-Real-IP` when `TRUST_PROXY`, else socket; after `next()` logs method/path/status/ms/userId |
| 3 | app.js:23 | `secureHeaders` (HSTS off; nginx adds it) | all paths |
| 4 | app.js:24-33 | `cors` | `/v1/*`, exact origin list from `CORS_ORIGINS` |
| 5 | app.js:34-37 | `Cache-Control: no-store` | set after `next()`, so errors get it too (covered by `test/scoping.test.js:71`) |
| 6 | app.js:38 | `bodyLimit` 1 MB | `/v1/*` |
| 7 | app.js:39 | `rateLimit` | per IP, `RATE_LIMIT_PER_MINUTE` (300), bucket `all`, Valkey |
| 8 | v1/index.js:25-26 | `publicLimit` | only `/signup/*` and `/verify/*`, per IP 20/min, bucket `public` |
| 9 | v1/index.js:27-29 | public routes | `/showcase`, `/signup` (uses `requireNewGoogle` itself), `/verify` |
| 10 | v1/index.js:30 | `requireAuth` | every route registered after this line |
| 11 | feature route | `allow(...roles)` (rbac.js) | 403 on wrong role |
| 12 | feature route | `validate({ params, query, body })` | Joi, 400 with field details, result in `c.get('valid')` |
| 13 | controller → service | ownership in Prisma `where` | missing / not yours → 404 |
| - | app.js:48 | `onError` (error.js) | `HttpError` → its status; Hono `HTTPException`; Postgres codes via `fromPostgres`; else 500 |

`/health` (app.js:40) is outside `/v1`: no CORS, no rate limit, no auth; it hits Postgres and Valkey.

#### Authentication (who are you) - `src/middleware/auth.js:22-42`
1. `decodedToken` (auth.js:12-20): `Authorization: Bearer <token>` or 401 `signInRequired`. `verifyToken(token)` = `firebase-admin` `verifyIdToken(token, checkRevoked=false)`: checks signature, `aud`/`iss` = project, `exp`. Any failure → 401 `sessionExpired`.
2. Session (auth.js:24-25 → `common-service/session/service:10-25`): key `session:<uid>:<auth_time>` in Valkey. Refused (401) if marked `ended` (sign-out), older than `SESSION_MAX_HOURS` since `auth_time`, or idle key missing and older than `SESSION_IDLE_MINUTES`. Otherwise the key's TTL is refreshed. Valkey down → idle check skipped, max length still applies.
3. User row (auth.js:26-29): `users` by `firebase_uid` (unique index) and `deleted_at: null`, selecting `id, email, full_name, role, status`. None → 403 `accountUnknown`; `disabled` → 403 `accountInactive`; `invited` → updated to `active` on the spot (auth.js:32-38).
4. `c.set('user', …)` and `c.set('session', { uid, signedInAt })`. **The role comes only from Postgres, never from Firebase claims.**

`requireNewGoogle` (auth.js:44-56) is the signup-only variant: token must be Google-provider with verified email and no existing `users` row for that uid (else 403).

#### Authorisation (what may you do) - two layers
- Role guard: `allow('admin', …)` in each feature's `route/index.js` (rbac.js:3-8), checks `c.get('user').role`, 403 `forbidden()`.
- Ownership: in the service's Prisma `where` (e.g. `children.parent_id = user.id`, `mentor_id = user.id`, shared remarks for parents). A record outside scope is simply not found → 404. Not enforced by middleware; each feature must do it (audited by the feature auditors and `test/scoping.test.js`).

---

### 2. Valkey usage across the whole API

`valkey` = `new Bun.RedisClient(config.VALKEY_URL)` in `common-service/cache/service/index.js:3`. Every importer (`grep -rn valkey`, tests excluded):

| File:line | Use | Invalidation / TTL |
|---|---|---|
| `server.js:1,20` | `valkey.close()` on shutdown | - |
| `src/app.js:6,43` | `/health` `PING` | - |
| `src/middleware/rate-limit.js:1,11-12` | per-IP per-minute counter (`rate:<bucket>:<ip>:<minute>`), `INCR` + `EXPIRE 60` | TTL 60 s |
| `common-service/session/service/index.js:2,14,20,28` | sign-in session marks (`GET`, `SET … EX idle`, `SET ended EX maxHours`) | TTL |
| `common-service/reports/service/index.js:7,45-46` | per-user export counter (`exports:<userId>:<minute>`), 10/min | TTL 60 s |
| `src/routes/v1/charts/service/index.js:1,99,108` | **only real read cache**: dashboard chart results, key = `cacheKey(config,user,applied):<config.updated_at>`, `EX cache_seconds` (default 60), plus in-process `inFlight` de-dup | config change invalidates through `updated_at` in the key; data writes do **not** invalidate (stale up to `cache_seconds`, by design) |
| `src/routes/v1/backup/service/index.js:2,308-314` | distributed lock for the purge schedule (`SET PURGE_LOCK 1 NX PX …`) so only one container purges | PX TTL |

Reads that do NOT go through Valkey and are hot:
- `requireAuth` user row: one PK-indexed `users` lookup per authenticated request. Cheap; caching would need invalidation on role/status/delete in `users` and `backup`. Leave as is.
- `requireAuth` session: two Valkey round trips per request (`GET` then `SET`, session/service:14,20). Could be one pipelined call. [low]
- `charts/service:69-80` `configs()`: reads all active `dashboard_charts` and Joi-validates them on every chart request, before the chart cache is consulted. Small table but runs per chart per dashboard load; a short in-process or Valkey cache keyed on `max(updated_at)` would remove it. [low]
- Public `/v1/showcase` (`showcase/service:16,36,50`): unauthenticated lesson reads with full `content`, no Valkey cache and **not under `publicLimit`** (only the 300/min global bucket). Best candidate for a cache invalidated on lesson publish/archive. [med]
- `verify` (`verify/service:7-10`): `audit_logs.findFirst` by `action` + JSON `diff.code`/`diff.sha256`; see schema section (index, not cache).
- `common-service/voice/service:29-35` `creditsUsed()`: re-reads every `voice.generated` audit row of the month for each line generated. Admin/script only. [low]

Docs mismatch: `common-service/cache/docs/index.md:3` says Valkey is "used for rate limiting and sign-in sessions … and for queues later"; it omits the chart cache, export limiter, backup purge lock and health check, and "queues later" is speculative. [low]

---

### 3. Per-file findings

#### server.js (37 lines)
- [low] :6 imports `startPurgeSchedule` from `src/routes/v1/backup/service` (a feature's internals) into the process entry. Acceptable for a scheduler, but it means every API container imports the whole backup service at boot; the Valkey lock (backup/service:308) prevents double purges.
- [low] :17-18 `stopAccepting()` is followed immediately by `server.stop()`, so `/health` never has time to report 503 before the listener closes; the flag is effectively unused. Either wait a few seconds between them or drop the flag.
- [low] :27 `process.exit(0)` also on `uncaughtException` (:36): a crash exits with code 0, which hides it from Docker/monitoring. Exit 1 for that path.
- [ok] graceful shutdown deadline, DB disconnect, Valkey close.

#### src/app.js (48 lines)
- [med] :21 `requestId()` trusts a client `X-Request-Id` (Hono default; nginx does not set one, checked `deploy.speechomania/nginx`). That value is written to `audit_logs.request_id` via `requestCtx` and to logs, so a client can forge or collide request ids in the audit trail. Use `requestId({ generator: () => crypto.randomUUID(), headerName: '' })` or strip the header in nginx.
- [low] :42-43 `/health` awaits Postgres and Valkey with no timeout; a hung Valkey makes the health check hang rather than fail.
- [ok] CORS exact origins, `no-store` on all `/v1` responses incl. errors, body limit before rate limit is fine (Hono reads the body lazily).

#### src/routes/v1/index.js (46 lines)
- [med] :27 `/showcase` is public and not covered by `publicLimit` (only `/signup/*`, `/verify/*` are, :25-26). It returns lesson content; put it under `publicLimit` or cache it.
- [low] :30 `.use(requireAuth)` without a path also catches unknown public sub-paths, e.g. `GET /v1/showcase/nope` → 401 instead of 404. Harmless, but surprising.
- [low] :37-38 `remarksRoute` and `assessmentsRoute` are mounted at `/`, so their paths are not visible here; fine but makes route discovery harder.
- [ok] import order is alphabetical except `signup`/`showcase`/`learning` (:15-17), cosmetic.

#### src/middleware/auth.js (56 lines)
- [med] :32-38 the `invited → active` write happens in middleware, outside any transaction and **without an `audit()` row**, contrary to the "audit inside every write transaction" rule (`common-service/audit/docs`). Move to a small `users` service call that also audits `user.activated`.
- [low] :16 `verifyToken(token)` never checks revocation (`checkRevoked` default false, firebase/service:13). Disabling in Firebase does not end a token, but the DB `status === 'disabled'` check (:31) and sign-out marks cover it. Ok as designed; note it in docs.
- [low] :46-47 a non-Google or unverified-email token on signup returns `accountUnknown` ("This account is not on Speechomania…"), which is the wrong message for that case.
- [med] Tests: no test covers missing/garbled token (401), unknown user (403), disabled user (403), soft-deleted user, or the invited→active switch. `src/middleware/tests/index.test.js` only tests the rate limiter; `test/scoping.test.js` and `auth/tests` only use active users from `test/helpers.js:22-30`.
- [ok] role is read from Postgres, minimal `select`.

#### src/middleware/context.js (29 lines)
- [ok] logs path (no query string, no body). `X-Real-IP` only trusted with `TRUST_PROXY`, and nginx sets it to `$remote_addr` (api.conf.tmpl:18).

#### src/middleware/error.js (20 lines)
- [med] Prisma `P2025` (record to update/delete not found) is not mapped: `pgCode` (db/utils:1-3) only knows driver codes and `P2034`. Any `update`/`delete` on a missing row that a service forgot to pre-check becomes a 500 and an error log. Add `P2025 → 404` (34 `.update({` calls in `src/`).
- [ok] Prisma errors are logged without query parameters (:15-17), so no personal data leaks to logs.

#### src/middleware/rate-limit.js (22 lines)
- [low] :11-12 `INCR` then `EXPIRE` is two round trips and not atomic: if the process dies in between, the key never expires (it is never reused because the minute is in the key, so it only leaks memory). `SET key 0 EX 60 NX` + `INCR`, or a pipeline, fixes it. Same code in `reports/service:41-51`.
- [low] :8 when `ip` is null every such request shares `rate:all:unknown:<minute>`; and families behind one NAT/school share 300/min. Acceptable now.
- [low] fails open when Valkey is down (logged). Deliberate.
- Duplicate: see `limit` / `limitExports` below.

#### src/middleware/rbac.js (8 lines)
- [ok]

#### src/middleware/validate.js (38 lines)
- [ok] params → query → body, `abortEarly: false`, unknown keys rejected by Joi default.
- Duplicate: the Joi-error → `invalidFields` mapping (:27-31) is re-implemented in `src/routes/v1/charts/service/index.js:128-133`.

#### config/index.js (56 lines)
- [low] `DATABASE_OWNER_URL` (used by `prisma.config.mjs` for migrations) is not in the schema, so `bun run check-env` passes while the migrate step would fail.
- [low] :15 `CORS_ORIGINS` is only `Joi.string()`; entries are not checked to be origins.
- [low] `loadConfig` is exported but only used in this file (no test imports it); fine to keep for testability, otherwise un-export.
- [ok] prod/local Firebase guard (:39-49), frozen config.

#### common-service/audit (service 14 lines)
- [ok]

#### common-service/cache (service 3 lines)
- [low] docs mismatch (see section 2).

#### common-service/db (service 20, utils 5, constants 12, exception 8)
- [low] service:2 imports the generated client by deep path `../../../node_modules/.prisma-client/client.ts` (a `.ts` file in a JS-only repo). Works in Bun; a package `imports` alias (`#prisma`) would hide the path.
- [med] utils:1-3 / constants:2-9: no mapping for `P2025` (see error.js).
- [ok] `serial()` retry with jittered backoff, `SERIAL_RETRIES = 3`.

#### common-service/firebase (service 36, constants 3)
- [low] docs/index.md:7-8 omit `deleteAuthUser` and `USER_NOT_FOUND`.
- [ok] idempotent create/delete.

#### common-service/http (exception 35, utils 27, validation 7, constants 1)
- [low] utils:10 `pageMeta` exported but only used inside this file (and its test).
- [ok] `pageOf` counts with the same `where`; `containsText` escapes `%`, `_`, `\`.
- Duplicate date helper: `isoDate` (utils:27, UTC) vs `isoDay` (reports/utils:14-17, server-local time) vs `localDay` (rollup/utils:8-20, a given zone). Three "date → YYYY-MM-DD" helpers.

#### common-service/logger (service 5, utils 9, constants 1)
- [med] constants:1 `REDACT_PATHS = ['authorization', 'email', 'phone', 'body']` are exact top-level paths in pino; nested fields (`user.email`, `err.email`, `req.headers.authorization`, `diff.email`) are not redacted. The test (logger/tests:5-27) only checks top-level keys. Add wildcard paths (`*.email`, `*.phone`, `*.authorization`, `*.*.email`) and test one nested case.

#### common-service/reports (service 217, utils 84, constants 42, exception 10)
- [low] service:41-51 `limitExports` duplicates the counter in `rate-limit.js:6-19` (same INCR/EXPIRE/fail-open block, ~10 lines). Extract one `countThisMinute(key)` into `common-service/cache` (or reuse `limit`).
- [low] utils:14-17 `isoDay` uses the container's local time (UTC in Docker), while `longDate` (:63-69) uses `Asia/Kolkata`; between 00:00 and 05:30 IST the export file name carries yesterday's date. Use `localDay(date, DEFAULT_TIMEZONE)` from rollup/utils.
- [low] service:198-205 `issuePdf` hard-codes `entityType: 'child'`; true for both callers today (`reports/service:61-67` passes the child id), but the function is generic.
- [low] utils:53-61 `everyRow` fetches up to 50 pages of 100 sequentially for 5,000 rows (bounded, acceptable); `pdfFile` (service:160) and `isoDay` exported but only used inside the module.
- [ok] pdfmake sandboxed (no URL access, fonts only), templates use `json()` escaping, render slots bounded.

#### common-service/rollup (service 58, utils 44, constants 7)
- [med] service:47-58 `rebuildRollup` reads all plays outside the transaction, then deletes and recreates `play_weeks` inside it. A play completed between the read and the commit is lost (its `recordPlay` upsert is wiped by `deleteMany`). Docs say "run at a quiet time"; the deploy's migrate step runs it `--if-empty` only, so real exposure is the manual full rebuild. Do the read inside the same transaction (Repeatable Read) or lock.
- [low] service:16-45 loads every completed attempt and every lesson version (with full `content`) into memory; script-only, fine at current scale.
- [low] service:41 `levels.get(play.lesson_id)` can be `undefined` if a lesson row is gone, then `level` is undefined and `createMany` fails on NOT NULL; use `?? NO_LEVEL`.
- [ok] `recordPlay` called inside the attempt-completion transaction.

#### common-service/session (service 34, utils 9, constants 3)
- [low] service:14-21 two Valkey round trips per authenticated request.
- [low] service:27-29 `endSession` throws when Valkey is down, so sign-out returns 500 while `touchSession` fails open.
- [low] a Valkey restart without persistence ends every session older than `SESSION_IDLE_MINUTES` (mark missing). Acceptable; worth one line in session docs.

#### common-service/storage (service 31, utils 34, constants 3, exception 5)
- [ok] hand-written SigV4 `CreateBucket` (utils:7-34) only because Bun's S3 client cannot create buckets; local only, tested. `mediaReady` exported but used only inside the module and its test.

#### common-service/voice (service 91, utils 49, constants 29, exception 10)
- [low] constants:19 `settingsFor` is a function in `constants/`; belongs in `utils/`.
- [low] service:23 and :48 both do `audioKey(text, style).replace(/\.mp3$/, '')`; call `audioBase(...)` once instead.
- [low] service:37-42 `checkBudget` is not atomic (two concurrent recordings can both pass) and re-reads the month's audit rows per line.
- [low] exceptions are plain `Error`, so an ElevenLabs failure during an admin request is a generic 500.
- [low] docs/index.md:7 list `audioKey(text)`, `storedSpeech(text)`, `speechFor(text)` without the `style` argument and omit `signAudio`.
- [low] `VOICE_SETTINGS`, `checkBudget` exported but used only inside the module (and tests).

#### scripts/audio-export.js (55) / audio-import.js (36) / check-env.js (7) / migration-new.js (48) / rollup-rebuild.js (14) / voice-budget.js (24)
- [ok] all fine for one-off CLI use.

#### scripts/lesson-audio.js (36 lines)
- [low] :5 imports `createDraftFrom`, `voiceLesson` from `src/routes/v1/lessons/service` (feature internals). Acceptable for a CLI.
- [low] :27 fakes `{ id: published_by ?? created_by, role: 'admin' }`; that user may now be a mentor or deleted. Use the first active admin as `lessons-sync.js:18-22` does.
- Duplicate: :18-21 "draft else published row for slug" = `lessons-sync.js:95-99`.

#### scripts/lessons-sync.js (167 lines)
- [med] :70-87 `give()` reads every child with lessons, then updates `assigned_lessons` one by one with no `serial()` and no `audit()` row. A parent/admin editing a child's lessons at the same moment loses their change or the sync's; assignments made by the sync leave no audit trail.
- [low] :41-51 `carryAudio` matches lines by text only, ignoring `content.voice`; after a voice-style change it carries the old style's audio (only `--voice` re-checks the key).
- [low] imports lessons service and validation (feature internals) - acceptable for a CLI.

#### prisma/schema.prisma (217 lines)
- [med] `audit_logs` has no index for the public `/v1/verify` lookup (`verify/service:7-10`: `action = 'report.issued'` and `diff->>'code'` / `diff->>'sha256'`). `audit_logs_action_idx` narrows to issued rows, then each is JSON-filtered; cost grows with every issued PDF. Add (in a migration, Prisma can't express it) `CREATE INDEX audit_logs_issued_code_idx ON audit_logs ((diff->>'code')) WHERE action = 'report.issued'` and the same for `sha256`.
- [low] `lessons` has no index on `status` (lists filter `status: 'published'`); table is small, fine for now.
- [low] `children.assigned_lessons` has no GIN index while `assigned_assessments` does (:62); only `equals: []` is used today (`dashboard/service:25`), so not needed yet.
- [ok] indexes match: `users.firebase_uid` unique (auth), `attempts_child_idx`, `remarks_*`, `change_requests_*`, `audit_logs_action_idx` (voice credits), `play_weeks_level_week_idx` (charts), partial unique drafts/published per slug. Schema and migrations agree (index list cross-checked against `migration.sql` files).

#### package.json (45 lines)
- [ok] every dependency is used: `@prisma/client` is needed by the generated client's runtime (`node_modules/.prisma-client/*.ts` import `@prisma/client/runtime/client`); `prisma` is needed in prod for `generate`/`migrate deploy` (Dockerfile:5); `ejs`, `pdfmake`, `write-excel-file` by reports; `joi`, `pino`, `hono`, `firebase-admin`, `@prisma/adapter-pg` used. No duplicates.
- [low] `ejs`, `pdfmake`, `write-excel-file` use `^` ranges while every other dependency is pinned exactly.

---

### 4. Summary table

| File | Lines | high | med | low | ok |
|---|---|---|---|---|---|
| server.js | 37 | 0 | 0 | 3 | 1 |
| src/app.js | 48 | 0 | 1 | 1 | 1 |
| src/routes/v1/index.js | 46 | 0 | 1 | 3 | 0 |
| src/middleware/auth.js | 56 | 0 | 2 | 2 | 1 |
| src/middleware/context.js | 29 | 0 | 0 | 0 | 1 |
| src/middleware/error.js | 20 | 0 | 1 | 0 | 1 |
| src/middleware/rate-limit.js | 22 | 0 | 0 | 3 | 0 |
| src/middleware/rbac.js | 8 | 0 | 0 | 0 | 1 |
| src/middleware/validate.js | 38 | 0 | 0 | 0 | 1 |
| config/index.js | 56 | 0 | 0 | 3 | 1 |
| common-service/audit | 14 | 0 | 0 | 0 | 1 |
| common-service/cache | 3 | 0 | 0 | 1 | 0 |
| common-service/db | 45 | 0 | 1 | 1 | 1 |
| common-service/firebase | 39 | 0 | 0 | 1 | 1 |
| common-service/http | 70 | 0 | 0 | 1 | 1 |
| common-service/logger | 15 | 0 | 1 | 0 | 0 |
| common-service/reports | 353 | 0 | 0 | 4 | 1 |
| common-service/rollup | 109 | 0 | 1 | 2 | 1 |
| common-service/session | 46 | 0 | 0 | 3 | 0 |
| common-service/storage | 73 | 0 | 0 | 0 | 1 |
| common-service/voice | 179 | 0 | 0 | 6 | 0 |
| scripts/lesson-audio.js | 36 | 0 | 0 | 2 | 0 |
| scripts/lessons-sync.js | 167 | 0 | 1 | 2 | 0 |
| other scripts (6 files) | 184 | 0 | 0 | 0 | 6 |
| prisma/schema.prisma | 217 | 0 | 1 | 2 | 1 |
| package.json | 45 | 0 | 0 | 1 | 1 |
| **Total** | ~1,955 | **0** | **11** | **41** | |

No high-severity issue in the core slice.

### 5. Duplicate functions

| What | Locations | Lines |
|---|---|---|
| per-minute Valkey counter (INCR, EXPIRE 60, fail open, throw) | `src/middleware/rate-limit.js:6-19` (`limit`), `common-service/reports/service/index.js:41-51` (`limitExports`) | 14 + 11 |
| Joi error → `invalidFields(details)` | `src/middleware/validate.js:26-31`, `src/routes/v1/charts/service/index.js:128-133` | 6 + 6 |
| date → `YYYY-MM-DD` | `common-service/http/utils:27` `isoDate` (UTC), `common-service/reports/utils:14-17` `isoDay` (server local), `common-service/rollup/utils:8-20` `localDay` (zone); plus inline `toISOString().slice(0, 10)` at `charts/service:45`, `dashboard/utils:50`, `rollup/utils:24` | 1 + 4 + 13 |
| sha256 hex | `common-service/storage/utils:5` `sha256`, `common-service/reports/utils:76` `sha256Hex` | 1 + 1 |
| audio base from key (`audioKey(...).replace(/\.mp3$/, '')`) | `common-service/voice/service:23`, `:48` | 1 + 1 |
| "draft else published lesson for slug" | `scripts/lesson-audio.js:18-21`, `scripts/lessons-sync.js:95-99` | 4 + 5 |
| "first admin as owner" vs fake admin | `scripts/lessons-sync.js:18-22`, `scripts/lesson-audio.js:27` (diverged) | 5 + 1 |

### 6. Dead or needlessly exported code

Grepped across `api.speechomania` and `app.speechomania/src` (non-test files). Nothing in the slice is fully dead; these are exported but used only inside their own file/module (some by their test):
- `common-service/http/utils:10` `pageMeta`
- `common-service/reports/service:160` `pdfFile`
- `common-service/reports/utils:14` `isoDay`
- `common-service/rollup/utils:8` `localDay`
- `common-service/storage/service:15` `mediaReady`
- `common-service/voice/constants:1` `VOICE_SETTINGS`
- `common-service/voice/service:37` `checkBudget`
- `config/index.js:36` `loadConfig`

### 7. Top 10 fixes, ranked

1. **Map Prisma `P2025` to 404** in `common-service/db` (`pgCode`/`PG_ERRORS`) so a missing row on update/delete is never a 500. [med]
2. **Stop trusting client `X-Request-Id`** (`src/app.js:21`): generate ids server-side; they go into `audit_logs.request_id`. [med]
3. **Redact nested personal fields in logs** (`common-service/logger/constants:1`): add `*.email`, `*.phone`, `*.authorization` and a nested test. [med]
4. **Audit the invited → active switch** and move it out of `auth.js:32-38` into a users service call. [med]
5. **Add auth-path tests**: no token, bad token, unknown user, disabled user, deleted user, invited user activated. [med]
6. **Index the verify lookup**: expression indexes on `audit_logs (diff->>'code')` and `(diff->>'sha256')` `WHERE action = 'report.issued'`. [med]
7. **Put `/v1/showcase` under `publicLimit` and cache it in Valkey** (invalidate on lesson publish/archive); it is the only public, uncached, content-heavy read. [med]
8. **`lessons-sync.js` `give()`**: wrap each child's assignment in `serial()` with an `audit()` row. [med]
9. **`rebuildRollup`**: read plays inside the rebuild transaction so plays completed during a rebuild are not lost; default missing level to `NO_LEVEL`. [med]
10. **One Valkey counter helper** (`countThisMinute`) used by `rate-limit.js` and `limitExports`, atomic (`SET NX EX` + `INCR`); and one `fieldErrors()` helper used by `validate.js` and `charts/service`. [low]

---

# Appendix B. API routes part A, file by file

Scope: `api.speechomania/src/routes/v1/{account,assessments,audit,auth,backup,change-requests,charts,children,dashboard}`. Every non-test file read in full; tests skimmed for scoping coverage. Branch `review-all`, read only.

Tooling checks run on the slice: `prettier --check` clean, `eslint` clean (no comments found, no lint errors). No raw SQL (`$queryRaw`, `$executeRaw`, `Bun.sql`) anywhere in the slice.

Paths below are relative to `api.speechomania/src/routes/v1/` unless they start with `api.speechomania/`.

---

### Endpoint tables

#### account (mounted `/v1/account`)
| Method | Path | Roles | Validation | Paginated | Scope rule | Scoping test | Docs match |
|---|---|---|---|---|---|---|---|
| GET | `/account/deletion` | parent | none | n/a (single) | `where: { id: user.id }` | yes | yes |
| POST | `/account/deletion` | parent | `deletionBody` | n/a | own row only | yes | yes |
| DELETE | `/account/deletion` | parent | none | n/a | own row only | yes | yes |

#### assessments (mounted at `/v1/`)
| Method | Path | Roles | Validation | Paginated | Scope rule | Scoping test | Docs match |
|---|---|---|---|---|---|---|---|
| GET | `/children/:childId/assessments` | all (no `allow`) | `childParams`, `pageOnly` | `pageArray` | `findScopedChild` (childScope); assessments `status in [published, archived]` | yes (other parent 404) | yes |
| GET | `/assessment-attempts/:attemptId` | all (no `allow`) | `attemptParams` | n/a | `child: { deleted_at: null, ...childScope }`, non-admin hides drafts | yes (other mentor 404) | yes |
| GET | `/assessments` | admin, mentor | `listQuery` | `pageOf` | `visible(user)`; counts scoped by childScope | yes (parent 403, mentor counts) | yes |
| POST | `/assessments` | admin | `createBody` | n/a | admin only | yes (mentor 403) | yes |
| GET | `/assessments/:id` | admin, mentor | `idParams` | n/a | `visible(user)` (mentor: published/archived) | yes (mentor draft 404) | yes |
| PATCH | `/assessments/:id` | admin | `idParams`, `updateBody` | n/a | admin only, not soft deleted | no (no mentor 403 test) | yes |
| POST | `/assessments/:id/publish` | admin | `idParams` | n/a | admin only | no | yes |
| DELETE | `/assessments/:id` | admin | `idParams` | n/a | admin only | no | yes |
| POST | `/assessments/:id/assignments` | admin, mentor | `idParams`, `assignBody` | n/a | `findAssessment` visible + `findScopedChild` per child | yes (other child 404) | yes |
| DELETE | `/assessments/:id/assignments/:childId` | admin, mentor | `assignmentParams` | n/a | `findAssessment` + `findScopedChild` | no | yes |
| GET | `/assessments/:id/results` | admin, mentor | `idParams`, `resultsQuery` | `pageArray` (over an unbounded findMany) | `assignedChildren` uses childScope | yes | yes |
| GET | `/assessments/:id/summary` | admin, mentor | `idParams` | n/a | childScope via `childResults` | partial (own mentor only, no other-mentor check) | yes |

#### audit (mounted `/v1/audit`)
| Method | Path | Roles | Validation | Paginated | Scope rule | Scoping test | Docs match |
|---|---|---|---|---|---|---|---|
| GET | `/audit` | admin | `listQuery` | `pageOf` | admin only (no row scope needed) | pagination only (`test/scoping.test.js:25`); no non-admin 403 test | yes, but both omit `assessment`, `attempt`, `settings` entity types (see findings) |

#### auth (mounted `/v1/auth`)
| Method | Path | Roles | Validation | Paginated | Scope rule | Scoping test | Docs match |
|---|---|---|---|---|---|---|---|
| GET | `/auth/me` | all | none | n/a | own row | yes | yes |
| GET | `/auth/session` | all | none | n/a | own session | no | yes |
| POST | `/auth/logout` | all | none | n/a | own session | no | yes |
| PATCH | `/auth/me` | admin, mentor | `profileBody` | n/a | own row | yes (parent refused) | yes |

#### backup (mounted `/v1/backup`)
| Method | Path | Roles | Validation | Paginated | Scope rule | Scoping test | Docs match |
|---|---|---|---|---|---|---|---|
| GET | `/backup` | admin | none | n/a (counts) | admin only | yes | yes |
| GET | `/backup/settings` | admin | none | n/a | admin only | yes | yes |
| PUT | `/backup/settings` | admin | `settingsBody` | n/a | admin only | yes | yes |
| GET | `/backup/:type` | admin | `typeParams`, `listQuery` | `pageOf` | admin only | yes | partial: "newest first" is by `created_at` for lessons/assessments, not deletion time |
| POST | `/backup/:type/:id/restore` | admin | `itemParams` | n/a | admin only, row must be soft deleted | yes | yes |

#### change-requests (mounted `/v1/change-requests`)
| Method | Path | Roles | Validation | Paginated | Scope rule | Scoping test | Docs match |
|---|---|---|---|---|---|---|---|
| GET | `/change-requests` | admin, mentor | `listQuery` | `pageOf` | mentor: `requested_by: user.id` | yes, but lives in `lessons/tests/index.test.js:323` | partial: docs say "Covered by `test/scoping.test.js`" (that only checks paging) |
| POST | `/change-requests` | mentor | `createBody` | n/a | lesson via `findLesson(tx, { role: 'mentor' }, …)` | yes (`lessons/tests:279` parent 403) | yes |
| GET | `/change-requests/:id` | admin, mentor | `idParams` | n/a | mentor: own only, 404 | yes (`lessons/tests:322`) | yes |
| POST | `/change-requests/:id/review` | admin | `idParams`, `reviewBody` | n/a | admin only | yes (`lessons/tests:288` mentor refused) | yes |

No `tests/` folder in this feature.

#### charts (mounted `/v1/dashboard/charts`)
| Method | Path | Roles | Validation | Paginated | Scope rule | Scoping test | Docs match |
|---|---|---|---|---|---|---|---|
| GET | `/dashboard/charts` | admin, mentor (+ config `roles`) | none | no (bounded by config rows) | config role filter | yes (parent 403) | yes |
| GET | `/dashboard/charts/:key` | admin, mentor (+ config `roles`) | `chartParams` + `chartQuery(config)` inside the service | n/a | mentor: `mentor_id` / `author_id` = self; admin may filter `mentor` | yes (split by mentor) | yes |

#### children (mounted `/v1/children`)
| Method | Path | Roles | Validation | Paginated | Scope rule | Scoping test | Docs match |
|---|---|---|---|---|---|---|---|
| GET | `/children` | all | `listQuery` | `pageOf` | `childScope(user)` | yes | yes |
| POST | `/children` | admin, parent | `createBody` | n/a | parent: `parent_id` forced to self, other id 403 | yes | partial: `avatar_key`, `metadata` inputs undocumented |
| GET | `/children/:id` | all | `idParams` | n/a | `findScopedChild` | yes | yes |
| PATCH | `/children/:id` | admin, parent | `idParams`, `updateBody` | n/a | `findScopedChild`; status admin only, pin parent only (403) | yes | partial: `avatar_key`, `metadata` undocumented |
| PUT | `/children/:id/mentor` | admin | `idParams`, `mentorBody` | n/a | admin | yes | yes |
| PUT | `/children/:id/lessons` | admin, mentor | `idParams`, `lessonsBody` | n/a | `findScopedChild` | yes (other mentor) | yes |
| DELETE | `/children/:id` | admin | `idParams` | n/a | admin | partial (covered in `backup/tests`, no non-admin 403 test) | yes |

#### dashboard (mounted `/v1/dashboard`)
| Method | Path | Roles | Validation | Paginated | Scope rule | Scoping test | Docs match |
|---|---|---|---|---|---|---|---|
| GET | `/dashboard` | all | none | n/a | mentor: `mentor_id`/`requested_by`; parent: `parent_id` | yes | yes |
| GET | `/dashboard/badges` | all | none | n/a | same | yes | yes |
| GET | `/dashboard/follow-up` | admin, mentor | `followUpQuery` | `pageArray` (over unbounded findMany) | mentor `mentor_id` | yes | yes |

---

### Per-file findings

#### account/route/index.js (11)
- [ok] `allow('parent')` on the whole router, body validated on POST.

#### account/controller/index.js (10)
- [ok]

#### account/service/index.js (54)
- [ok] Read-modify-write of `users.metadata` inside `serial()` (lines 13, 38); audit inside the transaction without personal data.
- [low] 5-6 `metadataOf` does `findUnique(...).metadata` with no null guard. The user row always exists (auth middleware loaded it), so safe in practice.

#### account/validation/index.js (5)
- [ok]

#### account/constants/index.js (3)
- [low] 3 `DELETION_STATUSES` is only consumed by `users/validation/index.js` (cross-feature constant, see cross-feature list).

#### account/utils/index.js (10)
- [low] No direct unit tests for `deletionOf`, `isPending`, `withDeletion` (covered only through routes). Rule: pure helpers in `utils/` with unit tests.
- [low] Imported by `users/service/index.js` and `dashboard/service` (constant) from outside the feature.

#### account/docs/index.md (13)
- [ok] Matches the code.

---

#### assessments/route/index.js (57)
- [ok] Every staff route has `allow`; the two child-scoped routes (lines 22-27) are open to all roles by design and scope in the query.
- [low] Mounted at `/` in `v1/index.js:38`, sharing the `/children/*` namespace with `childrenRoute`. Works today because paths do not collide; fragile ordering.

#### assessments/controller/index.js (43)
- [ok]

#### assessments/service/index.js (489)
- [med] 1-2, 7-8 Cross-feature imports: `backup/constants` (`SOFT_DELETED`), `backup/utils` (`deletedMark`), `children/service` (`findScopedChild`), `children/utils` (`childScope`). These are shared domain primitives and belong in `common-service` (for example `common-service/scope`).
- [med] 291-312 `assignAssessment`: N+1. Up to 100 children (`assignBody.max(100)`) each get `findScopedChild` (a findFirst with joins) plus an `update` inside one serializable transaction: 200 round trips while holding SERIALIZABLE, prone to retry clashes. Fetch all children in one `findMany({ where: { id: { in }, ...childScope } })`, 404 if count differs, then update.
- [med] 123-134 `listAssessments` uses `include: people`, fetching full `items` and `settings` JSON for every row in the page, only to strip them at 157. `items` can hold 50 lesson step snapshots per assessment. Use `select` and compute `question_count`/`max_score` from a stored count or keep `items` but drop `include`.
- [med] 349-373, 382-384 `listResults` loads every assigned child in scope (`assignedChildren`, findMany with no `take`) and every attempt for them, then pages in memory with `pageArray`. Allowed by the paging contract, but unbounded; grows with caseload x retakes.
- [med] 386-408 `resultSummary` pulls all attempts including `events` JSON for every assigned child on each request; no rollup, no cache. For an admin this is every child assigned the assessment.
- [med] 410-418 `listForChild` `findMany` returns full assessment rows (items JSON) just to read title/status/settings/items length.
- [low] 450-460 `getAttemptResult`: `include: { assessment: true }` over-fetches the whole assessment (fine, admin/mentor/parent all need items); non-admin check only blocks `status === 'draft'`, not `soft_deleted`. Low because children cannot play drafts.
- [low] 199-203 `findDraft` returns any non-soft-deleted row (published and archived too); name is misleading. Callers then branch on status.
- [low] 98-99 local `groupBy` helper (2 lines) is a pure helper living in the service; belongs in `utils/` (or common-service) with a test. `Object.groupBy`/`Map.groupBy` (Bun supports `Map.groupBy`) would replace it.
- [low] 390-391 inline `average` helper (2 lines) in the service, untested.
- [low] 293-295 and 332-334: identical `(child.assigned_assessments ?? []).filter((entry) => entry.assessment_id !== id)` block (3 lines x2).
- [low] 169-170 `getAssessment` mutates the returned items via `signAudio` (sync, fine).
- [ok] Writes are audited inside the transaction; RMW on JSON (`assigned_assessments`, `metadata`) is in `serial()`.
- [ok] `assigned_assessments` containment filter (`array_contains`) is backed by the GIN `jsonb_path_ops` index `children_assessments_idx`.
- [ok] Cache: none. Hot reads that could use Valkey: `resultSummary`, `listAssessments` counts.

#### assessments/validation/index.js (92)
- [ok] Settings defaults, cross-field rule for `retry_points`, `child_ids` max 100 unique.

#### assessments/constants/index.js (36)
- [ok]

#### assessments/exception/index.js (20)
- [ok] Named factories, used.

#### assessments/utils/index.js (156)
- [low] 19 `playerOf` exported but only used inside this file (dead export). The same `content?.player ?? 'story'` logic is repeated in `learning/service/index.js:92` (`gamePlayer`), `lessons/utils/index.js:7`, `lessons/service/index.js:110`, and in the app (`views/shared/lesson-content.jsx:22`, `assessment-builder.jsx:50`, `lesson-detail.jsx:98,364,557`).
- [low] 21 `contextFor` exported but only used in this file (dead export).
- [low] 10 `withDefaults(settings = {})`: default only covers `undefined`; a `null` `settings` would throw at `settings[group]`. Column is `NOT NULL DEFAULT '{}'`, so low.
- [ok] Scoring rules are in `utils/` with unit tests (`tests/index.test.js:30-130`), as the rules require.

#### assessments/docs/index.md (32)
- [ok] Matches the code.

---

#### audit/route/index.js (12)
- [ok]

#### audit/controller/index.js (3)
- [ok]

#### audit/service/index.js (102)
- [med] 11-54 vs `validation/index.js:5`: `LABELS` knows `assessment` and `attempt`, and writers log `entity_type` `assessment` (assessments service), `settings` (backup), `attempt`, but the filter only accepts `user, child, lesson, remark, change_request`. Admins cannot filter the log by assessment or settings.
- [low] 4 hand-written `UUID` regex; Joi `uuid()` or a shared helper already exists.
- [low] 87 `orderBy: { id: 'desc' }` while all indexes are on `created_at desc` (`audit_logs_entity_idx`, `_actor_idx`, `_action_idx`). Filtered queries (`entity_type + entity_id`, `actor_id`, `action`) cannot use the index for ordering; on a large log that is a sort per page. Order by `created_at desc, id desc` or index on `id`.
- [low] 74 `where: { entity_type, entity_id, actor_id, action }` passes `undefined` keys; Prisma ignores them, fine.
- [ok] Label lookups are batched per type (no N+1), bounded by page size.

#### audit/validation/index.js (10)
- [med] 5 entity type list incomplete (see above).

#### audit/docs/index.md (9)
- [low] Matches code but inherits the incomplete entity list; says covered by the pagination test only, which is true: no test that a mentor/parent gets 403.

No `tests/` folder.

---

#### auth/route/index.js (11)
- [ok]

#### auth/controller/index.js (20)
- [ok]

#### auth/service/index.js (69)
- [med] 4-21 `stats()` runs 2-3 raw `count` queries (children, remarks, change_requests) on every `GET /auth/me`. `/auth/me` is hit on every app load. Rule: "Dashboards never count raw rows per request". Indexed counts, so cheap today, but uncached; candidate for Valkey or dropping from `/me`.
- [low] 24-37 `profile` re-reads the user row that `requireAuth` already loaded into `c.get('user')`; only `metadata`/`created_at` may be missing.
- [ok] 44-67 metadata RMW in `serial()`; audited.

#### auth/validation/index.js (10)
- [ok]

#### auth/docs/index.md (16)
- [ok] Matches. `/auth/session` and `/auth/logout` have no tests (no scope concern).

---

#### backup/route/index.js (13)
- [ok] Admin only on the whole router.

#### backup/controller/index.js (19)
- [ok]

#### backup/service/index.js (326)
- [med] 300-303 `purgeExpired`: the DB purge sets `firebase_uid: null` (line 267) and commits before `deleteAuthUser` runs. If `deleteAuthUser` throws for one uid, the loop aborts, the remaining uids are never deleted, and the DB no longer holds them, so the next run cannot retry: orphaned Firebase accounts that can still sign in to Firebase (the API refuses them, but the identity lingers). Catch per uid and log, or record pending uids.
- [med] 241-253 `expired()` for lessons/assessments: unbounded `findMany` of every soft-deleted row with full `metadata`, filtered in JS. Use a JSON path filter on `metadata.deleted.at` or store a `deleted_at` column.
- [med] 262-276 `PURGE.people`: N+1, one `update` per user inside one serializable transaction.
- [med] 257-261 purge of children deletes `attempts` and `remarks` but leaves rollup rows in `play_weeks` only if FK cascades: it does (`ON DELETE CASCADE`), ok; but rollup totals already summed into charts cache stay until TTL. [low]
- [low] 86-93 `retentionDays()` reads `audit_logs` on every `/backup`, `/backup/:type`, and each purge run; indexed (`audit_logs_entity_idx`) but a cache candidate. Storing a setting as "latest audit row" is unusual; a config row would be clearer.
- [low] 70-82 lessons/assessments list order is `created_at desc`, but `deleted_at` shown to the user is `metadata.deleted.at`; "newest first" in the docs is by creation, not deletion.
- [low] 167-169 `RESTORE.children`: if the parent was erased (email `@erased.invalid`), the parent is hidden from the People list (line 48) but still has `deleted_at`, so the child can never be restored (409 forever with "restore the parent first").
- [low] 207-214 lesson restore does not set `updated_at` (assessment restore does at 218).
- [low] 10 imports `wordsOf` from `common-service/reports/utils` for a role label; fine, but a reports helper used for UI labelling.
- [ok] Restore in `serial()`, Firebase call made after commit (lines 224-237). Purge lock via Valkey `SET NX PX` (308-315).

#### backup/validation/index.js (24)
- [ok]

#### backup/constants/index.js (17)
- [low] `SOFT_DELETED` is imported by `assessments/service` and `lessons/service`: a cross-feature constant that should live in common-service.

#### backup/exception/index.js (12)
- [ok]

#### backup/utils/index.js (20)
- [low] `deletedMark` is imported by 5 other features (`assessments`, `children`, `lessons`, `remarks`, `users`): belongs in common-service.
- [low] `withoutMark` (line 9-10) is the same "drop one key from metadata" operation as `account/utils/index.js:7-10` `withDeletion(metadata, null)`.
- [ok] Unit tested (`tests/index.test.js:152`).

#### backup/docs/index.md (21)
- [low] "newest first" (line 10) is by creation for lessons/assessments. Otherwise matches.

---

#### change-requests/route/index.js (17)
- [ok] `allow('admin','mentor')` then narrower `allow` per write.

#### change-requests/controller/index.js (16)
- [ok]

#### change-requests/service/index.js (120)
- [med] 4 cross-feature import of `lessons/service` (`createDraftFrom`, `findLesson`).
- [low] 60 `findLesson(tx, { role: 'mentor' }, body.lesson_id)` fakes a user object to get "published only" scope. Works, but couples to the internals of `lessons/service` `visible()`; pass the real user (route only allows mentors) or expose a `findPublishedLesson`.
- [low] 34 `scope` duplicates `dashboard/service/index.js:9` `requestScope` (same rule, different spelling: `!== admin` vs `=== mentor`).
- [ok] 82-119 review in `serial()`, metadata RMW inside; 404 vs 409 correct.

#### change-requests/validation/index.js (34)
- [ok]

#### change-requests/constants/index.js (1)
- [ok]

#### change-requests/exception/index.js (8)
- [ok]

#### change-requests/docs/index.md (16)
- [low] 16 "Covered by `test/scoping.test.js`": only the pagination contract is there; the real mentor scoping test is `lessons/tests/index.test.js:312-323`. No `tests/` folder of its own, against "every new endpoint gets a scoping test in its feature's `tests/index.test.js`".

---

#### charts/route/index.js (10)
- [ok]

#### charts/controller/index.js (6)
- [low] 6 passes raw `c.req.query()`; query validation is done in the service (config dependent). Acceptable, but see duplication with `validate.js`.

#### charts/service/index.js (140)
- [high] 53-65 `remarksByWeek` reads raw `remarks` rows (`findMany`, no `take`, up to 104 weeks) and counts them in JS per request. CLAUDE.md: "Dashboards never count raw rows per request: they read a rollup kept up to date on write". Mitigated only by `cache_seconds` (60 s default). Needs a `remark_weeks` rollup (or reuse `play_weeks` style).
- [med] 69-80 `configs()` reads `dashboard_charts` and re-validates every row with Joi on every list and every chart request; no Valkey cache. It is the hottest read of the feature.
- [med] 6 cross-feature import of `dashboard/utils` (`weekKeys`, `remarkSeries`); `validation` and `utils` import `lessons/constants` (`LESSON_LEVELS`).
- [low] 128-134 re-implements the Joi error mapping in `src/middleware/validate.js:27-31` (7 lines, same body).
- [low] 19-24 local `childScope` shadows the exported `children/utils` `childScope` with different semantics (admin mentor filter); confusing name.
- [low] 53-65 the admin `mentor` filter is silently ignored by `remarksByWeek` if a config ever allows it (today the seed row is mentor-only, `prisma/migrations/20261207080000_dashboard_rollup/migration.sql:49`).
- [low] 40 `children.count` raw count per request (indexed, cached by chart TTL).
- [ok] Valkey cache with TTL and config-version key (135); invalidation is by TTL/`updated_at`, documented. Single-flight `inFlight` map (94-117). Cache failures degrade to compute.

#### charts/validation/index.js (80)
- [ok] `chartConfig` validates DB rows; `chartQuery` builds per config.

#### charts/constants/index.js (15)
- [ok]

#### charts/exception/index.js (3)
- [ok]

#### charts/utils/index.js (99)
- [low] 60 `chartView` has no direct unit test (exercised through the route test).
- [ok] others tested (`tests/index.test.js:117-160`).

#### charts/docs/index.md (25)
- [ok] Matches.

---

#### children/route/index.js (36)
- [ok]

#### children/controller/index.js (31)
- [ok]

#### children/service/index.js (222)
- [med] 139 and 102, validation `createBody`/`updateBody` `metadata: Joi.object().unknown(true)`: any parent can write arbitrary keys into `children.metadata`, merged over server keys. `seeds/demo-remove.js:3` deletes every row with `metadata.demo = true`, so a parent can mark a real child as demo data and have it (and its progress) wiped by the demo removal run; a parent can also overwrite server-owned keys. Whitelist the client keys.
- [med] 201-221 `deleteChild`: metadata RMW (`findUnique` then `update` with spread metadata) in plain `db.$transaction` (Read Committed), not `serial()`; also a redundant second read (`findScopedChild` then `findUnique` of the same row). Rule: RMW goes through `serial()`.
- [low] 155-199 `assignMentor` and `assignLessons` read current state for the audit diff then write, in `db.$transaction`, not `serial()` (diff may be stale under concurrency).
- [low] 15-35 `fields` selects `parent.email`, `pin_hash`, `metadata`, `assigned_lessons`, `assigned_assessments` for every role and every list row; `childView` strips email for mentors, but the email is still fetched for mentors (sensitive over-fetch) and `metadata` is sent to all roles. Build `select` per role.
- [low] 182-183 `toLowerCase()` is redundant: `lessonsBody` slugs are already `.lowercase()`.
- [ok] Ownership in the `where` (`childScope`) → 404; role-only actions → 403 (lines 90, 119-120). View is audited (75).
- [ok] `findScopedChild` is the shared scoped lookup used by assessments and remarks.

#### children/validation/index.js (70)
- [med] 49, 63 open `metadata` object (see above).
- [ok] Timezone canonicalised, PIN 4 digits.

#### children/constants/index.js (2)
- [low] `CHILD_STATUSES` also imported by `exports/validation` (cross-feature).

#### children/exception/index.js (10)
- [ok]

#### children/utils/index.js (31)
- [low] `childScope`, `childView` have no direct unit tests (covered by scoping tests).
- [low] `childScope` is imported by `assessments/service`; re-implemented partially in `charts/service:19` and `dashboard/service:8`. This is the platform's core scope rule and belongs in common-service.

#### children/docs/index.md (25)
- [low] Files list omits `utils/index.js`; inputs omit `avatar_key` and `metadata`.

---

#### dashboard/route/index.js (15)
- [ok]

#### dashboard/controller/index.js (8)
- [ok]

#### dashboard/service/index.js (147)
- [high] 11-47 `careRows` loads every active child in scope (unbounded `findMany`, all children for admins), a second `findMany` for the same children, and a `groupBy` over all remarks, on every `GET /dashboard`, `GET /dashboard/badges` and `GET /dashboard/follow-up`. Badges are fetched by the sidebar on navigation, so this is the hottest unbounded read in the slice; it counts raw rows per request (against the rollup rule) and nothing is cached in Valkey. Keep a per-child "last remark at / has lessons" rollup or cache `careRows` per scope with invalidation on remark/assignment writes.
- [med] 24-27 second `children.findMany` just to learn `assigned_lessons = []`; select `assigned_lessons` in the first query (one query fewer).
- [med] 3 cross-feature import `account/constants` (`DELETION_REQUEST`).
- [low] 8 local `childScope` and 9 `requestScope` duplicate `children/utils` and `change-requests/service:34`.
- [low] 126-133 `deletionRequests` JSON path count on `users` without an index; small table, fine.
- [low] 98-101 admin mentor list unbounded (small).
- [ok] `learningThisWeek` reads the `play_weeks` rollup (64-72).

#### dashboard/validation/index.js (4)
- [ok]

#### dashboard/constants/index.js (3)
- [ok]

#### dashboard/utils/index.js (61)
- [low] 4 `export { weekKey }` re-exports `common-service/rollup/utils` only so the service can import it from `../utils`; pass-through.
- [low] 47-61 `weekKeys` and `remarkSeries` are week-series helpers used by `charts`; they belong next to `weekKey` in `common-service/rollup/utils`.
- [ok] Unit tested (`tests/index.test.js:100-160`).

#### dashboard/docs/index.md (17)
- [ok] Matches.

---

### Cross-feature dependencies (route/v1/A importing route/v1/B internals)

Out of the slice:
- `assessments/service/index.js:1` → `backup/constants` (`SOFT_DELETED`)
- `assessments/service/index.js:2` → `backup/utils` (`deletedMark`)
- `assessments/service/index.js:7` → `children/service` (`findScopedChild`)
- `assessments/service/index.js:8` → `children/utils` (`childScope`)
- `change-requests/service/index.js:4` → `lessons/service` (`createDraftFrom`, `findLesson`)
- `charts/service/index.js:6` → `dashboard/utils` (`weekKeys`, `remarkSeries`)
- `charts/utils/index.js:2` → `lessons/constants` (`LESSON_LEVELS`)
- `charts/validation/index.js:3` → `lessons/constants` (`LESSON_LEVELS`)
- `children/service/index.js:1` → `backup/utils` (`deletedMark`)
- `dashboard/service/index.js:3` → `account/constants` (`DELETION_REQUEST`)

Into the slice from other features (found while checking dead code):
- `users/validation` → `account/constants` (`DELETION_STATUSES`); `users/service` → `account/utils`, `account/constants`, `backup/utils`
- `remarks/service` → `children/service` (`findScopedChild`), `backup/utils`
- `lessons/service` → `backup/constants`, `backup/utils`
- `exports/service` → `assessments/service` (`resultRows`); `exports/validation` → `children/constants`
- `learning/service` → `assessments/utils` (`scoreAttempt`, `keepCollected`, `withDefaults`, `pointsFor`)

No import cycles found. All imports from common-service use the 5-level relative path `../../../../../common-service/...` (consistent, not a defect, but long).

---

### Summary table

| File | Lines | high | med | low | ok |
|---|---|---|---|---|---|
| account/route | 11 | 0 | 0 | 0 | 1 |
| account/controller | 10 | 0 | 0 | 0 | 1 |
| account/service | 54 | 0 | 0 | 1 | 1 |
| account/validation | 5 | 0 | 0 | 0 | 1 |
| account/constants | 3 | 0 | 0 | 1 | 0 |
| account/utils | 10 | 0 | 0 | 2 | 0 |
| account/docs | 13 | 0 | 0 | 0 | 1 |
| assessments/route | 57 | 0 | 0 | 1 | 1 |
| assessments/controller | 43 | 0 | 0 | 0 | 1 |
| assessments/service | 489 | 0 | 6 | 6 | 3 |
| assessments/validation | 92 | 0 | 0 | 0 | 1 |
| assessments/constants | 36 | 0 | 0 | 0 | 1 |
| assessments/exception | 20 | 0 | 0 | 0 | 1 |
| assessments/utils | 156 | 0 | 0 | 3 | 1 |
| assessments/docs | 32 | 0 | 0 | 0 | 1 |
| audit/route | 12 | 0 | 0 | 0 | 1 |
| audit/controller | 3 | 0 | 0 | 0 | 1 |
| audit/service | 102 | 0 | 1 | 3 | 1 |
| audit/validation | 10 | 0 | 1 | 0 | 0 |
| audit/docs | 9 | 0 | 0 | 1 | 0 |
| auth/route | 11 | 0 | 0 | 0 | 1 |
| auth/controller | 20 | 0 | 0 | 0 | 1 |
| auth/service | 69 | 0 | 1 | 1 | 1 |
| auth/validation | 10 | 0 | 0 | 0 | 1 |
| auth/docs | 16 | 0 | 0 | 0 | 1 |
| backup/route | 13 | 0 | 0 | 0 | 1 |
| backup/controller | 19 | 0 | 0 | 0 | 1 |
| backup/service | 326 | 0 | 3 | 6 | 1 |
| backup/validation | 24 | 0 | 0 | 0 | 1 |
| backup/constants | 17 | 0 | 0 | 1 | 0 |
| backup/exception | 12 | 0 | 0 | 0 | 1 |
| backup/utils | 20 | 0 | 0 | 2 | 1 |
| backup/docs | 21 | 0 | 0 | 1 | 0 |
| change-requests/route | 17 | 0 | 0 | 0 | 1 |
| change-requests/controller | 16 | 0 | 0 | 0 | 1 |
| change-requests/service | 120 | 0 | 1 | 2 | 1 |
| change-requests/validation | 34 | 0 | 0 | 0 | 1 |
| change-requests/constants | 1 | 0 | 0 | 0 | 1 |
| change-requests/exception | 8 | 0 | 0 | 0 | 1 |
| change-requests/docs | 16 | 0 | 0 | 1 | 0 |
| charts/route | 10 | 0 | 0 | 0 | 1 |
| charts/controller | 6 | 0 | 0 | 1 | 0 |
| charts/service | 140 | 1 | 2 | 4 | 1 |
| charts/validation | 80 | 0 | 0 | 0 | 1 |
| charts/constants | 15 | 0 | 0 | 0 | 1 |
| charts/exception | 3 | 0 | 0 | 0 | 1 |
| charts/utils | 99 | 0 | 0 | 1 | 1 |
| charts/docs | 25 | 0 | 0 | 0 | 1 |
| children/route | 36 | 0 | 0 | 0 | 1 |
| children/controller | 31 | 0 | 0 | 0 | 1 |
| children/service | 222 | 0 | 2 | 3 | 2 |
| children/validation | 70 | 0 | 1 | 0 | 1 |
| children/constants | 2 | 0 | 0 | 1 | 0 |
| children/exception | 10 | 0 | 0 | 0 | 1 |
| children/utils | 31 | 0 | 0 | 2 | 0 |
| children/docs | 25 | 0 | 0 | 1 | 0 |
| dashboard/route | 15 | 0 | 0 | 0 | 1 |
| dashboard/controller | 8 | 0 | 0 | 0 | 1 |
| dashboard/service | 147 | 1 | 2 | 3 | 1 |
| dashboard/validation | 4 | 0 | 0 | 0 | 1 |
| dashboard/constants | 3 | 0 | 0 | 0 | 1 |
| dashboard/utils | 61 | 0 | 0 | 2 | 1 |
| dashboard/docs | 17 | 0 | 0 | 0 | 1 |
| **Total** | | **2** | **20** | **50** | |

### Duplicate functions / blocks

| Name / logic | Locations | Lines each |
|---|---|---|
| child scope rule (`mentor_id: user.id` / `parent_id`) | `children/utils/index.js:3-8` (`childScope`), `dashboard/service/index.js:8` (`childScope`, partial), `charts/service/index.js:19-24` (`childScope`, plus mentor filter), `auth/service/index.js:7,20` (inline) | 6 / 1 / 6 / inline |
| request scope (`requested_by: user.id`) | `change-requests/service/index.js:34` (`scope`), `dashboard/service/index.js:9` (`requestScope`), `auth/service/index.js:9` (inline) | 1 each |
| Joi error to `invalidFields` mapping | `src/middleware/validate.js:27-31`, `charts/service/index.js:128-134` | 5-7 |
| drop a key from metadata | `backup/utils/index.js:9-10` (`withoutMark`), `account/utils/index.js:7-10` (`withDeletion(m, null)`) | 2 / 4 |
| `content.player ?? 'story'` | `assessments/utils/index.js:19` (`playerOf`), `learning/service/index.js:92` (`gamePlayer`), `lessons/utils/index.js:7`, `lessons/service/index.js:110`; app: `views/shared/lesson-content.jsx:22`, `assessment-builder.jsx:50`, `lesson-detail.jsx:98,364,557` | 1 each |
| remove an assessment from `assigned_assessments` | `assessments/service/index.js:293-295`, `:332-334` | 3 |
| metadata RMW "read row, spread metadata, update" | `account/service:5-6`, `auth/service:46-55`, `children/service:204-210`, `assessments/service:265`, `change-requests/service:107` | 3-6 |
| `groupBy(rows, key)` | `assessments/service/index.js:98-99` (only copy; replaceable by `Map.groupBy`) | 2 |
| `weekKey` re-export | `dashboard/utils/index.js:4` re-exports `common-service/rollup/utils` | 1 |

### Dead exports (exported, never imported outside their own file; checked across `api.speechomania` and `app.speechomania`)

- `assessments/utils/index.js:19` `playerOf` (used only in the same file)
- `assessments/utils/index.js:21` `contextFor` (used only in the same file)
- `backup/service/index.js:307` `purgeOnce` (used only by `startPurgeSchedule` in the same file)

Everything else exported in the slice is imported somewhere (controllers, tests, other features, seeds or `server.js`).

### Top 10 fixes, ranked

1. **dashboard/service `careRows`** [high]: unbounded children + remarks scan on every `/dashboard`, `/dashboard/badges`, `/dashboard/follow-up`; move to a rollup or a Valkey cache per scope with write invalidation.
2. **charts/service `remarksByWeek`** [high]: raw remark rows per request; add a weekly remarks rollup like `play_weeks`.
3. **children `metadata` is client writable** [med, security]: `createBody`/`updateBody` accept any keys and the service merges them; a parent can set `metadata.demo = true` and have a real child deleted by `seeds/demo-remove.js`. Whitelist keys.
4. **backup `purgeExpired` Firebase deletion** [med]: uid is cleared in the DB before `deleteAuthUser`; one failure orphans every remaining Firebase account. Catch per uid and keep a retry list.
5. **assessments `assignAssessment` N+1** [med]: up to 200 queries inside SERIALIZABLE; batch the scoped lookup.
6. **children `deleteChild` RMW not in `serial()`** [med] and double read; use `serial()` and one read.
7. **Move shared scope and backup primitives to common-service** [med]: `childScope`, `findScopedChild`, `SOFT_DELETED`, `deletedMark`, `DELETION_REQUEST`, `weekKeys`/`remarkSeries`; removes all 10 cross-feature imports in the slice and the 3 scope duplicates.
8. **audit entity_type filter** [med]: add `assessment`, `attempt`, `settings` to validation and docs.
9. **Assessments over-fetch** [med]: `listAssessments` and `listForChild` load full `items` JSON; `resultSummary`/`listResults` load every attempt (with events) per request. Select only needed fields; consider caching the summary.
10. **Missing scoping tests** [med]: mentor 403 on assessment PATCH/publish/DELETE, other-mentor 404 on `DELETE /assessments/:id/assignments/:childId` and `/summary`, non-admin 403 on `/audit`, mentor 403 on `DELETE /children/:id`; give `change-requests` and `audit` their own `tests/index.test.js` and fix the change-requests docs claim.

---

# Appendix C. API routes part B, file by file

Scope: `api.speechomania/src/routes/v1/{exports,learning,lessons,remarks,reports,search,showcase,signup,users,verify}`. Every non-test file was read in full; tests were scanned only to see which endpoints have a scoping test. Paths below are relative to `api.speechomania/src/routes/v1/` unless they start with `common-service/` or `prisma/`.

Global checks across the slice:
- No comments in code (grep found none). `bunx prettier --check` passes and `bunx eslint` exits 0 on every folder in the slice. [ok]
- No raw SQL (`$queryRaw`, `$executeRaw`, Bun.sql). [ok]
- No mock or hardcoded data. The only fixed values are copy, option lists and config: `showcase/constants` FREE_GAMES, the `signup` sensory defaults, the `learning` FRIENDS list. [ok]
- Valkey: the only Valkey use reached from this slice is `limitExports` in `common-service/reports/service/index.js:41`, an export rate counter. No read in the slice is cached (see section 4 of the summary).
- `.route('/showcase')`, `/signup` and `/verify` sit before `requireAuth` in `index.js:27-29`. `/signup` and `/verify` get `publicLimit`; `/showcase` gets only the global per-IP `rateLimit` (`src/app.js:39`).

---

### exports

| Method | Path | Roles | Validation | Paginated | Scope rule | Scoping test | Docs match |
|---|---|---|---|---|---|---|---|
| GET | /exports/children | admin, mentor | `childrenQuery` | n/a (file). `everyRow` pages `listChildren` 100 at a time, capped at 5,000 | `listChildren` → `childScope` (mentor: own children) | yes (`tests:42,47,68`) | yes |
| GET | /exports/assessments/:id/results | admin, mentor | `idParams` + `resultsQuery` | n/a (file). No row cap | `findAssessment` + `childResults(user, …)` in assessments service | yes (`tests:76`) | partly: docs say "400 over 5,000 rows" for all exports, but this export has no cap |

#### exports/route/index.js (14 lines)
- [ok] `allow('admin','mentor')` covers the whole router. Validation is wired.

#### exports/controller/index.js (17 lines)
- [ok]

#### exports/validation/index.js (16 lines)
- [low] Cross-feature import: `CHILD_STATUSES` from `../../children/constants` (L2) and `RESULT_STATUSES` from `../../assessments/constants` (L3). These are option lists, so this is acceptable, but listed as asked.
- [low] `idParams` (L16) is the same as the `idParams` defined in 9 other places (see duplicates).

#### exports/service/index.js (104 lines)
- [med] Cross-feature service imports: `getAssessment, resultRows, resultSummary` from `../../assessments/service` (L16) and `listChildren` from `../../children/service` (L17). CLAUDE.md asks for this reuse of scoped services, but it couples exports to two features' internals.
- [med] `resultsWorkbook` (L58-104) reads the same assessment 3 times: `getAssessment` (L60), `resultRows` (L62) and `resultSummary` (L63) each run `findAssessment`. `childResults` then runs twice (rows and summary). `getAssessment` also presigns S3 audio for every item (`assessments/service:169-170`), which an Excel export never uses. Only `title` is needed from L60.
- [med] `resultRows(user, id, filters)` (L62) is not bounded. The children export is capped at 5,000 rows by `everyRow`, but the results export loads every assigned child with no cap, which contradicts docs L13.
- [low] `limitExports` (L31, L59) runs before the DB work. [ok]
- [low] `childrenWorkbook` (L32-34): `everyRow` requests pages one after another, and each page repeats the `count`. That is an N+1 by page (up to 50 round trips at 5,000 rows).
- [ok] Mentor scope comes from the shared services. The audit entry carries the row count and filters.

#### exports/docs/index.md (15 lines)
- [low] L13 "400 over 5,000 rows" is true only for `/exports/children`.

---

### learning (child mode, parent only)

| Method | Path | Roles | Validation | Paginated | Scope rule | Scoping test | Docs match |
|---|---|---|---|---|---|---|---|
| GET | /learning/children/:id | parent | `childParams` | n/a | `findLearner`: `id, parent_id = user.id, deleted_at null, status active` | yes (`tests:116`, other parent 404, staff 403) | mostly: the response also carries `timezone`, which docs omit |
| GET | /learning/children/:id/lessons | parent | `childParams` + `gamesQuery` | yes (`pageOf`) | `findLearner`, then `slug in assigned` + `published` | yes (`tests:116,155`) | yes |
| GET | /learning/children/:id/lessons/:lessonId | parent | `lessonParams` | n/a | `findLearner` + `findPlayable` (assigned + published) | yes (`tests:116,197`) | yes |
| GET | /learning/children/:id/assessments | parent | `childParams` + `shelfQuery` | yes (`pageArray`, built from the assigned list) | `findLearner` + `id in assigned_assessments` | yes (`assessments/tests:226`) | yes |
| GET | /learning/children/:id/assessments/:assessmentId | parent | `assessmentParams` | n/a | `findLearner` + `findAssigned` | **no** (no other-parent or staff call) | yes |
| POST | /learning/children/:id/attempts | parent | `childParams` + `startBody` | n/a | `findLearner` inside the transaction | yes (`tests:129,594`) | yes |
| POST | /learning/children/:id/exit | parent | `childParams` + `exitBody` | n/a | `findLearner` | **no** (only the own parent is tested, `tests:612`) | yes |
| PATCH | /learning/attempts/:id | parent | `attemptParams` + `progressBody` | n/a | `attempts.findFirst where child.parent_id = user.id, child.deleted_at null` | yes (`tests:460`) | yes |

**Can one family read another family's data?** No path found. Every child-keyed read goes through `findLearner` (`service:59-74`), which puts `parent_id: user.id` in the `where` clause. The attempt PATCH scopes through the `child` relation (`service:360`). Lessons and assessments are opened only when they are in that child's `assigned_lessons` or `assigned_assessments`.

Media and audio URLs carry no family data. `mediaUrl` presigns keys found in lesson or assessment content. The only objects written to the media bucket are content-hashed voice files (`common-service/voice/service:69-70`, `scripts/audio-import.js`). Lesson content is global and contains no child, parent or attempt data. No child avatar or upload is signed anywhere in this feature.

#### learning/route/index.js (46 lines)
- [ok] `allow('parent')` covers the whole router, every route is validated, and staff get 403 before any query runs.

#### learning/controller/index.js (40 lines)
- [ok]

#### learning/validation/index.js (61 lines)
- [low] Cross-feature import: `LESSON_LEVELS` from `../../lessons/constants` (L3).
- [low] `childParams` (L6) and `attemptParams` (L13) are the same schema defined twice in one file. `lessonParams` (L8-11) is the same as `reports/validation:5-8`.
- [low] `shelfQuery = Joi.object(pageQuery)` (L15) is the same as `pageOnly` in remarks, lessons, assessments and showcase (`freeQuery`).
- [med] `progressBody.events[].index` is capped at 100 (L43) but not at the attempt's steps. `correct` comes from the client. See the stars bug in the service.

#### learning/constants/index.js (34 lines)
- [ok]

#### learning/exception/index.js (19 lines)
- [ok] Named factories. `wrongPin` returns 400.

#### learning/utils/index.js (125 lines)
- [med] Duplicate logic: `stepsTotal` (L6-12) and `maxStars` (L21-27) both compute "rounds capped by the pool, match counted in boards", and `lessons/utils perPlay` (L5-14) does the same again. The three can drift. `maxStars` already differs for `story`/`cards` (returns 1).
- [low] `PAGE_PLAYERS` (L4) is a constant defined in utils; it belongs in `constants/`.
- [low] No unit tests for `coverOf` (L29), `firstStep` (L35), `quizResult` (L88) or `unseenEvents` (L122). `unseenEvents` is the replay-dedupe rule that makes PATCH safe to resend.
- [low] Cross-feature import: `PAIRS_PER_BOARD` from `../../lessons/constants` (L1).

#### learning/service/index.js (471 lines)
- [med] Cross-feature imports of internals: `../../lessons/constants` (L8), `../../assessments/constants` (L9), `../../assessments/utils` (L10-17: keepCollected, maxScore, pointsFor, resultOf, scoreAttempt, withDefaults), `../../lessons/utils` (L47: checkOf, learnCards). Learning depends on the internals of 2 features.
- [med] Stars are not capped. `starsFor(events)` (L393; utils L14-17) counts every `check`/`play` event with `correct && !wrongs`. Up to 500 events are accepted (`MAX_EVENTS_PER_ATTEMPT`), and dedupe keys on `step|index|latency_ms|correct`, so a client that varies `latency_ms` can bank up to 500 stars per attempt, far beyond `maxStars(content)`. That inflates `stars`, `friends`, `badges` and the `play_weeks` rollup (`recordPlay`, L434). Fix: `Math.min(starsFor(events), maxStars(content))`, and/or reject `index >= steps_total`.
- [med] Hot reads are not rolled up or cached. `getLearner` (L94-138) runs on every child-mode home load and does `attempts.aggregate _sum stars` over all of the child's attempts (L97), a `groupBy` over all completed attempts (`bestScores` L79), a lessons lookup (L85) and a full-content `findMany` of all assigned lessons (L98). `recordProgress` repeats the `_sum` (L409-415) on every completion. A per-child star total kept on write (rollup), or a Valkey entry cleared by `recordProgress`, would remove these scans.
- [med] Duplicate queries in `listShelf` (L140-205) when it is called from `reports` through `everyRow`: each page re-runs `findLearner`, `bestScores` and the `cards` query. The same happens inside one request when `reports/service` calls both `getLearner` and `listShelf`.
- [low] `listShelf` search (L162) uses `{ contains: window.q, mode: 'insensitive' }` instead of `containsText(q)` from `common-service/http/utils`, so `%` and `_` are not escaped. The search is still limited to the child's own shelf, so this is low.
- [low] `findAssigned` (L228) is a `findFirst` with no `select`, so it fetches the whole assessment row (created_by, metadata) when only items, settings, id and title are used.
- [low] The `signAudio` loop over assessment items (L279-280) is a line-for-line copy of `assessments/service:169-170`.
- [low] `startAttempt` (L316-343) uses `db.$transaction`, not `serial()`. With `retakes` off, the "already done?" count (L297) and the insert are a read-check-write, and `startLesson`'s lock check (L307-311) is the same pattern. A race lets a second start through. Low impact.
- [low] `recordProgress` (L360) scopes by `child.parent_id` and `deleted_at`, but not by `child.status: 'active'`. `findLearner` requires active, so an archived child's open attempt can still be finished. This is inconsistent but stays within the family.
- [low] `exitLearning` (L467-471): there is no attempt limit on the 4-digit PIN; only the global per-IP limit applies. The PIN only gates the parent area from the child on the same signed-in session, so the risk is low.
- [ok] `findLearner` selects `pin_hash`, but it is never returned (`has_pin` only, tested `tests:113`). `recordProgress` runs in `serial()`. Events are deduped. Completion is audited.
- [ok] Mutation note: `signAudio(lesson.content)` (L219) runs after `learnCards`. The signed URLs still reach `cards` only because both share the same `audio` object. This works but is fragile.

#### learning/docs/index.md (28 lines)
- [low] The Errors section (L23-26) omits `lessonLocked` 403 (it appears only in the table row, L12).
- [low] The GET `/learning/children/:id` row does not list `timezone` (`service:117`).

---

### lessons

| Method | Path | Roles | Validation | Paginated | Scope rule | Scoping test | Docs match |
|---|---|---|---|---|---|---|---|
| GET | /lessons | all | `listQuery` | yes (`pageOf`) | `visible()`: admin not soft_deleted; mentor published; parent published + slug in own children's assigned | yes (`tests:254`, `test/scoping.test.js:51`) | yes |
| POST | /lessons | admin | `createBody` | n/a | role | yes (mentor 403, `tests:18`) | yes |
| GET | /lessons/:id | all | `idParams` | n/a | `visible()` in where | yes (`scoping.test:54-55`, `tests:28,153`) | yes |
| GET | /lessons/:id/versions | admin | `idParams` + `pageOnly` | yes | role + `findLesson` | **no** non-admin test | yes |
| PATCH | /lessons/:id | admin | `idParams` + `updateBody` | n/a | role | **no** non-admin test | yes |
| PATCH | /lessons/:id/check | admin | `idParams` + `checkBody` | n/a | role | yes (`tests:178-182`) | **no: endpoint missing from docs table** |
| POST | /lessons/:id/publish | admin | `idParams` | n/a | role | **no** non-admin test | yes |
| POST | /lessons/:id/voice | admin | `idParams` | n/a | role | yes (`tests:92`) | yes |
| POST | /lessons/:id/draft | admin | `idParams` | n/a | role | **no** non-admin test | yes |
| DELETE | /lessons/:id | admin | `idParams` | n/a | role | **no** non-admin test | yes |

Media and audio: `image_key` and `audio.key` are free strings up to 300 characters from an admin (`validation:25,48,50`). `getLesson` presigns them (`service:363`). Parents receive signed URLs only for lessons assigned to their own children, and the bucket holds only shared voice files, so there is no cross-family exposure. [low] Because the key is not validated against the voice key pattern, an admin could make the API presign any object in the media bucket.

#### lessons/route/index.js (39 lines)
- [ok] Per-route `allow('admin')` on every write. GET routes are open to all roles and scoped in the service.

#### lessons/controller/index.js (38 lines)
- [ok]

#### lessons/validation/index.js (217 lines)
- [low] `audio_key` (L50) is accepted on story steps but nothing in the codebase reads it (`signAudio` uses `audio.key`). Likely legacy.
- [low] `metadata: Joi.object().unknown(true)` (L200, L206) is unbounded. Admin only.
- [low] `pageOnly` (L209) and `idParams` (L185) are duplicates (see below).
- [ok] Step schemas per player are strict and `url`/`image_url` are stripped.

#### lessons/constants/index.js (102 lines)
- [low] `ART_NAME` (L98) duplicates `ART_NAME` in `common-service/reports/constants` (used by `artImages`). The slug regex is repeated in validation L154.

#### lessons/exception/index.js (32 lines)
- [ok]

#### lessons/utils/index.js (54 lines)
- [low] `perPlay` (L5-14) duplicates `learning/utils stepsTotal/maxStars`. `content?.player ?? 'story'` (L7) is repeated in `service:110` and in `learning/service:92` (`gamePlayer`).
- [low] No unit tests for `stepCount`, `assignedSlugs`, `lessonView` or `checkOf`.

#### lessons/service/index.js (372 lines)
- [med] Cross-feature imports: `SOFT_DELETED` from `../../backup/constants` (L1) and `deletedMark` from `../../backup/utils` (L2). In the other direction, `findLesson` and `createDraftFrom` are imported by `change-requests/service` and `scripts/`, and `listLessons` by `search`.
- [med] Uncached hot reads. `listLessons` (L75-118) runs `visible()` (for a parent: `children.findMany`, no take, per request), then `currentOnly()` (L62-73: `findMany` of **every published slug** on every list call that has no `status` filter), then `pageOf`, then `groupBy`. `getLesson` calls `visible()` twice (L362 via `findLesson`, L366). Published lesson rows never change, so they are a good fit for a Valkey cache keyed by id, cleared on publish, archive or delete.
- [low] `createLesson` (L140-164): count-then-create in `$transaction`, not `serial()`. The `@@unique([slug, version])` constraint backs it, so a race ends in a DB error mapped by `error.js`, not a duplicate row.
- [low] `findRaw` (L166-170) is a `findUnique` with no `select`. Admin-only, so fine.
- [low] `voiceLesson` (L196-230) awaits external `speechFor` once per line, in a loop. Lines repeated within a request are cached, and S3 caches by hash. Acceptable; noted.
- [low] `editedInAdmin` (L232-242) is used only by `scripts/lessons-sync.js` and tests. It runs two queries and could be one `audit_logs.count` with `entity_id in (select…)`, which Prisma can't express, so it is fine.
- [ok] `updateLesson`, `publishLesson`, `setCheck`, `newVersion` and `removeLesson` all run in `serial()` and are audited. Superseding uses `updateMany` inside the same serial transaction.

#### lessons/docs/index.md (40 lines)
- [med] `PATCH /lessons/:id/check` is not documented.
- [low] Errors (L35-38) omit `onlyCurrentChecks` 409 and `voiceUnavailable` 503 (the latter is mentioned only in the voice row).

---

### remarks

| Method | Path | Roles | Validation | Paginated | Scope rule | Scoping test | Docs match |
|---|---|---|---|---|---|---|---|
| GET | /children/:childId/remarks | all | `childParams` + `pageOnly` | yes | `findScopedChild` (childScope); parent adds `visibility: shared` | yes (`tests:37`, `scoping.test:95`) | yes |
| POST | /children/:childId/remarks | admin, mentor | `childParams` + `createBody` | n/a | `findScopedChild` in the transaction | yes (`tests:15`) | yes |
| PATCH | /remarks/:id | admin, mentor | `idParams` + `updateBody` | n/a | `findRemark` → `findScopedChild`; author only (403) | yes (`tests:45`, `scoping.test:81-89`) | yes |
| DELETE | /remarks/:id | admin, mentor | `idParams` | n/a | scope + author or admin | yes (`scoping.test:90-91`) | yes |
| GET | /remarks/unread | admin | `pageOnly` | yes | admin, all children | yes (mentor 403, `tests:71`) | yes |
| POST | /remarks/:id/seen | admin | `idParams` | n/a | admin | **no** non-admin test | roughly (returns `{ id, seen_at }`, docs say "remark") |

#### remarks/route/index.js (32 lines)
- [ok] Mounted at `/` (`index.js:37`). Each route has its own `allow`.

#### remarks/controller/index.js (27 lines)
- [ok]

#### remarks/validation/index.js (18 lines)
- [med] `createBody.metadata: Joi.object().unknown(true)` (L12) lets a mentor store any JSON on a remark, including `{ demo: true }`. `seeds/demo-remove.js:3` deletes every row whose `metadata.demo` is true, so a mentor's real remark could be removed with the demo. It can also carry a forged `deleted` mark. Either drop `metadata` from the body or whitelist its keys.
- [low] `pageOnly` and `idParams` are duplicates.

#### remarks/constants/index.js (1 line), remarks/exception/index.js (3 lines)
- [ok]

#### remarks/utils/index.js (10 lines)
- [low] `avatarOf` (L1) is re-implemented inline in `search/service:45` and `auth/service:41`.
- [low] No unit tests for `avatarOf` or `remarkView`.

#### remarks/service/index.js (162 lines)
- [low] Cross-feature imports: `findScopedChild` from `../../children/service` (L6) and `deletedMark` from `../../backup/utils` (L1).
- [low] Over-fetch: `author` selects all of `users.metadata` (L11), which can hold `deletion_request` notes, when only `avatar` is used. It is not leaked (`remarkView` drops it), but it is read on every list for every role. The same applies to `findScopedChild`, which loads the full child including `parent.email` and `pin_hash` just to check scope (L29, L48, L75).
- [low] `findRemark` (L73) has no `select`.
- [low] `updateRemark` (L82) and `deleteRemark` (L102) throw the generic `forbidden()` from common-service rather than a named feature error. This is allowed by common-service, but it is inconsistent with the "named errors from exception/" rule.
- [low] `markSeen` (L121-132) is not audited. Its writes are idempotent `updateMany`, so this is fine.
- [low] `createRemark` (L46-70) uses `$transaction`, not `serial()`. The scope check and the insert are a read-then-write, but no value is modified, so this is acceptable.
- [ok] Parent sees shared only. Deleted remarks are filtered. A mentor moved off a child loses edit access (tested).

#### remarks/docs/index.md (19 lines)
- [low] `seen` returns `{ id, seen_at }`, not a full remark.

---

### reports

| Method | Path | Roles | Validation | Paginated | Scope rule | Scoping test | Docs match |
|---|---|---|---|---|---|---|---|
| GET | /reports/children/:id/progress | parent | `childParams` | n/a (PDF) | `getLearner` → `findLearner` (own active child); `listShelf`, `listForChild` (assessments, parent-scoped), `listRemarks` (shared only) | yes (`tests:69`) | yes |
| GET | /reports/children/:id/lessons/:lessonId/cards | parent | `lessonParams` | n/a (PDF) | `getLearner` + `getPlayableLesson` (assigned + published) | yes (`tests:108`) | yes |

#### reports/route/index.js (14 lines), reports/controller/index.js (18 lines), reports/validation/index.js (8 lines), reports/exception/index.js (4 lines)
- [ok] `allow('parent')` covers the whole router. `lessonParams` duplicates `learning/validation:8-11`.

#### reports/constants/index.js (37 lines)
- [low] `CARD_COLOURS` (L13) is a name→hex map with the same name as `lessons/constants CARD_COLOURS` (an array of names). The two lists must stay in sync and are not linked.
- [low] `LEVEL_COLOURS` has to track `LESSON_LEVELS` by hand.

#### reports/utils/index.js (176 lines)
- [low] `CARD_TIPS` (L131) is a constant, and copy, living in utils. It is exported but used only in this file. Move it to `constants/`.
- [low] L164 `lesson.title.replace(/,\s*part 1: flashcards$/i, '')` duplicates `showcase/utils skillOf` (L1).
- [low] Cross-feature import: `LESSON_LEVELS` from `../../lessons/constants` (L2).
- [ok] Pure functions, tested (`progressData`, `cardsData`, `cardWords`, `placePictures`, `rowPictures`).

#### reports/service/index.js (80 lines)
- [med] Cross-feature service imports: `listForChild` from `../../assessments/service` (L8), `getLearner, getPlayableLesson, listShelf` from `../../learning/service` (L9) and `listForChild` from `../../remarks/service` (L10).
- [med] `limitExports` runs only in `issue()` (L61), after `progressDocument` and `cardsDocument` have already done all the DB reads. A rate-limited user still costs the full query load on every request. Call `limitExports(user)` first in `progressReport` and `lessonCards`.
- [med] Repeated queries. The progress report runs `findLearner` + `bestScores` in `getLearner`, then again in **each** `listShelf` page (via `everyRow`), and `findLearner` again in `listAssessments`. `cardsDocument` (L38-41) runs the whole `getLearner` (aggregate, groupBy, all assigned lessons) only to read `display_name` and `timezone`, and `getPlayableLesson` presigns audio that a PDF never uses.
- [low] L19 hardcodes `page_size: 20`, duplicating `MAX_REMARKS` (constants L1), which `progressData` applies again.
- [low] `progressDocument` and `cardsDocument` are exported but used only inside this file and in tests.

#### reports/docs/index.md (15 lines)
- [ok]

---

### search

| Method | Path | Roles | Validation | Paginated | Scope rule | Scoping test | Docs match |
|---|---|---|---|---|---|---|---|
| GET | /search | all | `searchQuery` (q 1-100) | fixed top 5 (`TOP`) via the list services | `listChildren` (childScope), `listLessons` (visible; skipped for parents), `listUsers` (admins only) | yes (`tests:29,38`) | yes |

#### search/route (6), controller (4), validation (3), constants (1)
- [ok]

#### search/service/index.js (50 lines)
- [low] Cross-feature service imports: `children/service`, `lessons/service`, `users/service` (L1-3). These are required by design (CLAUDE.md).
- [low] L45 `person.metadata?.avatar ?? person.id` re-implements `remarks/utils avatarOf`.
- [low] `listLessons` brings the full `content` JSON for the 5 rows and runs `currentOnly()` (all published slugs) and a `groupBy`, only to show id, slug, title, version and status. This is heavy for a typeahead.
- [ok] Parent emails reach admins only. Parents get no lessons group.

#### search/docs/index.md (9 lines)
- [ok]

---

### showcase (public)

| Method | Path | Roles | Validation | Paginated | Scope rule | Scoping test | Docs match |
|---|---|---|---|---|---|---|---|
| GET | /showcase | public | none | n/a | published lessons only | yes (`tests:52`) | yes |
| GET | /showcase/games | public | `gamesQuery` | yes (`pageArray`) | published only | yes (`tests:64,80,89`) | yes |
| GET | /showcase/free | public | `freeQuery` | yes (`pageArray`) | published + `FREE_GAMES` | yes (`tests:112`) | yes |
| GET | /showcase/free/:slug | public | `freeParams` | n/a | `FREE_GAMES` + published | yes (`tests:120,127`) | yes |

#### showcase/route (10), controller (9), validation (27), constants (1), exception (3)
- [low] Cross-feature import: `LESSON_PLAYERS` from `../../lessons/constants` (validation L3).
- [low] `/showcase` is not behind `publicLimit` (`index.js:25-27`), unlike `/signup` and `/verify`; only the global limit applies.

#### showcase/utils/index.js (49 lines)
- [low] `exampleOf` is exported but used only in this file and in tests. `skillOf` duplicates the title strip in `reports/utils:164`.

#### showcase/service/index.js (59 lines)
- [med] `published()` (L15-19) loads **every published lesson with full `content` JSON** on every unauthenticated request to `/showcase` and `/showcase/games`, with no `take` and no cache. This is the best candidate in the slice for a Valkey cache (cleared on publish or archive), and it is the cheapest DoS surface for an unauthenticated caller.
- [low] Cross-feature imports: `../../learning/constants` (L4-9) and `../../lessons/utils` (L10).
- [low] `freeGames` lowercases slugs (L40) that are already citext and pattern-lowercase.
- [ok] Only public fields are returned (tested). Free games are presigned for audio, which is intended.

#### showcase/docs/index.md (20 lines)
- [ok]

---

### signup (public, Google token)

| Method | Path | Roles | Validation | Paginated | Scope rule | Scoping test | Docs match |
|---|---|---|---|---|---|---|---|
| POST | /signup | new Google user (`requireNewGoogle`) | `signupBody` | n/a | creates own family | yes ("the new family is private", `tests:60`) | yes |

#### signup/route (9), controller (5), validation (9), exception (7)
- [ok]

#### signup/service/index.js (59 lines)
- [low] `SOURCE` and `SENSORY` (L6-7) are fixed values defined in the service; per the folder rule they belong in `constants/`.
- [low] Cross-feature import: `CONSENT_VERSION` from `../../children/constants` (L3).
- [low] L25-29: a `findMany` of all published lessons. Bounded by the lesson count; fine.
- [ok] Runs in `serial()`, checks the email first (citext unique), and audits both writes.

#### signup/docs/index.md (12 lines)
- [ok]

---

### users (admin)

| Method | Path | Roles | Validation | Paginated | Scope rule | Scoping test | Docs match |
|---|---|---|---|---|---|---|---|
| GET | /users | admin | `listQuery` | yes | admin only | yes (`tests:17`) | yes |
| POST | /users | admin | `createBody` | n/a | admin | yes (`tests:17`) | **no**: returns `invite_link` and `invite_link_is_local`, docs say `{ user, inviteLink }` |
| GET | /users/:id | admin | `idParams` | n/a | admin | **no** non-admin test (router-level `allow`) | yes |
| PATCH | /users/:id | admin | `idParams` + `updateBody` | n/a | admin | **no** non-admin test | yes |
| DELETE | /users/:id | admin | `idParams` | n/a | admin | **no** non-admin test | yes |
| POST | /users/:id/erase | admin | `idParams` | n/a | admin + pending request | **no** non-admin test in users tests | yes |
| POST | /users/:id/deletion/decline | admin | `idParams` + `declineBody` | n/a | admin + pending request | **no** non-admin test | yes |

#### users/route (19), controller (39), validation (46), constants (2), exception (12)
- [low] Cross-feature import: `DELETION_STATUSES` from `../../account/constants` (validation L4).
- [low] The controller imports `config` (L1) to decide `invite_link_is_local`. That is presentation logic in the controller, which is acceptable.

#### users/service/index.js (232 lines)
- [med] `createUser` (L58-83) creates the Firebase account **before** the DB transaction. If the insert fails (for example, a unique email on an existing or soft-deleted row), the Firebase user is orphaned with no compensation. Either check the email first or delete the auth user on failure.
- [low] Cross-feature imports: `../../backup/utils` (L1), `../../account/constants` (L19), `../../account/utils` (L20).
- [low] `updateUser` (L88), `deleteUser` (L122) and `requestingParent` (L167) use `findFirst` with no `select`; this is fine for admin. `updateUser` merges `body.metadata` over the stored metadata, so an admin can overwrite `deletion_request` or `deleted`.
- [low] `eraseParent` (L173-207) deletes attempts, remarks and children (`play_weeks` cascades), but `dashboard_charts` rollup counters are not adjusted. Check whether any rollup counts attempts per child; `play_weeks` is the only one keyed by child and it cascades. [ok for play_weeks]
- [ok] Every write runs in `serial()` and is audited, and Firebase is changed after the commit.

#### users/docs/index.md (21 lines)
- [med] The POST response is documented as `{ user, inviteLink }`; the code returns `{ user, invite_link, invite_link_is_local }`.

---

### verify (public)

| Method | Path | Roles | Validation | Paginated | Scope rule | Scoping test | Docs match |
|---|---|---|---|---|---|---|---|
| GET | /verify/:code | public | `codeParams` | n/a | returns status, kind, code, date only | yes (`tests:30`, "learns no names") | yes |
| POST | /verify | public | `fileBody` | n/a | same | yes (`tests:50-68`) | yes |

#### verify/route (8), controller (6), validation (15)
- [ok]

#### verify/utils/index.js (14 lines)
- [ok] `verdict` is tested; `issuedSummary` is tested only indirectly.

#### verify/service/index.js (31 lines)
- [med] Missing index. `issuedBy` (L6-10) filters `audit_logs` on `action = 'report.issued' AND diff->>'code'|'sha256' = …`. `audit_logs_action_idx` narrows the scan to issued reports, but each lookup then scans every issued report's JSON. It grows linearly with every PDF ever issued, on a public endpoint. Add expression indexes on `(diff->>'code')` and `(diff->>'sha256')`, partial on `action = 'report.issued'`, in a migration.
- [low] An unauthenticated POST writes an audit row (`report.flagged`, L22-29) for any known code plus any hash. It is limited by `publicLimit` (20/min/IP), but one IP can still add about 28k audit rows a day against a child's id. Consider deduping one flag per code per day in Valkey.

#### verify/docs/index.md (12 lines)
- [low] L3 says issued documents "are found through `audit_logs_action_idx`". That index covers only the `action` filter, not the code or hash match.

---

### Summary table

| File | Lines | high | med | low | ok |
|---|---|---|---|---|---|
| exports/route | 14 | 0 | 0 | 0 | 1 |
| exports/controller | 17 | 0 | 0 | 0 | 1 |
| exports/validation | 16 | 0 | 0 | 2 | 0 |
| exports/service | 104 | 0 | 3 | 2 | 1 |
| exports/docs | 15 | 0 | 0 | 1 | 0 |
| learning/route | 46 | 0 | 0 | 0 | 1 |
| learning/controller | 40 | 0 | 0 | 0 | 1 |
| learning/validation | 61 | 0 | 1 | 2 | 0 |
| learning/constants | 34 | 0 | 0 | 0 | 1 |
| learning/exception | 19 | 0 | 0 | 0 | 1 |
| learning/utils | 125 | 0 | 1 | 3 | 0 |
| learning/service | 471 | 0 | 4 | 6 | 2 |
| learning/docs | 28 | 0 | 0 | 2 | 0 |
| lessons/route | 39 | 0 | 0 | 0 | 1 |
| lessons/controller | 38 | 0 | 0 | 0 | 1 |
| lessons/validation | 217 | 0 | 0 | 3 | 1 |
| lessons/constants | 102 | 0 | 0 | 1 | 0 |
| lessons/exception | 32 | 0 | 0 | 0 | 1 |
| lessons/utils | 54 | 0 | 0 | 2 | 0 |
| lessons/service | 372 | 0 | 2 | 4 | 1 |
| lessons/docs | 40 | 0 | 1 | 1 | 0 |
| remarks/route+controller+constants+exception | 63 | 0 | 0 | 0 | 4 |
| remarks/validation | 18 | 0 | 1 | 1 | 0 |
| remarks/utils | 10 | 0 | 0 | 2 | 0 |
| remarks/service | 162 | 0 | 0 | 6 | 1 |
| remarks/docs | 19 | 0 | 0 | 1 | 0 |
| reports/route+controller+validation+exception | 44 | 0 | 0 | 0 | 1 |
| reports/constants | 37 | 0 | 0 | 2 | 0 |
| reports/utils | 176 | 0 | 0 | 3 | 1 |
| reports/service | 80 | 0 | 3 | 2 | 0 |
| reports/docs | 15 | 0 | 0 | 0 | 1 |
| search (route, controller, validation, constants) | 14 | 0 | 0 | 0 | 1 |
| search/service | 50 | 0 | 0 | 3 | 1 |
| search/docs | 9 | 0 | 0 | 0 | 1 |
| showcase (route, controller, validation, constants, exception) | 50 | 0 | 0 | 2 | 0 |
| showcase/utils | 49 | 0 | 0 | 1 | 0 |
| showcase/service | 59 | 0 | 1 | 2 | 1 |
| showcase/docs | 20 | 0 | 0 | 0 | 1 |
| signup (route, controller, validation, exception, docs) | 42 | 0 | 0 | 0 | 2 |
| signup/service | 59 | 0 | 0 | 3 | 1 |
| users (route, controller, validation, constants, exception) | 118 | 0 | 0 | 2 | 0 |
| users/service | 232 | 0 | 1 | 3 | 1 |
| users/docs | 21 | 0 | 1 | 0 | 0 |
| verify (route, controller, validation, utils) | 43 | 0 | 0 | 0 | 2 |
| verify/service | 31 | 0 | 1 | 1 | 0 |
| verify/docs | 12 | 0 | 0 | 1 | 0 |
| **Total** | ~3,170 | **0** | **19** | **63** | — |

No high-severity finding: no cross-family read path, raw SQL, missing role guard or leaked sensitive field was found.

### Cache coverage (Valkey)
- Cached today: nothing in this slice. Valkey is used only as the export rate counter (`limitExports`) and, through middleware, as the rate limiter.
- Should be cached, with invalidation on write:
  1. `showcase/service published()`: public, every published lesson with content. Clear on lesson publish, archive or delete.
  2. `lessons/service currentOnly()` (all published slugs) and published `findLesson` by id (immutable once published). Same invalidation.
  3. `learning getLearner` and `bestScores`, per child: star sum, best per slug. Clear in `recordProgress` on completion. A rollup kept on write would be better and matches the dashboards rule.
  4. `verify issuedBy`: fix with an index first, not a cache.

### Cross-feature imports (route/v1/A → route/v1/B)
- exports → children/constants, assessments/constants, assessments/service, children/service
- learning → lessons/constants (validation, utils, service), assessments/constants, assessments/utils, lessons/utils
- lessons → backup/constants, backup/utils (and lessons/service is imported by change-requests/service and search/service)
- remarks → children/service, backup/utils
- reports → assessments/service, learning/service, remarks/service, lessons/constants
- search → children/service, lessons/service, users/service
- showcase → lessons/constants, learning/constants, lessons/utils
- signup → children/constants
- users → account/constants, account/utils, backup/utils

No import cycles were found inside the slice. `deletedMark` and `SOFT_DELETED` (backup) and `withDefaults`/`signAudio` loops (assessments) behave like common helpers and could move to `common-service`.

### Duplicate functions / blocks
| What | Locations | Lines |
|---|---|---|
| Rounds/pool count (rounds capped by pool, match boards) | `learning/utils:6-12` `stepsTotal`; `learning/utils:21-27` `maxStars`; `lessons/utils:5-14` `perPlay` | 7 + 7 + 10 |
| `content.player ?? 'story'` | `learning/service:92` `gamePlayer`; `lessons/service:110`; `lessons/utils:7` | 1 each |
| `avatarOf` (`metadata?.avatar ?? id`) | `remarks/utils:1`; `search/service:45`; `auth/service:41` | 1 each |
| `signAudio` over assessment items | `learning/service:279-280`; `assessments/service:169-170` | 2 + 2 |
| `Joi.object(pageQuery)` | `remarks/validation:4`, `lessons/validation:209`, `learning/validation:15`, `showcase/validation:20` (+ assessments:78, dashboard:4, backup:18) | 1 each; belongs in `common-service/http/validation` |
| `Joi.object({ id: uuid })` idParams | exports:16, lessons:185, remarks:7, users:12, learning:6 and :13 (identical twins in one file), reports:3 (+3 outside the slice: 10 total) | 1 each |
| `lessonParams` `{ id, lessonId }` | `learning/validation:8-11`; `reports/validation:5-8` | 4 + 4 |
| Strip " , part N: …" from a title | `showcase/utils:1` `skillOf`; `reports/utils:164` | 1 + 1 |
| Published lessons `findMany` | `showcase/service:15-19`; `lessons/service:63-66`; `signup/service:25-29` | 4-5 each |
| `ART_NAME` regex | `lessons/constants:98`; `common-service/reports/constants` `ART_NAME`; slug regex `lessons/validation:154` | 1 each |
| `CARD_COLOURS` (two shapes, one name) | `lessons/constants:35` (array); `reports/constants:13-22` (map) | 1 + 10 |
| Per-minute Valkey counter | `common-service/reports/service:41-51` `limitExports`; `src/middleware/rate-limit.js:6-18` `limit` | 11 + 13 |
| Remarks page size for reports | `reports/service:19` `page_size: 20`; `reports/constants:1` `MAX_REMARKS` | — |

### Dead or over-exported
None of these is dead code: each is used inside its own file and in tests. They are exported only so the tests can reach them, or for no reason.
- `reports/utils` `CARD_TIPS`: exported, used only in the same file, not in tests.
- `reports/service` `progressDocument`, `cardsDocument`: used only in the same file and in tests.
- `reports/utils` `cardWords`, `placePictures`, `rowPictures`: same file and tests.
- `showcase/utils` `exampleOf`: same file and tests.
- `lessons/service` `editedInAdmin`: only `scripts/lessons-sync.js` and tests use it (fine).
- `lessons/validation` `audio_key` field (L50): accepted but never read anywhere.

Untested utils (the rule asks for tests on pure helpers): learning `coverOf`, `firstStep`, `quizResult`, `unseenEvents`; lessons `stepCount`, `assignedSlugs`, `lessonView`, `checkOf`; remarks `avatarOf`, `remarkView`.

Endpoints without a scoping or role test: learning `GET /children/:id/assessments/:assessmentId` and `POST /children/:id/exit` (other parent); lessons `GET /:id/versions`, `PATCH /:id`, `POST /:id/publish`, `POST /:id/draft`, `DELETE /:id` (non-admin); remarks `POST /remarks/:id/seen` (non-admin); users `GET/PATCH/DELETE /:id`, `/erase`, `/deletion/decline` (non-admin).

### Top 10 fixes, ranked
1. **Cap stars at `maxStars(content)`** in `learning/service:393` and reject event `index >= steps_total`. Without the cap, a client can inflate stars, friends, badges and the `play_weeks` rollup by up to 500 per attempt. [med]
2. **Cache `showcase published()`** (public, unbounded full-content read) and the lessons `currentOnly()` and published-by-id reads in Valkey, cleared on publish, archive or delete. [med]
3. **Index `audit_logs (diff->>'code')` and `(diff->>'sha256')`**, partial on `action='report.issued'`, for `/verify`; and rate-dedupe `report.flagged` writes. [med]
4. **Call `limitExports` before building** progress and cards reports (`reports/service:74-79`), and stop `cardsDocument` from running the full `getLearner`. [med]
5. **Drop or whitelist `metadata` on remark create** (`remarks/validation:12`), so a mentor can't tag a real remark `demo: true` (deleted by `demo-remove.js`) or forge a `deleted` mark. [med]
6. **Compensate the Firebase user** in `users createUser` when the DB insert fails, or check the email first. [med]
7. **Keep the child star total and best-per-slug in a rollup or cache** cleared in `recordProgress`, so `getLearner` and `listShelf` stop aggregating every attempt on each child-mode load. Fold the duplicate `findLearner`/`bestScores` calls in `everyRow` loops. [med]
8. **De-duplicate `exports resultsWorkbook`**: one `findAssessment`, no audio signing, one `childResults` pass; and apply the 5,000-row cap there as the docs promise. [med]
9. **Fix the docs**: add `PATCH /lessons/:id/check`; fix the users POST response (`invite_link`, `invite_link_is_local`); add the `lessonLocked`, `onlyCurrentChecks` and `voiceUnavailable` errors; state the exports cap per endpoint; fix the verify index claim. [med/low]
10. **Merge `stepsTotal`, `maxStars` and `perPlay`** into one lessons util. Move the `pageOnly` and `idParams` Joi schemas into `common-service/http/validation`. Add the missing scoping tests (learning assessment detail and exit for another parent; lesson admin writes; remarks seen; users single-user routes). [low]

---

# Appendix D. App, file by file

Branch `review-all`, read-only. 139 non-test files, 14,600 lines, every file read. `bun run lint` (eslint + prettier --check) passes.
Bundle figures come from the existing `dist/` build (8 Dec 2026).

The brief's points 3 and 4 are adapted to the React app. They cover how each screen calls the API, whether every call goes through `src/services/api.js`, request waterfalls, refetches on every render, and lists loaded without `page_size`.

### Global checks (whole slice)

| Check | Result |
|---|---|
| Every API call goes through `services/api.js` (`api`, `download`, or `useResource`, which wraps `api`) | [ok] No `fetch(` anywhere else. |
| Refetch on every render | [ok] `useResource` keys on `JSON.stringify([path, query])`, so a fresh query object does not refetch. |
| Zero comments | [ok] None. `components/base/switch/switch.jsx:43,45` keep whitespace-only lines left by stripped comments (vendored BoardUI, outside prettier). |
| Child mode uses no BoardUI | [ok] eslint `no-restricted-imports` enforces it; none found. |
| Child mode imports | [ok] Only `components/child`, `components/shared/brand-mark`, `utils/cx`, `utils/levels`, `hooks/use-resource`, `services/api`, `services/retry` and `layout/learning-layout`. API paths are only `/learning/*` and `/children` (learn-start). |
| Mock or hardcoded records | [ok] None. Option lists mirror DB values. One duplicate: `views/public/start.jsx:10` repeats the level names from `utils/levels.js`. |
| Hand-drawn art (decision 2026-10-31) | [med] `views/shared/settings.jsx:41-65` `Cover` is a hand-drawn decorative SVG background. [low] `components/shared/brand-mark.jsx` is a hand-written SVG logo; it is the brand mark, but it is not recorded in `.notes/assets.md`. |
| Lists without `page_size` | [low] `/dashboard/charts` (configured-chart.jsx:91) is unpaged and its API has no `pageQuery`. `child-detail.jsx:243` loads `/lessons?page_size=100` as a lookup table (see that file). Every other list passes `page`/`page_size`. |

---

### services/

#### services/api.js (84)
- [ok] One request path: timeout, auth header, `204` handling, `fieldErrors`.
- [low] :11-18 `lastCall` and the `sessionEnded` handler are module-level mutable singletons. This is fine for one app, but `onSessionEnd` allows only one subscriber.
- [low] :3 `ApiError` is exported but never imported elsewhere. It only needs to be exported if callers `instanceof` it, and none do.

#### services/firebase.js (16)
- [ok]

#### services/retry.js (13)
- [ok] Has a test.

### hooks/

#### hooks/use-auth.jsx (112)
- [ok] Profile load, the Google link flow and the session end are correct.
- [low] :101 `value` memo depends on the whole `state`, so every consumer re-renders on any auth change. Acceptable.

#### hooks/use-resource.js (24)
- [ok] Keyed refetch and an `active` guard.
- [low] Fetches are never aborted on unmount or key change. The `active` flag drops the result, but the request still runs, for example while typing in PersonPicker or GlobalSearch. `AbortController` plus a `signal` option in `api()` would cut wasted requests.

#### hooks/use-page-params.js (47)
- [ok]

#### hooks/use-debounced.js (10)
- [ok]

#### hooks/use-session-timeout.js (33)
- [ok]

### utils/

#### utils/format.js (36)
- [ok] Single home for `formatDate`, `formatDateTime`, `initials`, `age` and `titleCase`, used everywhere. No other date formatting copies, except `dashboard.jsx:271`, which builds a one-off `Intl.DateTimeFormat` for the eyebrow; that is fine.

#### utils/levels.js (11)
- [ok] Duplicated by `views/public/start.jsx:10` (see Duplicates).

#### utils/cx.js (31)
- [low] :29-31 `sortCx` is an identity function. It only exists because the vendored BoardUI calls it.
- [low] `extendTailwindMerge` (tailwind-merge) sits in a 111 KB shared chunk (`cx-*.js`).

#### utils/directional-icon.js (19), utils/use-dismiss-on-outside-press.js (35)
- [ok] Used only by vendored base components. The latter is a hook living in `utils/` rather than `hooks/` (low).

### layout/

#### layout/work-layout/work-layout.jsx (229)
- [med] :99-103 The badges request fires twice on mount: `useResource` fetches once, then the `useEffect(() => reloadBadges(), [location.pathname])` runs on mount and bumps the version, which fetches again. It then refetches on every navigation. Skip the first effect run, or let the effect be the only trigger.
- [low] :126-147 The name/role/email block is written twice (a `Link` for staff and a `div` for parents, about 10 identical lines). Render the inner spans once and wrap them conditionally.
- [low] :178 `searchablePages(user.role)` builds a new array every render, which busts the `useMemo` inside GlobalSearch (`global-search.jsx:121`). Memoise it or build it at module level per role.
- [low] Eagerly imports `UserAvatar`, which pulls in the 171 KB dicebear chunk on every work page (see Bundle).

#### layout/work-layout/navigation.js (67)
- [ok] `ROLE_LABEL` is re-implemented inline at `settings.jsx:256`.

#### layout/learning-layout/learning-layout.jsx (122)
- [ok] Uses `/learning/children/:id` and `/exit`. Sheets and screen time are correct.

#### layout/learning-layout/preview-stage.jsx (54)
- [low] :15-21 Sets `#root.inert` directly. Fine, but a second stacked preview would un-inert early. Only one preview can be open, so this is acceptable.

#### layout/learning-layout/learning-error.jsx (25)
- [ok]

### routes.jsx (203), main.jsx (38)
- [ok] Every view is lazy (`page()`).
- [med] `main.jsx:1,28` loads `MotionConfig` (motion) eagerly, and `ToastProvider` loads notification.jsx, which uses motion's `AnimatePresence`. `DirectionProvider` loads react-aria's `I18nProvider`. All of this lands in the 470 KB entry chunk for every page, including landing and child mode.
- [low] `routes.jsx:45-49` `RequireRole` returns `NotFoundView` (correct UX). The API still enforces roles.

### components/base and components/foundations (vendored BoardUI, outside prettier)
- [ok] Only free BoardUI components.
- [low] Dead exports: `ButtonLink` (button.jsx:65), `IconLinkButton` (icon-button.jsx:29), `linkButtonStyles` (link-button.jsx:51), `MENU_ITEM_INTERACTIVE` (menu-styles.js:17), `TabPanel` (tabs.jsx:60), `ChevronRightSmall`, `ChevronUpDownSmall` and `ChevronSortDown` (chevrons.jsx:7-24). In `foundations/template-copy/template-copy.jsx`, `TemplateMenuProvider`, `useTemplateLanguageSelector` and `TemplateCopyProvider` are never mounted, so `useTemplateCopy()` (used only in `pagination.jsx:44,49`) always returns identity and `translateTemplateCopy` never runs. The whole file (63 lines) can be deleted along with the `localize(...)` wrapper in pagination.
- [low] `pagination/pagination.jsx:28-42` `useIsCompact` attaches its ResizeObserver in a `[]` effect. When the first render returned `null` (`totalPages <= 1`) and pages appear later, `ref.current` was null at mount and the observer never attaches, so the compact mode never engages.
- [low] `notification/notification.jsx` carries avatar, presence, actions, timestamp, `introDelay` and 10 viewport positions. Toast uses none of these, so about 60 lines are unused.

### components/shared/

#### api-calling components
| File | Call | Notes |
|---|---|---|
| charts/configured-chart.jsx | `/dashboard/charts`, then one `/dashboard/charts/:key` per chart | [med] Waterfall. The list resolves first, then N chart requests start, and the whole block only mounts after `/dashboard` resolves (dashboard.jsx:286). That makes three round-trips before a chart draws. Return the first page of each chart's data with the list, or start the list request in parallel with `/dashboard`. |
| person-picker.jsx:43 | `/users?role&status&page_size=10` | [low] Fires on mount even when the box is never opened. Each `PersonPicker` (each chart filter, ChildForm, MentorModal) costs one request at render. Gate it with `isOpen` or focus. |
| global-search.jsx:120 | `/search?q` | [ok] Debounced at 200 ms, with a two-character minimum. |
| export-button.jsx | `download()` | [ok] |

#### Per file
- brand-mark.jsx (20) [low] Hand-written SVG logo; see Global checks.
- charts/chart-panel.jsx (79) [ok]
- charts/chart-tooltip.jsx (43) [ok]
- charts/column-chart.jsx (128) [low] :63-75 the identical `show(...)` body is written for `onPointerEnter` and for `onFocus`; stacked-bars.jsx:20-40 does the same. Extract `const reveal = (event) => show(...)`.
- charts/legend.jsx, charts/scale.js [low] `compact` (scale.js:7) is never used.
- charts/stacked-bars.jsx (71) [low] The same enter/focus duplication as column-chart.
- child-picker.jsx (21) [ok] Its "Mentor X" subtitle format differs from global-search.jsx:51 ("Mentor: X") and dashboard.jsx:243.
- confirm-dialog.jsx (55) [ok] It is the reference implementation of the pending/error submit pattern that many other files copy.
- data-state.jsx, empty-state.jsx, form-alert.jsx, modal.jsx, page-header.jsx, panel.jsx, router-button.jsx, select-field.jsx, status-chip.jsx, toast.jsx [ok]
- kpi-tile.jsx (66) and stat-card.jsx (57) [low] The same component twice: label, icon, value and note, with an identical `to ? <Link> : <div>` branch (kpi 52-65, stat 43-56). Merge into one `StatCard` with an optional `tone` and `status` (about 25 lines).
- list-footer.jsx (53) [ok]
- picture-picker.jsx (71) [low] Imports `components/child/art.jsx` into work views. That is allowed, but it pulls the 78 KB art URL map. Its ComboBox shell (Group, Input, Popover, ListBox and the "N more" footer) duplicates person-picker.jsx:49-112 (about 30 lines).
- user-avatar.jsx (29) [med] `@dicebear/core` plus `@dicebear/styles/gaze.json` form a 171 KB chunk loaded eagerly by WorkLayout. Options: pre-generate the data URL server side, lazy-load the chunk, or show initials first.

### components/child/
- art.jsx (120) [low] Three eager `import.meta.glob` calls (233 OpenMoji files, 751 sprites and the scenes) build a 78 KB URL map, imported by child mode, landing, try and work views (GameThumb, PicturePicker). This is acceptable. `AVATARS` (:83) is exported but only used inside the file.
- child-icons.jsx (30) [ok] [low] Rule drift: CLAUDE.md says child-mode icons come from child-icons.jsx, yet `learn-home.jsx:81` (`ART.new`), `:108` (`ART.star`) and `play-session.jsx:171` (`ART.star`) read icon-like images straight from `ART`.
- chrome.jsx (64), game-thumb.jsx (48), read-along.jsx (27), scenery.jsx (23), scenes.js (176), sheets.jsx (209) [ok]. Every scene has at most three decor pieces, which complies.
- use-celebrate.js (88) [low] :10 the `pending` timer Set is module-global and shared by LearningLayout and PreviewStage instances, so a reset from one clears the other's timers. This is harmless today.
- use-screen-time.js (77) [ok] Its localStorage JSON try/catch duplicates `views/public/try.jsx:14-28`.
- use-voice.js (130) [ok] `estimateWords` is exported but only used internally.

### views/child/
- learn-start.jsx (54) [ok] `/children?status=active&page_size=12`. A parent with more than 12 children loses the rest (low).
- learn-home.jsx (435) [ok] Shelf and check-ins both paginated and run in parallel. Icons-from-ART drift is noted above.
- lesson-player.jsx (157) and assessment-player.jsx (91) [med, duplication] The `Player` and `*View` pairs are the same structure: a `start` callback posting `/learning/children/:id/attempts`, `useAttempt`, a `summarise`, `<PlaySession ... leaveLabel="My games">`, and a `PlayLoading` fallback (lesson-player 68-111 and 130-156; assessment-player 23-59 and 61-90). One `PlayerRoute({ resourcePath, attemptBody, cover, lines, plan, summarise })` saves about 40 lines.
- preview-player.jsx (76) [low] :9-16 `tally` repeats lesson-player.jsx:15-16 and :83-87 (the `scored` filter and the got/total count). :24 repeats the `lines` memo from lesson-player.jsx:70. Export one `summariseAnswers` (about 10 lines).
- play-session.jsx (496) [ok] Logic is correct. [low] `PAIRS_PER_BOARD` (:17) is duplicated in `views/shared/lesson-content.jsx:10`, and `content.player ?? 'story'` is repeated (:55, :68).
- reward-reveal.jsx (113), sets.js (11) [ok]
- games/use-round.js (105) [ok] `STREAK` is exported but only used internally.
- games/*.jsx [med, duplication] The click-to-answer handler is copy-pasted nine times:
  `if (!round.open) return; if (x !== answer) { shake(x); return round.wrong(x) } setPicked(x); round.right(el, x)` together with the class set `picked===x && right, shaking===x && shake, round.hint && round.open && x===answer && hint`.
  The copies are in balloons.jsx:27-43, choose.jsx:28-45, compare.jsx:28-45, pick.jsx:27-42, place.jsx:27-43, train.jsx:32-47, yesno.jsx:28-43, parts.jsx:32-48 (WordChoices) and, partly, shark.jsx:29-34 and 65-71. A `useChoice(round, answer)` returning `{ pick(choice, el, label), classFor(choice) }` saves about 90 lines.
- games/choose.jsx (55) and games/compare.jsx (55) [low] These differ only by the scale image and `page.labels`; merge them (about 40 lines).
- games/balloons.jsx:11-15 and games/shark.jsx:17-21 [low] Identical distractor `useMemo` (one extra versus two). Use `distractors(step, steps, n)`.
- games/say.jsx:15-32 and games/story.jsx:8-21 [low] They re-implement the intro, speak and `finish` flow of `use-round.js:43-67` (about 20 lines).
- games/card.jsx:9,11, games/place.jsx:8 and views/public/landing.jsx:22,44 [low] `bare()` and the `at-${layout.replace(/\s+/g,'-')}` spot-class helper are defined in three files.
- games/shark.jsx [low] `sharkSize` is exported but only used internally.
- games/index.js, bubbles.jsx, squish.jsx, why.jsx, match.jsx, words.js [ok]

### views/shared/

#### API usage by screen
| Screen | Requests | Notes |
|---|---|---|
| dashboard.jsx | `/dashboard`, then (after it resolves) `/dashboard/charts`, N chart requests, `/dashboard/follow-up` and `/children?page_size=6` | [med] Waterfall: children panels mount inside `DataState` gated on `/dashboard`. [med] **Parent**: `/dashboard` is fetched only to gate `<MyChildren />` (:306) and its data is never used, so the request is wasted. |
| child-detail.jsx | `/children/:id`, `/lessons?status=published&page_size=100` and the panels' own requests | [med] :243 loads up to 100 lessons for every role, including parents who cannot assign. It is used as a title lookup (:245-247) and for the assign modal, so titles fall back to the slug past 100. The child endpoint should return assigned lessons with title, id, player and tag. The assign modal should use a paged search. :245 also re-filters `status === 'published'` after asking the server for it. |
| assessment-results.jsx AssignPanel | `GET /children/:id` per picked child | [low, bug] :410-412 adds an extra request after the picker already had the row. There is no `.catch`, so an unhandled rejection fails silently. Two quick picks of the same child both pass the stale `children.some` check, so a duplicate `child_ids` is sent. Pass the item from `ChildPicker` instead. |
| settings.jsx | `/auth/me` again (the AuthContext already holds the user) and `/backup/settings` | [low] Needed for `stats`. Could be `/auth/me?stats`, or the stats could live in AuthContext. |
| lesson-detail.jsx, assessment-detail.jsx | resource, plus `useEffect(() => setData(resource.data))` (:460 / :137) | [low] Derived-state copy: an extra render and a stale window. Use `resource.data` with a local override. |
| all list screens | `page` and `page_size` passed | [ok] |

#### Per file
- account.jsx (132) [ok]
- assessment-builder.jsx (323) [low] :52-59 local page-slice object (copy 1 of 4). :226-231 the `move` splice helper and :284-303 the up/down/delete IconButton trio are duplicated in lesson-detail.jsx:126-132 and :240-259. :40-43 `answerOf` boolean to Yes/No is also re-written at assessment-results.jsx:183-189 and lesson-detail.jsx:40.
- assessment-detail.jsx (271) [med, duplication] See "Detail screens" under Duplicates. [low] :18 statically imports `preview-player.jsx`, so the 36 KB lesson-player and games chunk plus use-voice/confetti download with the page even if Preview is never clicked. Use `lazy()`. :29-36 local page-slice (copy 2).
- assessment-results.jsx (461) [low] :88-95 local page-slice (copy 3). :381-396 and other places use the submit boilerplate. AssignPanel bug as above.
- assessment-settings.jsx (140) [ok]
- assessments.jsx (219) [low] List-page scaffold, the submit boilerplate and the form-modal footer (see Duplicates). [low, bug] :98 `search` is initialised from `?q` once. When GlobalSearch "See all" navigates to `/assessments?q=other` while already on the page, the box and results do not update. `ChildrenView` fixed this with `key={q}` (children.jsx:39-41); lessons, assessments and people did not.
- change-requests.jsx (228) [ok] Status is in local state, page and size are in the URL. Uses the submit boilerplate.
- child-assessments.jsx (99) [ok] `page_size: 5`.
- child-detail.jsx (491) [low] MentorModal (53-109), LessonsModal (111-177) and PinModal (179-235) are three copies of the form-modal plus submit pattern. `SENSORY_LABELS` (:38-42) duplicates the labels of `SENSORY_OPTIONS` in child-form.jsx:13-27. `age()` is called twice per render (:287-288; also children.jsx:165-167 and dashboard.jsx:239-240).
- child-form.jsx (209) [low] `SensoryFields` is exported but only used internally. Form-modal pattern.
- children.jsx (215) [ok] The reference list page.
- dashboard.jsx (310) [med] See the table above. [low] The child row markup (Avatar, name, age or mentor subtitle) is repeated at :146-154 and :233-246, children.jsx:159-171 and child-detail.jsx:273-290.
- lesson-content.jsx (369) [low] :305-312 local page-slice (copy 4). `roundsLabel` is exported but only used internally. `playerOf` (:22) exists but other files re-inline `content.player ?? 'story'` (lesson-detail.jsx:98, :364, :557, assessment-builder.jsx:50, lesson-player.jsx:28, play-session.jsx:55, :68).
- lesson-detail.jsx (651) [med, duplication] See "Detail screens". StepEditor, RequestChangeModal and FlowPanel each carry their own submit boilerplate. [low] :33 static `preview-player` import (lazy-load it).
- lessons.jsx (298) [low] The same `?q` stale-search bug as assessments. List-page scaffold. Form-modal pattern (NewLessonModal).
- not-found.jsx, route-error.jsx [ok]
- remarks-panel.jsx (195) [ok] Submit boilerplate in Composer.
- settings.jsx (373) [med] :41-65 hand-drawn `Cover` SVG (rule violation). [low, bug] :275-283 `Security.send` has no `catch`, so a failed reset is an unhandled rejection with no message. [low, bug] :84 the AvatarPicker error is shown with `notify(failure.message)` in the default success style; pass `{ status: 'error' }`. [low] :256 re-implements `ROLE_LABEL`.

### views/admin/
- audit.jsx (132) [ok] `page_size` comes from the URL, default 50.
- backup.jsx (174) [ok] `/backup` (summary) and `/backup/:type` run in parallel. [low] :140 hardcoded `#c8483d`, also at verify.jsx:50 and :134; use a token.
- people.jsx (534) [low, bug] :299-305 `/people/mentor` and `/people/parent` share one component instance, so `search` and `deletion` state from one role leak into the other when switching in the sidebar. Use `key={role}`, as ChildrenView does. [low] InviteModal (54-158), EditModal (160-230) and DeclineModal (240-296) are three more form-modal plus submit copies (about 30 lines sharable).

### views/auth/
- login.jsx (141) [ok] [low] :34-61 `submit` and `google` share the same pending, error and finally scaffold.

### views/public/
- landing.jsx (280) [ok] `/showcase` and `/showcase/games?page_size` run in parallel. [low] :35-61 `Flashcard` re-implements the placement and row logic of `games/card.jsx` CardArt (13-43). :63-80 the game card markup duplicates try.jsx:86-110 (about 15 lines).
- legal.jsx (200), public-footer.jsx, public-header.jsx, welcome.jsx [ok]
- start.jsx (273) [low] :10 hardcoded `LEVELS` names duplicate `utils/levels.js`.
- try.jsx (142) [low] :14-28 duplicates the localStorage helpers in `use-screen-time.js:26-40`. It statically imports `preview-player`, which is acceptable because it needs it, but the import could wait until the first click.
- verify.jsx (150) [ok] Hardcoded hex tones (low).

---

### Summary table

Severity counts are findings per file (h / m / l). Files not listed are clean.

| File | Lines | h | m | l |
|---|---|---|---|---|
| main.jsx | 38 | 0 | 1 | 0 |
| routes.jsx | 203 | 0 | 0 | 1 |
| services/api.js | 84 | 0 | 0 | 2 |
| hooks/use-resource.js | 24 | 0 | 0 | 1 |
| hooks/use-auth.jsx | 112 | 0 | 0 | 1 |
| utils/cx.js | 31 | 0 | 0 | 2 |
| layout/work-layout/work-layout.jsx | 229 | 0 | 1 | 3 |
| layout/learning-layout/preview-stage.jsx | 54 | 0 | 0 | 1 |
| components/base/* (vendored) | ~900 | 0 | 0 | 3 |
| components/foundations/template-copy | 63 | 0 | 0 | 1 |
| components/shared/charts/configured-chart.jsx | 99 | 0 | 1 | 0 |
| components/shared/charts/column-chart, stacked-bars, scale | 209 | 0 | 0 | 3 |
| components/shared/person-picker.jsx | 115 | 0 | 0 | 1 |
| components/shared/picture-picker.jsx | 71 | 0 | 0 | 2 |
| components/shared/kpi-tile + stat-card | 123 | 0 | 0 | 1 |
| components/shared/user-avatar.jsx | 29 | 0 | 1 | 0 |
| components/shared/brand-mark.jsx | 20 | 0 | 0 | 1 |
| components/child/art.jsx | 120 | 0 | 0 | 2 |
| components/child/use-celebrate.js | 88 | 0 | 0 | 1 |
| views/child/lesson-player + assessment-player | 248 | 0 | 1 | 0 |
| views/child/preview-player.jsx | 76 | 0 | 0 | 1 |
| views/child/play-session.jsx | 496 | 0 | 0 | 1 |
| views/child/learn-home.jsx | 435 | 0 | 0 | 1 |
| views/child/learn-start.jsx | 54 | 0 | 0 | 1 |
| views/child/games/* | ~700 | 0 | 1 | 5 |
| views/shared/dashboard.jsx | 310 | 0 | 2 | 1 |
| views/shared/child-detail.jsx | 491 | 0 | 1 | 3 |
| views/shared/assessment-results.jsx | 461 | 0 | 0 | 3 |
| views/shared/assessment-detail.jsx | 271 | 0 | 1 | 3 |
| views/shared/lesson-detail.jsx | 651 | 0 | 1 | 3 |
| views/shared/assessment-builder.jsx | 323 | 0 | 0 | 3 |
| views/shared/lesson-content.jsx | 369 | 0 | 0 | 2 |
| views/shared/assessments.jsx | 219 | 0 | 0 | 2 |
| views/shared/lessons.jsx | 298 | 0 | 0 | 2 |
| views/shared/settings.jsx | 373 | 0 | 1 | 3 |
| views/shared/child-form.jsx | 209 | 0 | 0 | 1 |
| views/admin/people.jsx | 534 | 0 | 0 | 2 |
| views/admin/backup.jsx | 174 | 0 | 0 | 1 |
| views/auth/login.jsx | 141 | 0 | 0 | 1 |
| views/public/landing.jsx | 280 | 0 | 0 | 2 |
| views/public/try.jsx | 142 | 0 | 0 | 2 |
| views/public/start.jsx | 273 | 0 | 0 | 1 |
| **Total** | | **0** | **13** | **~68** |

There are no high-severity findings: no security holes, and every write goes through the API, which enforces scope.

### Duplicates (name, every location, lines removable)

| # | Duplicate | Locations | Lines saved (est.) |
|---|---|---|---|
| 1 | **Submit boilerplate** (`pending`/`error` state plus `try/catch/finally`) | 26 copies: lesson-detail.jsx:141,166,294,369; assessment-detail.jsx:73; settings.jsx:158,211,276; assessments.jsx:48; child-detail.jsx:59,126,186; assessment-results.jsx:381; remarks-panel.jsx:28; lessons.jsx:57; child-form.jsx:87; people.jsx:64,173,248; login.jsx:36,49; verify.jsx:79; welcome.jsx:24; export-button.jsx:19; confirm-dialog.jsx:19; sheets.jsx:97 | ~150 (a `useSubmit(fn)` hook returning `{ run, pending, error, errors }`) |
| 2 | **Form modal** (Modal plus Cancel/Submit footer, `form id`, `FormAlert` with `fieldErrors`) | assessments.jsx:39-90, lessons.jsx:46-116, lesson-detail.jsx:284-354, child-detail.jsx:53-109, 111-177, 179-235, child-form.jsx:120-207, people.jsx:54-158, 160-230, 240-296 | ~100 (`<FormModal title submitLabel pending onSubmit>`) |
| 3 | **List page scaffold** (PageHeader, Panel toolbar with search Input that resets the page, SelectField filters, ListFooter, DataState, Table or EmptyState, `status === 'all' ? undefined : status`) | children.jsx:43-215, lessons.jsx:134-298, assessments.jsx:92-219, people.jsx:298-478, audit.jsx:35-132, backup.jsx:35-174, assessment-results.jsx:221-370 | ~120 (`useListQuery` plus `<SearchInput>` and `<ListPanel>`) |
| 4 | **Game answer handler and class set** | balloons.jsx:27-43, choose.jsx:28-45, compare.jsx:28-45, pick.jsx:27-42, place.jsx:27-43, train.jsx:32-47, yesno.jsx:28-43, parts.jsx:32-48, shark.jsx:29-34,65-71 | ~90 (`useChoice`) |
| 5 | **Detail screens** (back link, header eyebrow/h1/StatusChip, "Created by X on D · Published T by Y", Play preview, Delete draft / Publish / Archive buttons, three ConfirmDialogs, `setData` effect, two-column grid) | lesson-detail.jsx:444-651 and assessment-detail.jsx:125-271; back link also child-detail.jsx:261-267 | ~90 |
| 6 | **Lesson and assessment players** | lesson-player.jsx:68-157, assessment-player.jsx:23-91 | ~40 |
| 7 | **choose vs compare game** | choose.jsx, compare.jsx | ~40 |
| 8 | **Combobox shell** | person-picker.jsx:49-112, picture-picker.jsx:23-69 | ~30 |
| 9 | **Reorder list** (move splice plus up/down/delete IconButtons) | assessment-builder.jsx:226-231,284-303; lesson-detail.jsx:126-132,240-259 | ~25 |
| 10 | **StatCard vs KpiTile** | stat-card.jsx:25-57, kpi-tile.jsx:25-66 | ~25 |
| 11 | **Local page slice** `{ items: list.slice(...), page, page_size, total, total_pages }` | assessment-builder.jsx:52-59, assessment-detail.jsx:29-36, assessment-results.jsx:88-95, lesson-content.jsx:305-312 | ~21 (`pageArray(list, page, size)`) |
| 12 | **Intro, speak, finish flow** | use-round.js:43-67, say.jsx:15-32, story.jsx:8-21 | ~20 |
| 13 | **Child row** (Avatar initials, name, age or mentor) | children.jsx:159-171, dashboard.jsx:146-154,233-246, child-detail.jsx:273-290; subtitle format also child-picker.jsx:6, global-search.jsx:49-54, assessment-results.jsx:309 | ~20 |
| 14 | **Public game card** | landing.jsx:63-80, try.jsx:86-110 | ~15 |
| 15 | **Back link** | child-detail.jsx:261-267, assessment-detail.jsx:147-153, lesson-detail.jsx:474-480 | ~14 |
| 16 | **Chart tooltip enter/focus handlers** | column-chart.jsx:63-75, stacked-bars.jsx:20-40 | ~14 |
| 17 | **localStorage JSON helpers** | use-screen-time.js:26-40, try.jsx:14-28 | ~10 |
| 18 | **Work layout account block** | work-layout.jsx:126-147 | ~10 |
| 19 | **Answer label** (boolean to Yes/No) | assessment-builder.jsx:40-43, assessment-results.jsx:183-189, lesson-detail.jsx:40, lesson-content.jsx:201-203 | ~8 |
| 20 | **Preview tally vs summarise** | preview-player.jsx:9-16, lesson-player.jsx:15-16,83-87 | ~8 |
| 21 | **Sensory labels** | child-detail.jsx:38-42, child-form.jsx:13-27 | ~6 |
| 22 | **Distractor memo** | balloons.jsx:11-15, shark.jsx:17-21 | ~5 |
| 23 | **Small helpers**: `content.player ?? 'story'`, `PAIRS_PER_BOARD`, `bare()`, `at-` spot class, `LEVELS` names, role label | lesson-content.jsx:22 vs 7 inline copies; play-session.jsx:17 / lesson-content.jsx:10; card.jsx:9 / landing.jsx:22; card.jsx:11 / place.jsx:8 / landing.jsx:44; start.jsx:10 / utils/levels.js; navigation.js:67 / settings.jsx:256 | ~15 |

**Total removable by sharing: about 880 lines**, roughly 6% of the slice. Items 1 to 5 account for about 550 of them.

### Dead exports

Exported but never imported anywhere in app.speechomania or api.speechomania. "Internal" means it is used in its own file, so only the `export` is dead.

- App code, fully unused: `compact` (components/shared/charts/scale.js:7).
- App code, internal only: `ApiError` (services/api.js:3); `avatarUrl` (user-avatar.jsx:9); `AVATARS` (child/art.jsx:83); `estimateWords` (use-voice.js:5); `roundsLabel` (lesson-content.jsx:24); `SensoryFields` (child-form.jsx:37); `ASSESSABLE_PLAYERS` (assessment-builder.jsx:23); `prizeOf` (play-session.jsx:32); `sharkSize` (games/shark.jsx:11); `STREAK` (games/use-round.js:3). Tests still import `nextTime`, `nudgeDue` and `deviceVoice`, so those stay.
- Vendored BoardUI, fully unused: `ButtonLink` (button.jsx:65), `IconLinkButton` (icon-button.jsx:29), `linkButtonStyles` (link-button.jsx:51), `MENU_ITEM_INTERACTIVE` (menu-styles.js:17), `TabPanel` (tabs.jsx:60), `ChevronRightSmall`, `ChevronUpDownSmall` and `ChevronSortDown` (chevrons.jsx), and `TemplateMenuProvider`, `useTemplateLanguageSelector`, `TemplateCopyProvider` and `translateTemplateCopy` (template-copy.jsx). The whole file is effectively dead.
- Vendored, internal only: `InputBase`, `TextareaBase`, `switchSizes`, `SwitchTrack`.
- Dead files: none. Every file is imported somewhere.

### Bundle impact (existing dist)

| Chunk | Size | Cause | Fix |
|---|---|---|---|
| index | 470 KB | firebase/auth, react-dom, router, plus `motion` (main.jsx MotionConfig and notification's AnimatePresence) and react-aria I18nProvider, on every route including landing and child mode | Lazy-mount ToastProvider's viewport; drop MotionConfig and set reduced motion per component; or accept it |
| user-avatar | 171 KB | `@dicebear/core` plus the gaze style JSON, eager in WorkLayout | Pre-render server side, cache the data URLs, or lazy-load with an initials fallback |
| cx | 111 KB | tailwind-merge with extended config (and shared react-aria parts) | Low priority |
| art | 78 KB | eager glob URL map of about 1,000 assets; also loaded by landing, try and work views | Acceptable; scenes could be split out |
| lesson-player, use-voice, preview-player | 36 + 14 KB plus CSS | statically imported by lesson-detail, assessment-detail and try | `lazy()` the preview on click |

### Top 10 fixes (ranked)

1. **`useSubmit` hook and `<FormModal>`** (duplicates 1 and 2). This removes about 250 lines across 26 sites and fixes the inconsistent error handling in the same change: settings `Security` has no catch, and AvatarPicker shows its error in success style.
2. **Dashboard waterfall and the wasted parent request.** Do not gate FollowUp, ConfiguredCharts and MyChildren on `/dashboard`. Skip `/dashboard` for parents. Ship chart data with `/dashboard/charts`, or start that request in parallel.
3. **`useChoice` for games, and merge choose and compare.** Removes about 130 lines across nine game files; each new game gets the behaviour for free.
4. **Shared detail-screen header and actions** for lesson-detail and assessment-detail (about 90 lines), plus `BackLink`. Also drop the `useEffect(setData)` copies.
5. **child-detail `/lessons?page_size=100` lookup.** Have `/children/:id` return the assigned lessons with title, id, player and tag. Use a paged picker in LessonsModal. This removes a capped, unbounded-style list and a request parents do not need.
6. **Lazy-load the dicebear avatar** (171 KB on every work page) and lazy-load `preview-player` in lesson-detail, assessment-detail and try.
7. **`useListQuery`, `SearchInput` and `ListPanel`** for the seven list screens (about 120 lines). Also fix the stale `?q` search state in lessons, assessments and people, and the role leak in people, with `key` resets.
8. **WorkLayout badges double fetch on mount**: one request per navigation instead of two at mount.
9. **AssignPanel**: take the label from `ChildPicker` instead of `GET /children/:id`. This removes a request, an unhandled rejection and a duplicate-id race.
10. **Delete dead code**: the template-copy file and its pagination wrapper, the unused BoardUI exports and `compact`. Replace the hand-drawn settings `Cover` with a downloaded asset or a flat token background, and record BrandMark in `.notes/assets.md`.

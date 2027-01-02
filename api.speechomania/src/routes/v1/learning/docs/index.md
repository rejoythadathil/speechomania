# learning

The API behind child mode. Parent only: the child has no login and plays inside the parent's session. Ownership is checked in the query (`children.parent_id`), so another parent's child is 404 and staff get 403.

| Method | Path | Input | Returns |
|---|---|---|---|
| GET | `/learning/children/:id` | | `{ id, display_name, sensory_settings, has_pin, stars, next, games_total, games_played, levels, badges, trophies, friends }`; `next` is the first game not played yet whose earlier part is done, in level order, as one item of the lessons list, or `null`; `levels` is `[{ level, total, played }]` for each VIBGYOR level that has assigned games, in `LESSON_LEVELS` order (`levelsOf`); `badges` lists the assigned games finished with at least `BADGE_SHARE` of their stars (`{ slug, title, player, cover }`), `trophies` lists only the assigned games that have won a `prize` (`trophy`, `medal` or `star`), in shelf order, both bounded by the child's assigned lessons; `friends` is `{ earned, next, stars_to_next, total }`, one animal from `FRIENDS` per `STARS_PER_FRIEND` stars |
| GET | `/learning/children/:id/lessons` | `page`, `page_size`, `q` (title search), `show` (`all`, `new`, `played`, `cards`, `games`), `level` (a `LESSON_LEVELS` colour) | page of the child's assigned published lessons matching the search and filters, easiest level first (`lessons.level_order`), then by title: `player`, `level`, `tag` (the lesson's own game label, or `null`), `contrast`, `step_count`, `cover` (a pick lesson's first two characters), `cover_url` (signed link to the first uploaded picture), `cover_art`, `max_stars`, `times_completed`, `best_stars`, `locked_after` (`{ slug, title }` of the earlier part still to finish, or `null`; a part 1 that is archived or unpublished never locks its part 2) |
| GET | `/learning/children/:id/lessons/:lessonId` | | lesson content with a signed `audio.url` on every voiced line and a signed `image_url` on every step with a picture, and `steps_total` |
| GET | `/learning/children/:id/assessments` | `page`, `page_size` | page of the child's assigned published assessments: `title`, `question_count`, `players`, `due_on`, `done`, `can_start`, and `score` (`{ score, max_score }` of the latest finished attempt) when `childSeesScore` (both `child_score` and `parent_score` are on) |
| GET | `/learning/children/:id/assessments/:assessmentId` | | the questions (`items`) with signed audio, and the play settings (`tries`, `hints`, `shuffle`, `child_score`, true only when `childSeesScore`) |
| POST | `/learning/children/:id/attempts` | `lesson_id` or `assessment_id` (exactly one) | new attempt pinned to that lesson version, or to the assessment; 409 when the assessment is finished and retakes are off; 403 when the lesson's earlier part (`after`) is assigned to the child, published, and not finished yet |
| PATCH | `/learning/attempts/:id` | `events` (max 50 per call), `steps_completed`, `completed` | the attempt; on completion the API sets the stars (lessons) or the score in `metadata.result` (assessments, returned as `result` when `childSeesScore`); a finished lesson also returns `reward: { new_best, new_badge, new_friend }` (`new_friend` is the animal name when this play crossed a 25-star step, else `null`), compared with earlier finished attempts of the same lesson. Safe to resend: events already saved (same `step`, `index`, `latency_ms`, `correct`, see `unseenEvents`) are dropped, and finishing an already finished attempt returns it again instead of 409. 404 when the child is no longer active or the assessment is no longer assigned and published; 409 when retakes are off and another attempt at the assessment is already finished |
| POST | `/learning/children/:id/exit` | `pin` | `{ ok: true }` when the PIN matches or none is set; after `PIN_TRIES` wrong PINs for a child, 429 for `PIN_WINDOW_SECONDS` (counted in Valkey, cleared by a right PIN) |

## Rules (`utils/index.js`, `constants/index.js`)
- `stepsTotal` (`common-service/lesson-play`): what one play shows, from `perPlay`: a story lesson one page per step; a pick, flashcard or game lesson plays `rounds` steps (a memory game plays `rounds` boards of three pairs), never more than it has. `maxStars` is the same count (1 for stories and flashcards).
- `starsFor`: one star per Show me page or game round (`play`) answered right on the first try; a finished story earns one.
- An attempt holds at most `MAX_EVENTS_PER_ATTEMPT` events. Event `step` is one of `EVENT_STEPS`. A game round the child skipped with Skip comes as `correct: false, wrongs: 0, skipped: true`: it earns no star and is not shown as a miss.
- Assessment events (`step: 'assess'`): only the first answer to each question is kept (`firstAnswers`), and later ones are ignored. The server sets `correct` by comparing `choice` with the question's answer (`answerOf`, `isRight`: the `word` for shark and balloons, `yes`/`no` for yes-or-no, else `answer`), whatever the client sent, and stores `first_try` (`correct` with no `wrongs`). Each event gets its `points` on arrival, then loses the data points the assessment does not collect (`keepCollected`). Assessment attempts never earn stars, so they never change stars or badges.
- Starting and finishing an attempt are audited.

## Completion pressure

Only completed PATCH requests enter the per-process FIFO in `service/completions.js`. Up to eight saves run at once, including bounded serialization retries. A third transaction attempt signals repeated contention and reduces admission to two without cancelling active saves. Each 64 successful saves without another contention signal restores one slot. Up to 512 more wait outside Prisma, leaving connections available for reads and incremental progress. These limits bound pending work, not latency. Excess requests receive 503 before any transaction begins. Resend the same attempt ID and events. Waiting work is in memory and is not an acknowledgement. Each transaction still checks ownership, status and prior completion. PostgreSQL remains responsible for correctness across processes.

## Errors (`exception/index.js`)
- `completionBusy` 503 (completion queue full, retry the same submission)
- `learnerNotFound`, `lessonNotFound`, `attemptNotFound`, `assessmentNotFound` 404
- `attemptFinished` 409 (progress on a finished attempt that is not a repeat of the finish), `alreadyDone` 409. Both carry `details: [{ field: 'attempt', message: 'finished' }]`, which tells the app to drop its saved copy. After any other 409 the app resends
- `tooManyEvents` 422 (permanent, so clients do not retry it)
- `lessonLocked` 403 (part 1 of this game is assigned and not finished yet)
- `pinLocked` 429
- `wrongPin` 400

Files: `route/index.js`, `controller/index.js`, `service/index.js`, `validation/index.js`, `constants/index.js`, `utils/index.js`, `exception/index.js`, `tests/index.test.js`.

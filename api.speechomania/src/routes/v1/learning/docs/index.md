# learning

The API behind child mode. Parent only: the child has no login and plays inside the parent's session. Ownership is checked in the query (`children.parent_id`), so another parent's child is 404 and staff get 403.

| Method | Path | Input | Returns |
|---|---|---|---|
| GET | `/learning/children/:id` | | `{ id, display_name, sensory_settings, has_pin, stars, games_total, games_played, levels, badges, trophies, friends }`; `levels` is `[{ level, total, played }]` for each VIBGYOR level that has assigned games, in `LESSON_LEVELS` order (`levelsOf`); `badges` lists the assigned games finished with at least `BADGE_SHARE` of their stars (`{ slug, title, player, cover }`), `trophies` lists only the assigned games that have won a `prize` (`trophy`, `medal` or `star`), in shelf order, both bounded by the child's assigned lessons; `friends` is `{ earned, next, stars_to_next, total }`, one animal from `FRIENDS` per `STARS_PER_FRIEND` stars |
| GET | `/learning/children/:id/lessons` | `page`, `page_size`, `q` (title search), `show` (`all`, `new`, `played`, `cards`, `games`), `level` (a `LESSON_LEVELS` colour) | page of the child's assigned published lessons matching the search and filters: `player`, `level`, `tag` (the lesson's own game label, or `null`), `contrast`, `step_count`, `cover` (a pick lesson's first two characters), `cover_url` (signed link to the first uploaded picture), `cover_art`, `max_stars`, `times_completed`, `best_stars`, `locked_after` (`{ slug, title }` of the earlier part still to finish, or `null`) |
| GET | `/learning/children/:id/lessons/:lessonId` | | lesson content with a signed `audio.url` on every voiced line and a signed `image_url` on every step with a picture, and `steps_total` |
| GET | `/learning/children/:id/assessments` | `page`, `page_size` | page of the child's assigned published assessments: `title`, `question_count`, `players`, `due_on`, `done`, `can_start`, and `score` when the assessment shows it to the child |
| GET | `/learning/children/:id/assessments/:assessmentId` | | the questions (`items`) with signed audio, and the play settings (`tries`, `hints`, `shuffle`, `child_score`) |
| POST | `/learning/children/:id/attempts` | `lesson_id` or `assessment_id` (exactly one) | new attempt pinned to that lesson version, or to the assessment; 409 when the assessment is finished and retakes are off; 403 when the lesson's earlier part (`after`) is assigned to the child and not finished yet |
| PATCH | `/learning/attempts/:id` | `events` (max 50 per call), `steps_completed`, `completed` | the attempt; on completion the API sets the stars (lessons) or the score in `metadata.result` (assessments, returned as `result` when the child may see it); a finished lesson also returns `reward: { new_best, new_badge, new_friend }` (`new_friend` is the animal name when this play crossed a 25-star step, else `null`), compared with earlier finished attempts of the same lesson. Safe to resend: events already saved (same `step`, `index`, `latency_ms`, `correct`, see `unseenEvents`) are dropped, and finishing an already finished attempt returns it again instead of 409 |
| POST | `/learning/children/:id/exit` | `pin` | `{ ok: true }` when the PIN matches or none is set |

## Rules (`utils/index.js`, `constants/index.js`)
- `stepsTotal`: a pick lesson has a Learn and a Show me page per step; a story lesson one page per step; a game plays `rounds` steps (a memory game plays `rounds` boards of three pairs), never more than it has.
- `starsFor`: one star per Show me page or game round (`play`) answered right on the first try; a finished story earns one.
- An attempt holds at most `MAX_EVENTS_PER_ATTEMPT` events. Event `step` is one of `EVENT_STEPS`. A game round the child skipped with Skip comes as `correct: false, wrongs: 0, skipped: true`: it earns no star and is not shown as a miss.
- Assessment events (`step: 'assess'`) get their `points` on arrival, then lose the data points the assessment does not collect (`keepCollected`). Assessment attempts never earn stars, so they never change stars or badges.
- Starting and finishing an attempt are audited.

## Errors (`exception/index.js`)
- `learnerNotFound`, `lessonNotFound`, `attemptNotFound`, `assessmentNotFound` 404
- `attemptFinished` 409 (progress on a finished attempt that is not a repeat of the finish), `tooManyEvents`, `alreadyDone` 409
- `wrongPin` 400

Files: `route/index.js`, `controller/index.js`, `service/index.js`, `validation/index.js`, `constants/index.js`, `utils/index.js`, `exception/index.js`, `tests/index.test.js`.

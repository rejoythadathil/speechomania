# lesson-play

Rules about how a lesson's content is played, shared by lessons, learning, assessments and children.

| File | Exports |
|---|---|
| `constants/index.js` | `PAIRS_PER_BOARD` (3), `DEFAULT_PLAYER` (`story`) |
| `utils/index.js` | `playerOf(content)`, `stepCount(content)`, `perPlay(content)` (activities in one play: a story plays all steps, match plays whole boards, others play `rounds` capped by the pool), `stepsTotal(content)` (steps the child goes through: a match board counts once) |

Tests: `tests/index.test.js`.

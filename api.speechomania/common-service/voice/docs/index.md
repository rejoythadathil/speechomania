# voice

Text to speech with ElevenLabs, with word timings for read-along. Each line becomes `library/voices/<voice id>/<model>/<hash>.mp3` plus a `.json` beside it (duration, word timings, text, voice, model, settings and `recorded_at`) in the media bucket. The hash covers voice, model, settings and text, so a line is generated once and reused forever. Recordings from before 2026-12-11 were at `audio/<hash>`; `storedSpeech` still finds them there, so nothing is recorded again before `bun run audio:relocate` moves them.

| File | Exports |
|---|---|
| `service/index.js` | `voiceReady`, `audioKey(text)`, `storedSpeech(text)` → the stored recording or `null` (never calls ElevenLabs), `speechFor(text)` → `{ key, duration, words, generated }`, `creditsUsed()` (this month's credits from `voice.generated` audit entries), `checkBudget(text, limit)` |
| `utils/index.js` | `audioHash(text, voice)`, `audioBase(text, { voiceId, model, style })` (the library path), `legacyAudioBase` (the old `audio/` path), `relocationPlan(content, voice)` (every old key in stored content → its library path; a line whose hash doesn't match the configured voice and any style goes under `library/voices/unknown/unknown/`), `relocateContent(content, moves)`, `wordTimings(text, alignment)`, `lessonLines(content)` (every spoken line in lesson content), `estimateCredits(text)` (half a credit a character, rounded up), `monthStart`, `creditsOf` |
| `constants/index.js` | `VOICE_SETTINGS` (lively, 0.95× speed), `VOICE_STYLES` and `settingsFor(style)` (a lesson's `voice`, e.g. `lively` for the yes/no lessons; the style is part of the audio key, so the default keeps every existing recording), ElevenLabs URL and output format, audio folder |
| `exception/index.js` | `HttpError`s: `voiceNotConfigured()` 503, `voiceFailed(status, text)` 503, `voiceBudgetSpent(used, limit, needed)` 429 |

## Monthly budget
Every new recording first checks the month's spend against `VOICE_MONTHLY_CREDITS` (default 25,000, below the account's 30,000 limit) using a high estimate, and refuses before calling ElevenLabs if the line would pass it. After each recording the real cost from ElevenLabs' `character-cost` header is written as a `voice.generated` audit entry, so the count survives restarts. The count is per database: generate voice on one machine (local) and carry recordings with `audio:export` / `audio:import`, so one count covers the account. `bun run voice:budget` shows this month's spend and what each unrecorded lesson would cost.

Config: `ELEVENLABS_API_KEY`, `VOICE_MONTHLY_CREDITS`, `ELEVENLABS_VOICE_ID` (default Jessica, a young American woman), `ELEVENLABS_MODEL`, plus the S3 settings.

Used by `scripts/lesson-audio.js` (`bun run audio <slug>`), which writes audio into a lesson draft; `scripts/audio-export.js` and `scripts/audio-import.js` (`bun run audio:export|audio:import <folder>`), which carry recordings from one bucket to another (both layouts, each file at its own path); `scripts/audio-relocate.js` (`bun run audio:relocate [--apply]`), which moves old recordings into the library and points every lesson and assessment row at them; `bun run lessons:sync --voice`, which attaches stored recordings without generating any; and by the `learning` feature, which signs the URLs.

Tests: `tests/index.test.js` (timings, hashing, line collection; with voice configured, a stored line is reused without calling ElevenLabs).

- `bun run audio:shrink` re-encodes stored recordings above 72 kbps to mono 64 kbps under the same key (dry run by default; `--apply --keep <folder>` saves each original first; a file whose length would change by more than 60 ms is skipped). New lines are requested as `mp3_44100_64`. Keys are unchanged because they hash voice, model, settings and text, not the format.

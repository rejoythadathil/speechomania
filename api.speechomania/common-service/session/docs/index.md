# session

Sign-in sessions end on their own. A session is one Firebase sign-in: the user's `uid` plus the token's `auth_time`, which stays the same when the client refreshes its ID token.

- **Idle:** no API request for `SESSION_IDLE_MINUTES` (default 30) ends it. Every request through `requireAuth` calls `touchSession`, which keeps `session:<uid>:<auth_time>` in Valkey for that many minutes.
- **Maximum length:** `SESSION_MAX_HOURS` (default 12) after sign-in it ends however active the user is; for admins `ADMIN_SESSION_MAX_HOURS` (default 8). This needs no store: it reads `auth_time`, and the admin limit is checked once the user's role is loaded.
- **Sign out:** `POST /v1/auth/logout` marks the session `ended`, so that token is refused at once even though Firebase would still accept it. Other devices of the same person stay signed in.
- An ended session gets 401 with details `[{ field: 'session', message: 'expired' }]`; the app signs out and shows the message.
- If Valkey is down the idle check is skipped and logged; the maximum length still applies.

| File | Exports |
|---|---|
| `service/index.js` | `touchSession(uid, signedInAt, now, starting)` (`starting` is set by signup: a session not yet seen counts as open, so a family that waited on the welcome form is not signed out right after signing up), `endSession(uid, signedInAt)`, `sessionInfo(signedInAt, role)` (`idle_minutes`, `expires_at` for that role), `roleExpired(role, signedInAt, now)` |
| `utils/index.js` | `sessionExpired({ signedInAt, now, mark, idleMinutes, maxHours })`, `expiresAt` |
| `constants/index.js` | key prefix and the `active`/`ended` marks |

Tests: `tests/index.test.js` (the rules, idle expiry in Valkey, sign out ends the token).

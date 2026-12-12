# cache

`valkey`, a `Bun.RedisClient` on `VALKEY_URL`. Used for rate limiting and sign-in sessions (`common-service/session`), and for queues later. Lesson media is never cached here (the CDN does that).

`countThisMinute(name)` counts calls in the current minute under `<name>:<minute>`; the key is created with a 60-second expiry before it is incremented, so it always expires. If Valkey is down it logs a warning and returns 0 (the caller lets the request through). Used by the rate limiter and the export limit.

No constants, exceptions or utils.

Tests: `tests/index.test.js` (set, read, expire, delete; the per-minute counter).

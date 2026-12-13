# otp

One-time codes (6 digits) for a purpose and a person, for example `sign_in` or `email_change` for an email address. Built and tested, not yet called by any feature or endpoint. Sending the code is the caller's job (for example the `otp-code` mail template on the mail branch).

- Setting: `OTP_SECRET` (at least 32 characters). Without it every call refuses with `otpNotConfigured` (503).
- A code lives `OTP_TTL_SECONDS` (10 minutes) in Valkey, stored only as an HMAC of purpose, person and code, so a Valkey copy does not reveal codes. Keys use an HMAC of purpose and person, so no email address is stored either.
- A new code for the same purpose and person waits `OTP_RESEND_SECONDS` (60); asking again sooner is `otpTooSoon` (429, says how long). A new code replaces the old one and resets the tries.
- `OTP_MAX_TRIES` (5) wrong tries lock the code (`otpLocked`, 429) and delete it. A right code works once: it is deleted on use, and of two checks at the same moment only one succeeds.
- The person is matched case-insensitively and trimmed; spaces in the typed code are ignored.

| File | Exports |
|---|---|
| `service/index.js` | `issueOtp({ purpose, subject }, { secret })` → `{ code, expires_in, resend_in }`; `verifyOtp({ purpose, subject, code }, { secret })` → `true` or throws. `secret` defaults to `OTP_SECRET` |
| `utils/index.js` | `makeCode`, `normalSubject`, `cleanCode`, `codeHash`, `otpKeys`, `sameHash` (constant-time compare) |
| `constants/index.js` | `OTP_DIGITS`, `OTP_TTL_SECONDS`, `OTP_MAX_TRIES`, `OTP_RESEND_SECONDS`, `OTP_PREFIX`, `OTP_PURPOSE` (lowercase letters and `_`) |
| `exception/index.js` | `otpNotConfigured` 503, `otpTooSoon` 429, `otpExpired` 400, `otpWrong` 400 (tries left), `otpLocked` 429, `badOtpPurpose` |

Tests: `tests/index.test.js` (code shape, hidden keys, one use, case-insensitive person, tries and lock, resend wait, purposes kept apart, missing secret).

When it is wired to an endpoint, put that endpoint behind the public rate limit as well, so one address cannot cycle through many people.

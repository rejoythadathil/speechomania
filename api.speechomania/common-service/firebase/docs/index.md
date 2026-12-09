# firebase

Firebase Authentication through `firebase-admin`. Local and tests use the Auth emulator (`FIREBASE_AUTH_EMULATOR_HOST`, `demo-` project); prod uses application default credentials.

| File | Exports |
|---|---|
| `service/index.js` | `verifyToken(token, checkRevoked)`, `createAuthUser({ email, fullName })` (returns the existing uid if the email is taken), `inviteLink(email)`, `setAuthUserDisabled(uid, disabled)` |
| `constants/index.js` | Firebase error codes: `EMAIL_EXISTS`, `USER_NOT_FOUND`, `USER_DISABLED`, `ARGUMENT_ERROR`, `TOKEN_ERRORS`, and `TOKEN_NAME` |
| `utils/index.js` | `isTokenProblem(error)`: true for an expired, revoked, malformed or orphaned token; false for infrastructure failures such as not fetching Google's public keys |
| `exception/index.js` | `authUnavailable` 503: the token could not be checked (network, key fetch); the client keeps its session |

Roles never come from Firebase: `src/middleware/auth.js` loads the user from Postgres after verifying the token.

`requireAuth` answers 401 only for token problems and 503 for anything else. `requireNewGoogle` (signup) verifies with `checkRevoked`, so an erased account's cached token is refused (401) and a removed one gets 403 `account/inactive`.

Tests: `tests/index.test.js` (idempotent create, bad token rejected, token problems told apart from key-fetch failures).

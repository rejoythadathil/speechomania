# doctor

Checks you run by hand to answer a question about the code or the data: "which endpoints exist", "does the rollup match the plays", "why can't this child open that lesson". They are the only place for such scripts. App code never imports from here.

Run from `api.speechomania`: `bun doctor/<check>.js [arguments]`. They use the same `.env` as the API.

| Check | Answers | Reads |
|---|---|---|
| `endpoints.js` | Every route the API serves, method and path, from Hono's own route table (`/health` included) | code only |
| `tables.js` | Rows per table, and whether the `play_weeks` rollup matches the completed lesson plays | database |
| `child.js <child id>` | A child's status, mentor, assigned lessons (and whether each is published), assessments and attempts by status | database |

## Rules
1. **Read-only.** A check never writes, deletes or calls an outside service. A repair is a script in `scripts/` with a dry run by default, `serial()` and an audit row, reviewed like app code.
2. **No personal data and no secrets in the output.** Print ids, slugs, statuses and counts. Never names, emails, phone numbers, PINs, tokens, keys or `.env` values.
3. **Local first.** Run against the local database. On prod, only when a problem needs it, from the Droplet, and say so in the incident notes.
4. **One question per file**, named for what it answers (`child.js`, not `debug2.js`), and added to the table above. Same code rules as the API: Prisma only, no raw SQL, no comments, Prettier.
5. **Throwaway work stays out of the repo.** A one-off query goes in `doctor/out/` (ignored by git) or the system temp folder and is deleted when the question is answered. When the same question comes up twice, turn it into a check here.
6. **Output files** (exports, logs, screenshots, browser-automation traces) go in `doctor/out/`, never next to app code. The repo's `.playwright-mcp/` folder is ignored for the same reason; clear it after a browser session.
7. **No new dependencies** for a check.

# csp-reports

Where browsers send Content-Security-Policy violation reports (`report-uri /v1/csp-reports` in the nginx policy).

| Method | Path | Auth | Body | Answer |
|---|---|---|---|---|
| POST | `/v1/csp-reports` | none, public rate limit (20 a minute per address) | a `report-uri` report (`{"csp-report": …}`) or a Reporting API list; at most 8 KB | 204 |

Each report is logged at `warn` as `content security policy violation` with `csp: { directive, blocked, page, source, line, enforced }`. Query strings are dropped from addresses and only the path of the page is kept, so a report never logs search text or ids from a query.

The stricter policy runs report-only first. Read the reports in the API logs (Dozzle, filter `content security policy`); once a week passes with none that come from the app itself, the report-only policy becomes the enforced one.

Tests: `tests/index.test.js` (both report formats, trimming, a public 204, the size limit).

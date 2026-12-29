# Security (built in from the start)
- **Role and ownership checks (the biggest risk):**
  - `rbac.js` middleware checks the role on every route.
  - Ownership is enforced inside the query, not only in the UI: a mentor's queries filter by `children.mentor_id`, and a parent's queries filter by `children.parent_id`.
  - Every role/ownership rule has a test that tries to read another user's child and expects a 403.
- **Auth:**
  - Verify the Firebase ID token on every request (firebase-admin) and check revocation on sensitive actions.
  - Middleware loads the user and role from Postgres.
- **Input:**
  - Joi on every route.
  - Rate limiting on auth and on expensive endpoints (report generation, audio generation). Every `/v1` request shares `RATE_LIMIT_PER_MINUTE` per IP; the public `/signup` and `/verify` also get `PUBLIC_RATE_LIMIT_PER_MINUTE` (20).
  - Strict CORS and a CSP header.
- **EJS:** only `<%= %>` (escaped) for any user-entered data, such as remarks and names. `<%- %>` is allowed only for trusted partials.
- **Secrets:**
  - The ElevenLabs, Firebase admin and S3 keys live only on the server.
  - `.env` is never committed (gitleaks in pre-commit).
  - Production secrets are stored outside the repo.
- **Audit log:** append-only record of who created, changed, deleted or viewed child records, remarks, assignments and lessons.
- **Children's data:** child records are personal data about minors and include health information (diagnosis). Access is need-to-know only.

# Compliance
Speechomania operates in India, so the Digital Personal Data Protection Act 2023 applies:
- Verifiable parental consent before any child data is stored. Consent is recorded with timestamp and version.
- No behavioural tracking, profiling or targeted ads on children.
- Parents can export their child's data and request erasure.
- Deleted children are kept (owner's decision, 2026-12-29) and removed only when the parent asks for erasure. The Act expects data to be erased once its purpose is over, so confirm this with a lawyer before real families join.
- Confirm with Speechomania whether they also serve users outside India (GDPR/COPPA would then apply).

**Recorded voices are public** (2026-12-12): anyone can read `asset/voices/*` in the bucket without a signature. Each voice is saved as public (`saveFile`); locally a bucket policy does it (`ensureMediaBucket`). They are the lesson sentences read aloud, already played to anonymous visitors on the free games; they hold no personal data, and a file name is a hash of voice, model, settings and text, so names can't be guessed or listed. Listing, writing and deleting stay refused, and everything else in the bucket is private: photos need a signed URL, and the API can only sign paths under `asset/`, never backups. Spaces keys cover a whole bucket, so the API's key could also delete the database backups in it; a separate bucket and key for `backup/` would close that.

**Security headers** (nginx `snippets/security-headers.conf` and `hsts.conf`, the API's Hono `secureHeaders`):
- Every response: HSTS (1 year, subdomains).
- App pages, assets and media: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy` with camera, microphone, geolocation, payment, USB and browsing-topics off. The app page also sends its CSP, a stricter `Content-Security-Policy-Report-Only` that reports to `/v1/csp-reports` (see `decisions.md`), and `Cross-Origin-Opener-Policy: same-origin-allow-popups`. Assets and media send `Cross-Origin-Resource-Policy: same-origin`.
- API: Hono's set, with `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, COOP and CORP `same-origin`, and `Cache-Control: no-store` on every response.


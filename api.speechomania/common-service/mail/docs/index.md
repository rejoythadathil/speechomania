# mail

Transactional email: EJS templates rendered to HTML and plain text, sent over SMTP. Built and tested, not yet called by any feature.

- Settings: `SMTP_URL` (`smtps://host:465` or `smtp://host:587`), `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` (falls back to `SMTP_USER`), the same names the server's alert emails use. Without `SMTP_URL`, `mailer` is `null` and `sendMail` refuses with `mailNotConfigured` (503).
- Templates live in `templates/`: `<name>.html.ejs` (the body, wrapped in `layout.html.ejs`) and `<name>.text.ejs` (wrapped with `layout.text.ejs`). HTML escapes data (`<%= %>`); plain text writes it as is (`<%- %>`). Inline styles and a table layout, so they render in Gmail and Outlook.
- A new template needs both files and an entry in `TEMPLATES` (`constants/index.js`) with its subject and required fields.

| Template | Data | Subject |
|---|---|---|
| `otp-code` | `code`, `minutes`, optional `name` | Your Speechomania code |
| `invite` | `name`, `role` (as words, e.g. "a mentor"), `link` | You are invited to Speechomania |
| `welcome` | `name`, `link`, optional `child_name` | Welcome to Speechomania |
| `deletion-requested` | `name` | We got your request to delete your account |
| `deletion-declined` | `name`, `reason` | About your request to delete your account |

| File | Exports |
|---|---|
| `service/index.js` | `mailer` (nodemailer SMTP transport or `null`), `renderMail(name, data)` → `{ subject, html, text }`, `sendMail({ to, template, data }, transport = mailer)` → `{ message_id }` |
| `utils/index.js` | `smtpOptions(config)`, `fromAddress(config)`, `missingFields(data, needs)` |
| `constants/index.js` | `FROM_NAME`, `BRAND` colours, `TEMPLATES` |
| `exception/index.js` | `mailNotConfigured()` 503, `unknownMailTemplate(name)`, `missingMailData(name, fields)` |

Tests: `tests/index.test.js` (every template renders, escaping, required data, sending through nodemailer's JSON transport, SMTP settings).

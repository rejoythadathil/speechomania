# dashboard

Role-aware counts built around "which child needs attention today".

| Method | Path | Roles | Input | Returns |
|---|---|---|---|---|
| GET | `/dashboard` | all | | admin and mentor: KPIs (including `learning_this_week`, active children who finished a game this week, read from the `play_weeks` rollup) and caseload; parent: their summary. Charts come from `/dashboard/charts` (see the charts module) |
| GET | `/dashboard/badges` | all | | sidebar counts `{ '/children': n, '/change-requests': n }`, plus `'/people/parent'` (pending deletion requests) for admins; empty for parents |
| GET | `/dashboard/family` | parent | `page`, `page_size` | page of the parent's active children: `id`, `display_name`, `date_of_birth`, `photo_url`, `mentor_name`, `lessons` (how many are assigned), `plays`, `stars`, `plays_this_week`, `stars_this_week`. Read from the `play_weeks` rollup; the week follows the child's time zone |
| GET | `/dashboard/follow-up` | admin, mentor | `page`, `page_size` | page of children needing follow-up, most urgent first |

## Rules (`utils/index.js`, `constants/index.js`)
- Reasons: `no_mentor`, `no_recent_remark` / `never_remarked` (no remark for `STALE_DAYS` = 14 days), `no_lessons`.
- The latest remark time comes from `children.last_remark_at`, kept by the remarks service on write, delete and restore, so these rows never group the remarks table.
- Ranking: no mentor first, then no lessons, then the longest silence (`FOLLOW_UP_WEIGHT`).
- Caseload: per mentor, children with a recent remark vs overdue.
- Mentors only see their own children, remarks and requests.

Files: `route/index.js`, `controller/index.js`, `service/index.js` (paging from `common-service/http/validation`), `constants/index.js`, `utils/index.js`, `tests/index.test.js`.

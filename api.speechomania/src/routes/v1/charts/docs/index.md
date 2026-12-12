# charts

Dashboard charts, built from rows in `dashboard_charts`. The config decides which charts exist, who sees them, which filters they take and how they read; the code only holds the named sources (query templates). Mounted at `/dashboard/charts`.

| Method | Path | Roles | Input | Returns |
|---|---|---|---|---|
| GET | `/dashboard/charts` | admin, mentor | | `{ items: [{ key, title, description, filters }] }` for the viewer's role, in `position` order. `filters` are resolved on the server: `period` and `level` as `select` with options, `mentor` as a `person` picker (only for the roles the config names) |
| GET | `/dashboard/charts/:key` | admin, mentor | `period`, `level`, `mentor` as the config allows | ready to draw: `title`, `description`, `headline { value, text }`, `series` (chart colours), `rows [{ key, label, detail, values }]`, `table { columns, rows }`, `unit`, `height`, `filters` applied |

## Config (`dashboard_charts`)
- `key`, `title`, `description` (may use `{period}`), `source` (one of `SOURCES`), `roles`, `position`, `status` (`active` or `hidden`), `cache_seconds`.
- `series`: `[{ key, label, color, chart }]`; every series is a table column, the ones with `chart: true` are drawn.
- `filters`: `period { options, default }`, `level { default }`, `mentor { roles }`. A filter not in the config, or not allowed for the role, is a 400.
- `metadata`: `headline { value, text }` and `detail` templates (`{last.children}`, `{children}`, `{shared_percent}`...), `unit`, `height`.
- A row that fails `chartConfig` (validation) is left out and logged, never shown half-built. Changing a row (and its `updated_at`) takes effect on the next request.

## Sources (`service/index.js`)
- `plays_by_week`: reads the `play_weeks` rollup (see `common-service/rollup`), grouped by week; children are rows, games are the sum of plays. Only active children are counted, like `{children}`. Never reads `attempts`.
- `remarks_by_week`: counts remarks per week, shared and internal.

## Scope and cache
- Mentors only count their own children and remarks; admins may filter by mentor.
- Results are cached in Valkey for `cache_seconds` under the chart, the scope (each mentor, or all for admins), the filters and the config version. Only one request per process rebuilds a missing entry.

## Errors (`exception/index.js`)
- `chartNotFound` 404 (no chart with that key for this role)

Files: `route/index.js`, `controller/index.js`, `service/index.js`, `validation/index.js`, `constants/index.js`, `exception/index.js`, `utils/index.js`, `tests/index.test.js`.

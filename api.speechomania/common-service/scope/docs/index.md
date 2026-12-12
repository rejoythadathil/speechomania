# scope

The ownership rules every query adds to its `where` clause, in one place so features cannot drift.

| File | Exports |
|---|---|
| `utils/index.js` | `childScope(user)`: admin `{}`, mentor `{ mentor_id }`, parent `{ parent_id }`. `requestScope(user)`: admin `{}`, anyone else `{ requested_by }` |

Tests: `tests/index.test.js`.

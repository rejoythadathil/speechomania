# rollup

`play_weeks` holds finished lesson plays counted per child, per week and per lesson level, plus an `all` row per child and week. Dashboard charts read it instead of counting `attempts`, so a chart costs the same however many plays exist.

- Weeks start on Monday in the child's own time zone (`children.timezone`, `Asia/Kolkata` by default): a play at 9 pm on Sunday in New York counts in that Sunday's week. `weekKey(date, zone)` without a zone uses `DEFAULT_TIMEZONE` (`db/constants`), which is also what charts use for "now" and for remarks. Changing a child's zone leaves their past weeks where they were; a rebuild moves them.
- `recordPlay(tx, { childId, timezone, completedAt, stars, content })`: called inside the transaction that marks a lesson attempt completed (`learning/service`); adds 1 play and the stars to the level row and the `all` row. Assessment attempts are not counted.
- `rebuildRollup()`: recalculates every row from `attempts` in one `Serializable` transaction (`serial` with a 120 s timeout): it reads and rewrites in one snapshot, and a play finished meanwhile makes it start again instead of being lost. `bun run rollup:rebuild` runs it; `--if-empty` only fills an empty table. The deploy's migrate step runs `rollup:rebuild --if-empty`, so the first release fills it once. The seed rebuilds it after writing plays. Run a full rebuild at a quiet time if numbers ever look off.
- Rows are deleted with their child (`ON DELETE CASCADE`), so erasure and the Backup purge keep it right.
- Counting children: one row per child, week and level, so the number of rows in a week is the number of children who played.

Files: `service/index.js`, `utils/index.js`, `constants/index.js`, `tests/index.test.js`.

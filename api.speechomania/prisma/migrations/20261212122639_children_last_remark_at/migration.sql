ALTER TABLE "children" ADD COLUMN     "last_remark_at" TIMESTAMPTZ(6);

UPDATE "children" AS c
SET "last_remark_at" = r.latest
FROM (
  SELECT "child_id", max("created_at") AS latest
  FROM "remarks"
  WHERE "deleted_at" IS NULL
  GROUP BY "child_id"
) AS r
WHERE r."child_id" = c."id";

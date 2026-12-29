UPDATE "lessons"
SET "content" = replace("content"::text, '"library/voices/', '"asset/voices/')::jsonb
WHERE "content"::text LIKE '%"library/voices/%';

UPDATE "assessments"
SET "items" = replace("items"::text, '"library/voices/', '"asset/voices/')::jsonb
WHERE "items"::text LIKE '%"library/voices/%';

UPDATE "children"
SET "avatar_key" = 'asset/' || "avatar_key"
WHERE "avatar_key" LIKE 'children/%';

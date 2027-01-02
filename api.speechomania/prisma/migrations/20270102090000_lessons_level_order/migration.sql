ALTER TABLE "lessons"
ADD COLUMN "level_order" INTEGER GENERATED ALWAYS AS (
  array_position(
    ARRAY['violet', 'indigo', 'blue', 'green', 'yellow', 'orange', 'red'],
    "content" ->> 'level'
  )
) STORED;

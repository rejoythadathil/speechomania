CREATE TABLE "play_weeks" (
    "child_id" UUID NOT NULL,
    "week" DATE NOT NULL,
    "level" TEXT NOT NULL,
    "plays" INTEGER NOT NULL DEFAULT 0,
    "stars" INTEGER NOT NULL DEFAULT 0,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "play_weeks_pkey" PRIMARY KEY ("child_id","week","level")
);

CREATE TABLE "dashboard_charts" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "key" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "source" TEXT NOT NULL,
    "roles" JSONB NOT NULL DEFAULT '[]',
    "series" JSONB NOT NULL DEFAULT '[]',
    "filters" JSONB NOT NULL DEFAULT '{}',
    "position" INTEGER NOT NULL DEFAULT 0,
    "cache_seconds" INTEGER NOT NULL DEFAULT 60,
    "status" TEXT NOT NULL DEFAULT 'active',
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dashboard_charts_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "play_weeks_level_week_idx" ON "play_weeks"("level", "week");

CREATE UNIQUE INDEX "dashboard_charts_key_key" ON "dashboard_charts"("key");

ALTER TABLE "play_weeks" ADD CONSTRAINT "play_weeks_child_id_fkey" FOREIGN KEY ("child_id") REFERENCES "children"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

ALTER TABLE "play_weeks" ADD CONSTRAINT "play_weeks_counts_check" CHECK (plays >= 0 AND stars >= 0);
ALTER TABLE "dashboard_charts" ADD CONSTRAINT "dashboard_charts_status_check" CHECK (status IN ('active', 'hidden'));

INSERT INTO "dashboard_charts" ("key", "title", "description", "source", "roles", "series", "filters", "position", "metadata") VALUES
('learning_by_week', 'Learning per week', 'Children who finished at least one game · last {period} weeks · the current week is still in progress', 'plays_by_week',
 '["admin"]',
 '[{"key": "children", "label": "Children who played", "color": "blue", "chart": true}, {"key": "games", "label": "Games finished", "chart": false}]',
 '{"period": {"options": [4, 12, 26, 52], "default": 12}, "level": {"default": "all"}, "mentor": {"roles": ["admin"]}}',
 1,
 '{"headline": {"value": "{last.children} of {children}", "text": "children played this week ({previous.children} last week)"}, "unit": "children", "height": 200}'),
('remarks_by_week', 'My remarks per week', 'Last {period} weeks · the current week is still in progress', 'remarks_by_week',
 '["mentor"]',
 '[{"key": "shared", "label": "Shared with parents", "color": "blue", "chart": true}, {"key": "internal", "label": "Internal", "color": "violet", "chart": true}]',
 '{"period": {"options": [4, 12, 26, 52], "default": 12}}',
 2,
 '{"headline": {"value": "{shared_percent}%", "text": "of {total} remarks were shared with parents"}, "unit": "remarks", "height": 180}');

CREATE INDEX "attempts_lesson_idx" ON "attempts"("lesson_id");

CREATE INDEX "audit_logs_created_idx" ON "audit_logs"("created_at" DESC);

CREATE INDEX "change_requests_requester_idx" ON "change_requests"("requested_by", "created_at" DESC);

CREATE INDEX "children_assessments_idx" ON "children" USING GIN ("assigned_assessments" jsonb_path_ops);

CREATE INDEX "remarks_author_idx" ON "remarks"("author_id", "created_at" DESC);

CREATE INDEX "remarks_created_idx" ON "remarks"("created_at" DESC);

ALTER TABLE "checkins" ADD COLUMN "video_path" text;--> statement-breakpoint
ALTER TABLE "checkins" ADD COLUMN "video_seconds" integer;--> statement-breakpoint
CREATE INDEX "checkins_video_idx" ON "checkins" USING btree ("created_at") WHERE "checkins"."video_path" is not null;--> statement-breakpoint
ALTER TABLE "checkins" ADD CONSTRAINT "checkins_video_seconds_range" CHECK ("checkins"."video_seconds" between 1 and 5);
ALTER TABLE "member_profiles" ADD COLUMN "is_deceased" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "member_profiles" ADD COLUMN "death_date" varchar(20);
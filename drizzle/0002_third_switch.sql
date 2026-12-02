CREATE TABLE IF NOT EXISTS "verification_vouches" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"target_phone" varchar(20) NOT NULL,
	"target_name" varchar(100),
	"target_village" varchar(100),
	"guarantor_id" uuid,
	"guarantor_phone" varchar(20) NOT NULL,
	"guarantor_name" varchar(100) NOT NULL,
	"direction" varchar(20) DEFAULT 'invite' NOT NULL,
	"status" varchar(20) DEFAULT 'pending' NOT NULL,
	"invite_token" varchar(100),
	"created_at" timestamp DEFAULT now() NOT NULL,
	"approved_at" timestamp,
	CONSTRAINT "verification_vouches_invite_token_unique" UNIQUE("invite_token")
);
--> statement-breakpoint
ALTER TABLE "member_profiles" ADD COLUMN "verified_by_member_id" uuid;--> statement-breakpoint
ALTER TABLE "member_profiles" ADD COLUMN "verified_at" timestamp;--> statement-breakpoint
ALTER TABLE "member_profiles" ADD COLUMN "verification_method" varchar(50) DEFAULT 'peer_vouch';--> statement-breakpoint
ALTER TABLE "member_profiles" ADD COLUMN "guarantor_phone" varchar(20);--> statement-breakpoint
ALTER TABLE "member_profiles" ADD COLUMN "guarantor_name" varchar(100);
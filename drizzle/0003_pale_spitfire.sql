CREATE TABLE IF NOT EXISTS "announcements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" varchar(200) NOT NULL,
	"category" varchar(60) DEFAULT 'General Notice' NOT NULL,
	"event_date" varchar(40) DEFAULT '' NOT NULL,
	"location" varchar(160) DEFAULT '' NOT NULL,
	"status" varchar(20) DEFAULT 'Active' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);

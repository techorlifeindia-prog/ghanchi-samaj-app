CREATE TABLE IF NOT EXISTS "gotras" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name_hi" varchar(80) NOT NULL,
	"name_en" varchar(80) NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);

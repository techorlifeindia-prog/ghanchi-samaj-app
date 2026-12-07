CREATE TABLE IF NOT EXISTS "pattis" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name_hi" varchar(120) NOT NULL,
	"name_en" varchar(120) NOT NULL,
	"district" varchar(100) DEFAULT 'Jalore' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "villages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"patti_id" uuid,
	"name_hi" varchar(120) NOT NULL,
	"name_en" varchar(120) NOT NULL,
	"district" varchar(100) DEFAULT 'Jalore' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "villages" ADD CONSTRAINT "villages_patti_id_pattis_id_fk" FOREIGN KEY ("patti_id") REFERENCES "pattis"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

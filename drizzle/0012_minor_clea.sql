CREATE TABLE IF NOT EXISTS "chat_relay" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"sender_id" varchar(64) NOT NULL,
	"sender_name" varchar(120) NOT NULL,
	"sender_avatar" varchar(200) DEFAULT '' NOT NULL,
	"receiver_id" varchar(64) NOT NULL,
	"body" text NOT NULL,
	"client_msg_id" varchar(64) NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);

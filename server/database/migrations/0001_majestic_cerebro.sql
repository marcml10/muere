CREATE TABLE "user_profiles" (
	"user_id" text PRIMARY KEY NOT NULL,
	"display_name" text,
	"handle" text,
	"location" text,
	"bio" text,
	"current_vibe" text,
	"favorite_genres" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"favorite_artists" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"favorite_song" text,
	"favorite_album" text,
	"favorite_decade" text,
	"preferred_languages" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"listening_time" text,
	"listening_mood" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"listening_device" text,
	"discovery_style" text,
	"sound_preference" text,
	"dream_concert" text,
	"guilty_pleasure" text,
	"first_memory" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "user_profiles" ADD CONSTRAINT "user_profiles_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
CREATE TABLE "fitness_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"date" date NOT NULL,
	"weight" real,
	"calories" integer,
	"protein" integer,
	"steps" integer,
	"sleep" real,
	"workout" boolean DEFAULT false NOT NULL,
	"upper_waist" real,
	"lower_waist" real,
	"notes" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "fitness_profiles" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"start_date" date,
	"goal" text DEFAULT 'lose_fat' NOT NULL,
	"start_weight" real,
	"goal_weight" real,
	"start_upper_waist" real,
	"start_lower_waist" real,
	"target_calories" integer,
	"target_protein" integer,
	"target_steps" integer,
	"target_sleep" real,
	"target_training_days" integer,
	"diet_plan" text DEFAULT '' NOT NULL,
	"training_plan" text DEFAULT '' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "fitness_logs" ADD CONSTRAINT "fitness_logs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fitness_profiles" ADD CONSTRAINT "fitness_profiles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "fitness_logs_user_date_uq" ON "fitness_logs" USING btree ("user_id","date");
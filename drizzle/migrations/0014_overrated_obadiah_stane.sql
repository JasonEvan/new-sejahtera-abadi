CREATE TABLE "cash_entries" (
	"id" serial PRIMARY KEY NOT NULL,
	"entry_date" timestamp with time zone NOT NULL,
	"type" varchar(3) NOT NULL,
	"description" varchar(500) DEFAULT '' NOT NULL,
	"amount" integer NOT NULL,
	"created_by" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "company_settings" ADD COLUMN "opening_balance" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "cash_entries" ADD CONSTRAINT "cash_entries_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_cash_entries_entry_date" ON "cash_entries" USING btree ("entry_date");--> statement-breakpoint
CREATE INDEX "idx_cash_entries_type_entry_date" ON "cash_entries" USING btree ("type","entry_date");
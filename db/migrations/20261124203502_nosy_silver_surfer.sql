CREATE TABLE "account" (
	"id" text PRIMARY KEY NOT NULL,
	"accountId" text NOT NULL,
	"providerId" text NOT NULL,
	"userId" text NOT NULL,
	"accessToken" text,
	"refreshToken" text,
	"idToken" text,
	"accessTokenExpiresAt" timestamp with time zone,
	"refreshTokenExpiresAt" timestamp with time zone,
	"scope" text,
	"password" text,
	"createdAt" timestamp with time zone NOT NULL,
	"updatedAt" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "audit_logs" (
	"id" text PRIMARY KEY NOT NULL,
	"action" text NOT NULL,
	"entity" text NOT NULL,
	"entityId" text,
	"userId" text,
	"userEmail" text,
	"ipAddress" text,
	"createdAt" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "blog_categories" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"slug" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"createdAt" timestamp with time zone NOT NULL,
	"updatedAt" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "blog_category_links" (
	"blogId" text NOT NULL,
	"categoryId" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "blog_tag_links" (
	"blogId" text NOT NULL,
	"tagId" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "blog_tags" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"slug" text NOT NULL,
	"createdAt" timestamp with time zone NOT NULL,
	"updatedAt" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "blogs" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"slug" text NOT NULL,
	"summary" text DEFAULT '' NOT NULL,
	"seoTitle" text DEFAULT '' NOT NULL,
	"seoDescription" text DEFAULT '' NOT NULL,
	"content" text DEFAULT '' NOT NULL,
	"postFormat" text DEFAULT 'standard' NOT NULL,
	"formatUrl" text DEFAULT '' NOT NULL,
	"quoteText" text DEFAULT '' NOT NULL,
	"quoteCitation" text DEFAULT '' NOT NULL,
	"imageKey" text,
	"categoryId" text,
	"status" text DEFAULT 'draft' NOT NULL,
	"publishedAt" timestamp with time zone,
	"createdAt" timestamp with time zone NOT NULL,
	"updatedAt" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "contact_messages" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"subject" text NOT NULL,
	"message" text NOT NULL,
	"status" text DEFAULT 'new' NOT NULL,
	"createdAt" timestamp with time zone NOT NULL,
	"updatedAt" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "project_type_links" (
	"projectId" text NOT NULL,
	"typeId" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "project_types" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"slug" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"createdAt" timestamp with time zone NOT NULL,
	"updatedAt" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "projects" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"slug" text NOT NULL,
	"summary" text DEFAULT '' NOT NULL,
	"seoTitle" text DEFAULT '' NOT NULL,
	"seoDescription" text DEFAULT '' NOT NULL,
	"content" text DEFAULT '' NOT NULL,
	"imageKey" text,
	"typeId" text,
	"status" text DEFAULT 'draft' NOT NULL,
	"publishedAt" timestamp with time zone,
	"createdAt" timestamp with time zone NOT NULL,
	"updatedAt" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "session" (
	"id" text PRIMARY KEY NOT NULL,
	"expiresAt" timestamp with time zone NOT NULL,
	"token" text NOT NULL,
	"createdAt" timestamp with time zone NOT NULL,
	"updatedAt" timestamp with time zone NOT NULL,
	"ipAddress" text,
	"userAgent" text,
	"userId" text NOT NULL,
	CONSTRAINT "session_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "site_metrics" (
	"day" text NOT NULL,
	"event" text NOT NULL,
	"slug" text DEFAULT '' NOT NULL,
	"rating" text DEFAULT '' NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	"updatedAt" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "site_pages" (
	"slug" text PRIMARY KEY NOT NULL,
	"content" text DEFAULT '{}' NOT NULL,
	"seoTitle" text DEFAULT '' NOT NULL,
	"seoDescription" text DEFAULT '' NOT NULL,
	"updatedAt" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"emailVerified" boolean DEFAULT false NOT NULL,
	"image" text,
	"createdAt" timestamp with time zone NOT NULL,
	"updatedAt" timestamp with time zone NOT NULL,
	CONSTRAINT "user_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "verification" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expiresAt" timestamp with time zone NOT NULL,
	"createdAt" timestamp with time zone NOT NULL,
	"updatedAt" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_category_links" ADD CONSTRAINT "blog_category_links_blogId_blogs_id_fk" FOREIGN KEY ("blogId") REFERENCES "public"."blogs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_category_links" ADD CONSTRAINT "blog_category_links_categoryId_blog_categories_id_fk" FOREIGN KEY ("categoryId") REFERENCES "public"."blog_categories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_tag_links" ADD CONSTRAINT "blog_tag_links_blogId_blogs_id_fk" FOREIGN KEY ("blogId") REFERENCES "public"."blogs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_tag_links" ADD CONSTRAINT "blog_tag_links_tagId_blog_tags_id_fk" FOREIGN KEY ("tagId") REFERENCES "public"."blog_tags"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_type_links" ADD CONSTRAINT "project_type_links_projectId_projects_id_fk" FOREIGN KEY ("projectId") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_type_links" ADD CONSTRAINT "project_type_links_typeId_project_types_id_fk" FOREIGN KEY ("typeId") REFERENCES "public"."project_types"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "account_userId_idx" ON "account" USING btree ("userId");--> statement-breakpoint
CREATE INDEX "audit_logs_createdAt_idx" ON "audit_logs" USING btree ("createdAt");--> statement-breakpoint
CREATE INDEX "blog_categories_title_idx" ON "blog_categories" USING btree ("title");--> statement-breakpoint
CREATE UNIQUE INDEX "blog_categories_slug_unique" ON "blog_categories" USING btree ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "blog_category_links_unique" ON "blog_category_links" USING btree ("blogId","categoryId");--> statement-breakpoint
CREATE INDEX "blog_tag_links_tagId_idx" ON "blog_tag_links" USING btree ("tagId");--> statement-breakpoint
CREATE UNIQUE INDEX "blog_tag_links_unique" ON "blog_tag_links" USING btree ("blogId","tagId");--> statement-breakpoint
CREATE INDEX "blog_tags_title_idx" ON "blog_tags" USING btree ("title");--> statement-breakpoint
CREATE UNIQUE INDEX "blog_tags_slug_unique" ON "blog_tags" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "blogs_status_createdAt_idx" ON "blogs" USING btree ("status","createdAt");--> statement-breakpoint
CREATE UNIQUE INDEX "blogs_slug_unique" ON "blogs" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "contact_messages_createdAt_idx" ON "contact_messages" USING btree ("createdAt");--> statement-breakpoint
CREATE INDEX "contact_messages_status_createdAt_idx" ON "contact_messages" USING btree ("status","createdAt");--> statement-breakpoint
CREATE UNIQUE INDEX "project_type_links_unique" ON "project_type_links" USING btree ("projectId","typeId");--> statement-breakpoint
CREATE INDEX "project_types_title_idx" ON "project_types" USING btree ("title");--> statement-breakpoint
CREATE UNIQUE INDEX "project_types_slug_unique" ON "project_types" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "projects_status_createdAt_idx" ON "projects" USING btree ("status","createdAt");--> statement-breakpoint
CREATE INDEX "projects_status_type_createdAt_idx" ON "projects" USING btree ("status","typeId","createdAt");--> statement-breakpoint
CREATE UNIQUE INDEX "projects_slug_unique" ON "projects" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "session_userId_idx" ON "session" USING btree ("userId");--> statement-breakpoint
CREATE UNIQUE INDEX "site_metrics_day_event_slug_rating_unique" ON "site_metrics" USING btree ("day","event","slug","rating");--> statement-breakpoint
CREATE INDEX "verification_identifier_idx" ON "verification" USING btree ("identifier");
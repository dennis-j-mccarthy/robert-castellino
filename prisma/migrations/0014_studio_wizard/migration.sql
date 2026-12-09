-- Creator studio: the four-phase wizard, homework emails and the testimonial gatherer.
-- CreateTable
CREATE TABLE "StudioWizard" (
    "tenant" TEXT NOT NULL DEFAULT 'default',
    "answers" JSONB NOT NULL DEFAULT '{}',
    "approved" JSONB NOT NULL DEFAULT '{}',
    "skipped" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "homework" JSONB NOT NULL DEFAULT '{}',
    "shareToken" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StudioWizard_pkey" PRIMARY KEY ("tenant")
);

-- CreateTable
CREATE TABLE "HomeworkEmail" (
    "id" TEXT NOT NULL,
    "tenant" TEXT NOT NULL DEFAULT 'default',
    "kind" TEXT NOT NULL,
    "stepId" TEXT,
    "to" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "openedAt" TIMESTAMP(3),
    "clickedAt" TIMESTAMP(3),

    CONSTRAINT "HomeworkEmail_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Testimonial" (
    "id" TEXT NOT NULL,
    "tenant" TEXT NOT NULL DEFAULT 'default',
    "askId" TEXT,
    "name" TEXT NOT NULL,
    "email" TEXT,
    "role" TEXT NOT NULL DEFAULT '',
    "stars" INTEGER NOT NULL,
    "before" TEXT NOT NULL DEFAULT '',
    "why" TEXT NOT NULL DEFAULT '',
    "after" TEXT NOT NULL DEFAULT '',
    "recommend" TEXT NOT NULL DEFAULT '',
    "quote" TEXT NOT NULL DEFAULT '',
    "quoteApprovedAt" TIMESTAMP(3),
    "consent" TEXT NOT NULL,
    "consentAt" TIMESTAMP(3) NOT NULL,
    "photoUrl" TEXT,
    "videoUrl" TEXT,
    "status" TEXT NOT NULL DEFAULT 'new',
    "starred" BOOLEAN NOT NULL DEFAULT false,
    "pillarId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Testimonial_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TestimonialAsk" (
    "id" TEXT NOT NULL,
    "tenant" TEXT NOT NULL DEFAULT 'default',
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "trigger" TEXT NOT NULL DEFAULT 'job-done',
    "dueAt" TIMESTAMP(3) NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "token" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'scheduled',
    "askedAt" TIMESTAMP(3),
    "remindedAt" TIMESTAMP(3),
    "finalAt" TIMESTAMP(3),
    "repliedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TestimonialAsk_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "StudioWizard_shareToken_key" ON "StudioWizard"("shareToken");

-- CreateIndex
CREATE UNIQUE INDEX "HomeworkEmail_token_key" ON "HomeworkEmail"("token");

-- CreateIndex
CREATE INDEX "HomeworkEmail_tenant_sentAt_idx" ON "HomeworkEmail"("tenant", "sentAt");

-- CreateIndex
CREATE INDEX "Testimonial_tenant_status_createdAt_idx" ON "Testimonial"("tenant", "status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "TestimonialAsk_token_key" ON "TestimonialAsk"("token");

-- CreateIndex
CREATE INDEX "TestimonialAsk_tenant_status_dueAt_idx" ON "TestimonialAsk"("tenant", "status", "dueAt");

ALTER TABLE "EvidencePassage" ADD COLUMN "authors" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

CREATE TABLE "StyleFeedback" (
  "id" TEXT NOT NULL,
  "adminId" TEXT NOT NULL,
  "projectId" TEXT NOT NULL,
  "original" TEXT NOT NULL,
  "accepted" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'QUEUED',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "processedAt" TIMESTAMP(3),
  CONSTRAINT "StyleFeedback_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "StyleFeedback_status_createdAt_idx" ON "StyleFeedback"("status", "createdAt");

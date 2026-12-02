ALTER TABLE "ManuscriptSection"
  ADD COLUMN "originalContent" TEXT,
  ADD COLUMN "rewriteCandidates" JSONB,
  ADD COLUMN "selectedCandidate" INTEGER,
  ADD COLUMN "rewriteTone" TEXT,
  ADD COLUMN "rewriteIntensity" INTEGER,
  ADD COLUMN "rewriteError" TEXT;

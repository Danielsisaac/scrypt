ALTER TABLE "Project" ADD COLUMN "selectedChapters" INTEGER[] NOT NULL DEFAULT ARRAY[]::INTEGER[];

CREATE TABLE "ProjectExport" (
  "id" TEXT NOT NULL,
  "projectId" TEXT NOT NULL,
  "version" INTEGER NOT NULL,
  "docxKey" TEXT NOT NULL,
  "pdfKey" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ProjectExport_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ProjectExport_projectId_version_key" ON "ProjectExport"("projectId", "version");
ALTER TABLE "ProjectExport" ADD CONSTRAINT "ProjectExport_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

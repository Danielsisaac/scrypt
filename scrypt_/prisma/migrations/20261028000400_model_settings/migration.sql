CREATE TABLE "ModelSetting" (
  "id" TEXT NOT NULL,
  "slot" TEXT NOT NULL,
  "provider" TEXT NOT NULL DEFAULT 'OLLAMA',
  "modelName" TEXT NOT NULL,
  "baseUrl" TEXT,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ModelSetting_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ModelSetting_slot_key" ON "ModelSetting"("slot");

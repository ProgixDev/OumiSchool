-- AlterTable: link sessions to a specific lesson for lesson-level revenue breakdown
ALTER TABLE "Session" ADD COLUMN "lessonId" TEXT;

-- CreateIndex
CREATE INDEX "Session_lessonId_idx" ON "Session"("lessonId");

-- AlterTable: link sessions to a lesson series for revenue breakdown
ALTER TABLE "Session" ADD COLUMN "seriesId" TEXT;

-- CreateIndex
CREATE INDEX "Session_seriesId_idx" ON "Session"("seriesId");

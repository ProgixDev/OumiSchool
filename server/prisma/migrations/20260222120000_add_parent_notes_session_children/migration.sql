-- AlterTable: add notes to Parent
ALTER TABLE "Parent" ADD COLUMN "notes" TEXT;

-- CreateTable: SessionChild join table for group bookings
CREATE TABLE "SessionChild" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "childId" TEXT NOT NULL,

    CONSTRAINT "SessionChild_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SessionChild_sessionId_childId_key" ON "SessionChild"("sessionId", "childId");

-- CreateIndex
CREATE INDEX "SessionChild_sessionId_idx" ON "SessionChild"("sessionId");

-- CreateIndex
CREATE INDEX "SessionChild_childId_idx" ON "SessionChild"("childId");

-- AddForeignKey
ALTER TABLE "SessionChild" ADD CONSTRAINT "SessionChild_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "Session"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SessionChild" ADD CONSTRAINT "SessionChild_childId_fkey" FOREIGN KEY ("childId") REFERENCES "Child"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

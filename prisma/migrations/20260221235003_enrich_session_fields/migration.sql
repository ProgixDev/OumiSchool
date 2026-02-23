-- AlterTable
ALTER TABLE "Session" ADD COLUMN     "mode" TEXT NOT NULL DEFAULT 'online',
ADD COLUMN     "recurring" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "subjectId" TEXT,
ADD COLUMN     "type" TEXT NOT NULL DEFAULT 'individual';

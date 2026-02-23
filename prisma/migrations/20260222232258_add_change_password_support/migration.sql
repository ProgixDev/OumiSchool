-- DropIndex
DROP INDEX "Session_lessonId_idx";

-- DropIndex
DROP INDEX "Session_seriesId_idx";

-- AlterTable
ALTER TABLE "Child" ALTER COLUMN "enrolledSubjects" DROP DEFAULT;

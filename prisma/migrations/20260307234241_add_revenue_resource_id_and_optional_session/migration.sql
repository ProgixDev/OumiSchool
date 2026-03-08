-- DropForeignKey
ALTER TABLE "Revenue" DROP CONSTRAINT "Revenue_sessionId_fkey";

-- AlterTable
ALTER TABLE "Revenue" ADD COLUMN     "resourceId" TEXT,
ALTER COLUMN "sessionId" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "Revenue" ADD CONSTRAINT "Revenue_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "Session"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Revenue" ADD CONSTRAINT "Revenue_resourceId_fkey" FOREIGN KEY ("resourceId") REFERENCES "Resource"("id") ON DELETE SET NULL ON UPDATE CASCADE;

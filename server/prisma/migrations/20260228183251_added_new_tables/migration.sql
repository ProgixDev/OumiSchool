-- AlterTable
ALTER TABLE "AvailabilitySlot" ADD COLUMN     "isActive" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "Plan" ADD COLUMN     "hasAdvancedAnalytics" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "hasPrioritySupport" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "includesFreeResources" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "includesPaidResources" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "maxResourceDownloads" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "FavoriteTutor" (
    "id" TEXT NOT NULL,
    "parentId" TEXT NOT NULL,
    "tutorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FavoriteTutor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MonthlyDownloadQuota" (
    "id" TEXT NOT NULL,
    "parentId" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "month" INTEGER NOT NULL,
    "downloads" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MonthlyDownloadQuota_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "FavoriteTutor_parentId_idx" ON "FavoriteTutor"("parentId");

-- CreateIndex
CREATE INDEX "FavoriteTutor_tutorId_idx" ON "FavoriteTutor"("tutorId");

-- CreateIndex
CREATE UNIQUE INDEX "FavoriteTutor_parentId_tutorId_key" ON "FavoriteTutor"("parentId", "tutorId");

-- CreateIndex
CREATE INDEX "MonthlyDownloadQuota_parentId_idx" ON "MonthlyDownloadQuota"("parentId");

-- CreateIndex
CREATE UNIQUE INDEX "MonthlyDownloadQuota_parentId_year_month_key" ON "MonthlyDownloadQuota"("parentId", "year", "month");

-- AddForeignKey
ALTER TABLE "FavoriteTutor" ADD CONSTRAINT "FavoriteTutor_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Parent"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FavoriteTutor" ADD CONSTRAINT "FavoriteTutor_tutorId_fkey" FOREIGN KEY ("tutorId") REFERENCES "Tutor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MonthlyDownloadQuota" ADD CONSTRAINT "MonthlyDownloadQuota_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Parent"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

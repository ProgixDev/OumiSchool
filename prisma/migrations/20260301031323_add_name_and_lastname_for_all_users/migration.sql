-- DropForeignKey
ALTER TABLE "ResourceEntitlement" DROP CONSTRAINT "ResourceEntitlement_orderId_fkey";

-- AlterTable
ALTER TABLE "ResourceEntitlement" ALTER COLUMN "orderId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "Tutor" ADD COLUMN     "firstName" TEXT,
ADD COLUMN     "lastName" TEXT;

-- AddForeignKey
ALTER TABLE "ResourceEntitlement" ADD CONSTRAINT "ResourceEntitlement_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE SET NULL ON UPDATE CASCADE;

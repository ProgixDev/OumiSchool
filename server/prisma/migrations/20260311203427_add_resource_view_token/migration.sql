-- CreateTable
CREATE TABLE "ResourceViewToken" (
    "id" TEXT NOT NULL,
    "resourceId" TEXT NOT NULL,
    "parentId" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ResourceViewToken_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ResourceViewToken_token_key" ON "ResourceViewToken"("token");

-- CreateIndex
CREATE INDEX "ResourceViewToken_token_idx" ON "ResourceViewToken"("token");

-- CreateIndex
CREATE INDEX "ResourceViewToken_resourceId_idx" ON "ResourceViewToken"("resourceId");

-- AddForeignKey
ALTER TABLE "ResourceViewToken" ADD CONSTRAINT "ResourceViewToken_resourceId_fkey" FOREIGN KEY ("resourceId") REFERENCES "Resource"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResourceViewToken" ADD CONSTRAINT "ResourceViewToken_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Parent"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

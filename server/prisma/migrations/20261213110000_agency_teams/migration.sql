ALTER TABLE "User" ADD COLUMN "teamOwnerId" TEXT;
CREATE INDEX "User_teamOwnerId_idx" ON "User"("teamOwnerId");
ALTER TABLE "User" ADD CONSTRAINT "User_teamOwnerId_fkey" FOREIGN KEY ("teamOwnerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

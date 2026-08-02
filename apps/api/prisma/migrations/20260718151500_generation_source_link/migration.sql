-- AlterTable
ALTER TABLE "GenerationAttempt" ADD COLUMN     "sourceGenerationAttemptId" TEXT;

-- AddForeignKey
ALTER TABLE "GenerationAttempt" ADD CONSTRAINT "GenerationAttempt_sourceGenerationAttemptId_fkey" FOREIGN KEY ("sourceGenerationAttemptId") REFERENCES "GenerationAttempt"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- AlterTable
ALTER TABLE "RecallEvent" ADD COLUMN     "label" TEXT;
UPDATE "RecallEvent" SET "label" = 'unknown' WHERE "label" IS NULL;
ALTER TABLE "RecallEvent" ALTER COLUMN "label" SET NOT NULL;

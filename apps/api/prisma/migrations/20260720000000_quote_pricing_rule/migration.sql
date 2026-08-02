-- CreateEnum
CREATE TYPE "QuotePricingRuleKind" AS ENUM ('SIZE_MULTIPLIER', 'MATERIAL_BASE_BRL', 'COMPLEXITY_MULTIPLIER');

-- CreateTable
CREATE TABLE "QuotePricingRule" (
    "id" TEXT NOT NULL,
    "kind" "QuotePricingRuleKind" NOT NULL,
    "key" TEXT NOT NULL,
    "value" DECIMAL(10,4) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedById" TEXT,

    CONSTRAINT "QuotePricingRule_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "QuotePricingRule_kind_key_key" ON "QuotePricingRule"("kind", "key");

-- AddForeignKey
ALTER TABLE "QuotePricingRule" ADD CONSTRAINT "QuotePricingRule_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;


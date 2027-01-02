-- AlterTable
ALTER TABLE "WebhookEvent" ADD COLUMN     "paymentApprovedAt" TIMESTAMP(3),
ADD COLUMN     "paymentApprovedForAttempt" INTEGER;

-- AlterTable
ALTER TABLE "WebhookOutbox" ADD COLUMN     "dispatchVersion" INTEGER NOT NULL DEFAULT 0;

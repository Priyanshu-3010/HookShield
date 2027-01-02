-- AlterEnum
ALTER TYPE "EventStatus" ADD VALUE 'AWAITING_APPROVAL';

-- AlterTable
ALTER TABLE "WebhookEvent" ADD COLUMN     "paymentSendCount" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "WebhookOutbox" (
    "eventId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dispatchedAt" TIMESTAMP(3),

    CONSTRAINT "WebhookOutbox_pkey" PRIMARY KEY ("eventId")
);

-- CreateIndex
CREATE INDEX "WebhookOutbox_dispatchedAt_createdAt_idx" ON "WebhookOutbox"("dispatchedAt", "createdAt");

-- AddForeignKey
ALTER TABLE "WebhookOutbox" ADD CONSTRAINT "WebhookOutbox_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "WebhookEvent"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- CreateTable
CREATE TABLE "ReceiverEffect" (
    "eventId" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReceiverEffect_pkey" PRIMARY KEY ("eventId")
);

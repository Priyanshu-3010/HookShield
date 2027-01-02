import { prisma } from "../config/database.js";
import { webhookQueue } from "../queues/webhook.queue.js";

async function dispatchPendingEvents(): Promise<void> {

    const pendingEvents = await prisma.webhookOutbox.findMany({
        where: {
            dispatchedAt: null
        },
        orderBy: {
            createdAt: "asc"
        },
        take: 100
    });

    for (const item of pendingEvents) {

        await webhookQueue.add(
            "deliver-webhook",
            {
                eventId: item.eventId
            },
            {
                jobId: item.eventId,
                attempts: 10,
                backoff: {
                    type: "exponential",
                    delay: 5000
                }
            }
        );

        await prisma.webhookOutbox.update({
            where: {
                eventId: item.eventId
            },
            data: {
                dispatchedAt: new Date()
            }
        });
    }
}

export function startOutboxDispatcher(): void {

    async function poll(): Promise<void> {

        try {
            await dispatchPendingEvents();
        } catch (error) {
            console.error("Outbox dispatch failed:", error);
        } finally {
            setTimeout(() => {
                void poll();
            }, 2000);
        }
    }

    console.log("Outbox dispatcher started");

    void poll();
}
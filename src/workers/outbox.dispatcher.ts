import { prisma } from "../config/database.js";
import { webhookQueue } from "../queues/webhook.queue.js";

async function dispatchPendingEvents() {

    const items = await prisma.webhookOutbox.findMany({
        where: {
            dispatchedAt: null
        },
        orderBy: {
            createdAt: "asc"
        },
        take: 100
    });

    for (const item of items) {

        const jobId = item.dispatchVersion === 0
            ? item.eventId
            : `${item.eventId}-approval-${item.dispatchVersion}`;

        await webhookQueue.add(
            "deliver-webhook",
            {
                eventId: item.eventId
            },
            {
                jobId,
                attempts: 10,
                backoff: {
                    type: "exponential",
                    delay: 5000
                }
            }
        );

        await prisma.webhookOutbox.updateMany({
            where: {
                eventId: item.eventId,
                dispatchVersion: item.dispatchVersion,
                dispatchedAt: null
            },
            data: {
                dispatchedAt: new Date()
            }
        });
    }
}

export function startOutboxDispatcher() {

    async function poll() {
        try {
            await dispatchPendingEvents();
        } catch (error) {
            console.error("Outbox dispatcher error:", error);
        } finally {
            setTimeout(() => void poll(), 2000);
        }
    }

    console.log("Outbox dispatcher started");

    void poll();
}
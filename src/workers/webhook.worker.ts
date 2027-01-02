import { startOutboxDispatcher } from "./outbox.dispatcher.js";
import { Worker, UnrecoverableError } from "bullmq";
import { Redis } from "ioredis";
import { env } from "../config/env.js";
import { prisma } from "../config/database.js";
import type { WebhookJobData } from "../queues/webhook.queue.js";

const connection = new Redis(env.REDIS_URL, {
    maxRetriesPerRequest: null
});

const worker = new Worker<WebhookJobData>(
    "webhook-delivery",

    async (job) => {
        const { eventId } = job.data;

        // 1. Retrieve event
        const event = await prisma.webhookEvent.findUnique({
            where: { id: eventId },
            include: { endpoint: true }
        });

        if (!event) {
            throw new UnrecoverableError("Event not found");
        }

        // 2. Skip already delivered events
        if (event.status === "DELIVERED") {
            return;
        }

        // 3. Temporary local testing restrictions
        const payload = event.payload;

        if (
            !payload ||
            typeof payload !== "object" ||
            Array.isArray(payload) ||
            payload.event !== "order.created"
        ) {
            throw new UnrecoverableError(
                "Event type not permitted during testing"
            );
        }

        if (
            !event.endpoint.isActive ||
            event.endpoint.targetUrl !==
                "http://127.0.0.1:4000/webhooks"
        ) {
            throw new UnrecoverableError(
                "Destination not permitted during testing"
            );
        }

        // 4. Update event status
        await prisma.webhookEvent.update({
            where: { id: eventId },
            data: { status: "PROCESSING" }
        });

        const previousAttempt =
            await prisma.deliveryAttempt.findFirst({
                where: { eventId },
                orderBy: { attemptNumber: "desc" }
            });

        const attemptNumber =
            (previousAttempt?.attemptNumber ?? 0) + 1;

        const startTime = Date.now();

        let statusCode: number | null = null;
        let responseBody: string | null = null;
        let errorMessage: string | null = null;

        // 5. Actual HTTP delivery
        try {
            const response = await fetch(
                event.endpoint.targetUrl,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        "X-Webhook-Id": event.id
                    },
                    body: JSON.stringify(event.payload),
                    signal: AbortSignal.timeout(10000),
                    redirect: "error"
                }
            );

            statusCode = response.status;
            responseBody = await response.text();

            if (!response.ok) {
                errorMessage = `HTTP ${response.status}`;
            }
        } catch (error) {
            errorMessage =
                error instanceof Error
                    ? error.message
                    : "Unknown delivery error";
        }

        const durationMs = Date.now() - startTime;

        const delivered = errorMessage === null;

        const maxAttempts = job.opts.attempts ?? 1;

        const hasRetriesLeft =
            job.attemptsMade + 1 < maxAttempts;

        // 6. Persist delivery result atomically
        await prisma.$transaction([
            prisma.deliveryAttempt.create({
                data: {
                    eventId,
                    attemptNumber,
                    statusCode,
                    responseBody,
                    errorMessage,
                    durationMs
                }
            }),

            prisma.webhookEvent.update({
                where: { id: eventId },
                data: {
                    status: delivered
                        ? "DELIVERED"
                        : hasRetriesLeft
                            ? "RETRYING"
                            : "FAILED"
                }
            })
        ]);

        // 7. Inform BullMQ about failure
        if (!delivered) {
            throw new Error(
                errorMessage ?? "Delivery failed"
            );
        }

        return {
            eventId,
            statusCode,
            durationMs
        };
    },

    {
        connection,
        concurrency: 1
    }
);

worker.on("completed", (job) => {
    console.log(`Job ${job.id} completed`);
});

worker.on("failed", (job, error) => {
    console.error(
        `Job ${job?.id} failed: ${error.message}`
    );
});

worker.on("error", (error) => {
    console.error("Worker error:", error.message);
});

console.log("HookShield delivery worker started");

startOutboxDispatcher();
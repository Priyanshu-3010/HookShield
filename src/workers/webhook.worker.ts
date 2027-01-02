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

        // 3. Validate event type
        const payload = event.payload;

        if (
            !payload ||
            typeof payload !== "object" ||
            Array.isArray(payload) ||
            (
                payload.event !== "order.created" &&
                payload.event !== "payment.completed"
            )
        ) {
            throw new UnrecoverableError(
                "Event type not permitted during testing"
            );
        }

        const isPayment = payload.event === "payment.completed";

        // 4. Validate destination
        if (
            !event.endpoint.isActive ||
            event.endpoint.targetUrl !==
            "http://127.0.0.1:4000/webhooks"
        ) {
            throw new UnrecoverableError(
                "Destination not permitted during testing"
            );
        }

        // 5. Reserve payment attempt before delivery
        if (isPayment) {

            const sendCount = event.paymentSendCount;

            const expectedJobId = sendCount === 0
                ? event.id
                : `${event.id}-approval-${sendCount}`;

            if (job.id !== expectedJobId) {
                throw new UnrecoverableError(
                    "Invalid payment delivery job"
                );
            }

            const claim = await prisma.webhookEvent.updateMany({
                where: {
                    id: eventId,
                    status: "PENDING",
                    paymentSendCount: sendCount,
                    paymentApprovedForAttempt:
                        sendCount === 0 ? null : sendCount + 1,

                    ...(sendCount === 0
                        ? { attempts: { none: {} } }
                        : {})
                },
                data: {
                    paymentSendCount: {
                        increment: 1
                    },
                    paymentApprovedForAttempt: null,
                    status: "PROCESSING"
                }
            });

            if (claim.count !== 1) {
                throw new UnrecoverableError(
                    "Payment retry requires human approval"
                );
            }

        } else {
            await prisma.webhookEvent.update({
                where: { id: eventId },
                data: { status: "PROCESSING" }
            });
        }

        // 6. Calculate attempt number
        const previousAttempt =
            await prisma.deliveryAttempt.findFirst({
                where: { eventId },
                orderBy: { attemptNumber: "desc" }
            });

        const attemptNumber = isPayment
            ? event.paymentSendCount + 1
            : (previousAttempt?.attemptNumber ?? 0) + 1;

        const startTime = Date.now();

        let statusCode: number | null = null;
        let responseBody: string | null = null;
        let errorMessage: string | null = null;

        // 7. Actual HTTP delivery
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

        // 8. Calculate delivery result
        const durationMs = Date.now() - startTime;

        const delivered = errorMessage === null;

        const maxAttempts = job.opts.attempts ?? 1;

        const hasRetriesLeft =
            job.attemptsMade + 1 < maxAttempts;

        // 9. Persist delivery result atomically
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
                        : isPayment
                            ? "AWAITING_APPROVAL"
                            : hasRetriesLeft
                                ? "RETRYING"
                                : "FAILED"
                }
            })
        ]);

        // 10. Handle delivery failure
        if (!delivered) {

            // Payment events must not retry automatically
            if (isPayment) {
                throw new UnrecoverableError(
                    "Payment delivery failed. Human approval required."
                );
            }

            // Normal events can retry automatically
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
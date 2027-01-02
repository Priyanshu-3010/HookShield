import { Router } from "express";
import { isDeepStrictEqual } from "node:util";
import { prisma } from "../config/database.js";
import { AppError } from "../utils/AppError.js";
import { webhookQueue } from "../queues/webhook.queue.js";

const router = Router();

router.post("/:endpointId", async (req, res) => {

    const { endpointId } = req.params;

    const endpoint = await prisma.endpoint.findUnique({
        where: { id: endpointId }
    });

    if (!endpoint) {
        throw new AppError("Endpoint not found", 404);
    }

    if (!endpoint.isActive) {
        throw new AppError("Endpoint is inactive", 403);
    }

    if (!req.is("application/json")) {
        throw new AppError(
            "Content-Type must be application/json",
            415
        );
    }

    const payload = req.body;

    if (
        !payload ||
        typeof payload !== "object" ||
        Array.isArray(payload)
    ) {
        throw new AppError("Invalid webhook payload", 400);
    }

    // Extract idempotency key
    const rawKey = req.get("x-event-id");

    const idempotencyKey = rawKey?.trim() ?? null;

    if (
        idempotencyKey !== null &&
        (!idempotencyKey || idempotencyKey.length > 200)
    ) {
        throw new AppError("Invalid event ID", 400);
    }

    // Store selected headers
    const headers: Record<string, string> = {};

    for (const key of [
        "content-type",
        "user-agent",
        "x-event-id"
    ]) {
        const value = req.get(key);

        if (value) {
            headers[key] = value;
        }
    }

    let event;

    try {
        // Attempt to create a new event
        event = await prisma.webhookEvent.create({
            data: {
                endpointId: endpoint.id,
                payload,
                headers,
                idempotencyKey,
                status: "PENDING"
            }
        });

    } catch (error) {

        // Handle duplicate key constraint violation
        if (
            idempotencyKey &&
            typeof error === "object" &&
            error !== null &&
            "code" in error &&
            error.code === "P2002"
        ) {
            const existingEvent =
                await prisma.webhookEvent.findFirst({
                    where: {
                        endpointId: endpoint.id,
                        idempotencyKey
                    }
                });

            if (!existingEvent) {
                throw error;
            }

            // Reject reuse of the same key with a different payload
            if (!isDeepStrictEqual(existingEvent.payload, payload)) {
                throw new AppError(
                    "Event ID already used with a different payload",
                    409
                );
            }

            // Return existing event without creating another job
            res.status(200).json({
                success: true,
                duplicate: true,
                message: "Webhook already received",
                eventId: existingEvent.id,
                status: existingEvent.status
            });

            return;
        }

        throw error;
    }

    // Queue only newly inserted events
    await webhookQueue.add(
        "deliver-webhook",
        {
            eventId: event.id
        },
        {
            jobId: event.id,
            attempts: 10,
            backoff: {
                type: "exponential",
                delay: 5000
            }
        }
    );

    res.status(202).json({
        success: true,
        duplicate: false,
        message: "Webhook received successfully",
        eventId: event.id,
        status: event.status
    });
});

export default router;

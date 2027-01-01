import { Router } from "express";
import { prisma } from "../config/database.js";
import { AppError } from "../utils/AppError.js";
import { webhookQueue } from "../queues/webhook.queue.js";

const router = Router();

router.post("/:endpointId", async (req, res) => {

    // 1. Extract endpoint ID
    const { endpointId } = req.params;

    // 2. Find the endpoint
    const endpoint = await prisma.endpoint.findUnique({
        where: {
            id: endpointId
        }
    });

    // 3. Check if endpoint exists
    if (!endpoint) {
        throw new AppError("Endpoint not found", 404);
    }

    // 4. Check if endpoint is active
    if (!endpoint.isActive) {
        throw new AppError("Endpoint is inactive", 403);
    }

    // 5. Validate and extract webhook payload
    if (!req.is("application/json")) {
        throw new AppError("Content-Type must be application/json", 415);
    }

    const payload = req.body;

    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
        throw new AppError("Invalid webhook payload", 400);
    }

    // 6. Store selected non-sensitive headers
    const headers: Record<string, string> = {};

    for (const key of ["content-type", "user-agent", "x-event-id"]) {
        const value = req.get(key);

        if (value) {
            headers[key] = value;
        }
    }

    // 7. Store event in PostgreSQL
    const event = await prisma.webhookEvent.create({
        data: {
            endpointId: endpoint.id,
            payload: payload,
            headers: headers,
            status: "PENDING"
        }
    });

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
    // 8. Return acknowledgement
    res.status(202).json({
        success: true,
        message: "Webhook received successfully",
        eventId: event.id,
        status: event.status
    });
});

export default router;

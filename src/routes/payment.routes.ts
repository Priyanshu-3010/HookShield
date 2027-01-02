import { Router } from "express";
import { timingSafeEqual } from "node:crypto";
import { prisma } from "../config/database.js";
import { AppError } from "../utils/AppError.js";

const router = Router();

router.post("/:eventId/approve-retry", async (req, res) => {

    const secret = process.env.PAYMENT_APPROVAL_TOKEN;
    const token = req.get("X-Payment-Approval");

    if (!secret) {
        throw new AppError("Approval is not configured", 503);
    }

    const provided = Buffer.from(token ?? "");
    const expected = Buffer.from(secret);

    if (
        provided.length !== expected.length ||
        !timingSafeEqual(provided, expected)
    ) {
        throw new AppError("Unauthorized approval", 403);
    }

    const { eventId } = req.params;
    const expectedSendCount = req.body?.expectedSendCount;

    if (
        typeof expectedSendCount !== "number" ||
        !Number.isSafeInteger(expectedSendCount) ||
        expectedSendCount < 1
    ) {
        throw new AppError("Invalid attempt number", 400);
    }

    await prisma.$transaction(async (tx) => {

        const event = await tx.webhookEvent.findUnique({
            where: { id: eventId }
        });

        if (!event) {
            throw new AppError("Event not found", 404);
        }

        const payload = event.payload;

        if (
            !payload ||
            typeof payload !== "object" ||
            Array.isArray(payload) ||
            payload.event !== "payment.completed"
        ) {
            throw new AppError("Not a payment event", 400);
        }

        const result = await tx.webhookEvent.updateMany({
            where: {
                id: eventId,
                status: "AWAITING_APPROVAL",
                paymentSendCount: expectedSendCount,
                paymentApprovedForAttempt: null
            },
            data: {
                status: "PENDING",
                paymentApprovedForAttempt: expectedSendCount + 1,
                paymentApprovedAt: new Date()
            }
        });

        if (result.count !== 1) {
            throw new AppError(
                "Event is not awaiting approval for this attempt",
                409
            );
        }

        await tx.webhookOutbox.upsert({
            where: { eventId },
            create: {
                eventId,
                dispatchVersion: expectedSendCount
            },
            update: {
                dispatchedAt: null,
                dispatchVersion: expectedSendCount
            }
        });
    });

    res.status(202).json({
        success: true,
        message: "Payment retry approved",
        eventId
    });
});

export default router;
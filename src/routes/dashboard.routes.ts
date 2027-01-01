import { Router } from "express";
import { prisma } from "../config/database.js";
import { AppError } from "../utils/AppError.js";

const router = Router();

// Dashboard statistics
router.get("/stats", async (req, res) => {
    const [endpoints, totalEvents, grouped, totalAttempts] =
        await Promise.all([
            prisma.endpoint.count(),
            prisma.webhookEvent.count(),
            prisma.webhookEvent.groupBy({
                by: ["status"],
                _count: { _all: true }
            }),
            prisma.deliveryAttempt.count()
        ]);

    const counts = {
        PENDING: 0,
        PROCESSING: 0,
        RETRYING: 0,
        DELIVERED: 0,
        FAILED: 0
    };

    for (const item of grouped) {
        counts[item.status] = item._count._all;
    }

    res.json({
        success: true,
        data: {
            endpoints,
            totalEvents,
            totalAttempts,
            pending: counts.PENDING,
            processing: counts.PROCESSING,
            retrying: counts.RETRYING,
            delivered: counts.DELIVERED,
            failed: counts.FAILED,
            successRate: totalEvents
                ? Number(
                    ((counts.DELIVERED / totalEvents) * 100)
                        .toFixed(2)
                )
                : 0
        }
    });
});

// Registered endpoints
router.get("/endpoints", async (req, res) => {
    const endpoints = await prisma.endpoint.findMany({
        omit: {
            signingSecret: true
        },
        include: {
            _count: {
                select: { events: true }
            }
        },
        orderBy: { createdAt: "desc" }
    });

    res.json({
        success: true,
        data: endpoints
    });
});

// Recent webhook events
router.get("/events", async (req, res) => {
    const events = await prisma.webhookEvent.findMany({
        take: 50,
        orderBy: { createdAt: "desc" },
        include: {
            endpoint: {
                select: {
                    name: true,
                    targetUrl: true
                }
            },
            _count: {
                select: { attempts: true }
            }
        }
    });

    res.json({
        success: true,
        data: events
    });
});

// Individual event and delivery history
router.get("/events/:eventId", async (req, res) => {
    const event = await prisma.webhookEvent.findUnique({
        where: {
            id: req.params.eventId
        },
        include: {
            endpoint: {
                select: {
                    name: true,
                    targetUrl: true
                }
            },
            attempts: {
                orderBy: { attemptNumber: "asc" }
            }
        }
    });

    if (!event) {
        throw new AppError("Event not found", 404);
    }

    res.json({
        success: true,
        data: event
    });
});

export default router;
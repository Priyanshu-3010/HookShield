import { Router } from "express";
import { prisma } from "../config/database.js";
import { AppError } from "../utils/AppError.js";
import type { Prisma } from "../generated/prisma/client.js";

const router = Router();

const statuses = [
    "PENDING",
    "PROCESSING",
    "RETRYING",
    "DELIVERED",
    "FAILED",
    "AWAITING_APPROVAL"
] as const;

// Dashboard statistics
router.get("/stats", async (_req, res) => {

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
        FAILED: 0,
        AWAITING_APPROVAL: 0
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
            awaitingApproval: counts.AWAITING_APPROVAL,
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
router.get("/endpoints", async (_req, res) => {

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

// Paginated and searchable webhook events
router.get("/events", async (req, res) => {

    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 50);

    if (
        !Number.isSafeInteger(page) ||
        page < 1 ||
        page > 100000 ||
        !Number.isSafeInteger(limit) ||
        limit < 1 ||
        limit > 100
    ) {
        throw new AppError("Invalid pagination parameters", 400);
    }

    const search = typeof req.query.search === "string"
        ? req.query.search.trim().slice(0, 120)
        : "";

    const rawStatus = typeof req.query.status === "string"
        ? req.query.status
        : "ALL";

    const status = statuses.find(value => value === rawStatus);

    if (rawStatus !== "ALL" && !status) {
        throw new AppError("Invalid event status", 400);
    }

    const where: Prisma.WebhookEventWhereInput = {};

    if (status) {
        where.status = status;
    }

    if (search) {
        where.OR = [
            {
                id: {
                    contains: search,
                    mode: "insensitive"
                }
            },
            {
                endpoint: {
                    is: {
                        name: {
                            contains: search,
                            mode: "insensitive"
                        }
                    }
                }
            },
            {
                payload: {
                    path: ["event"],
                    string_contains: search.toLowerCase()
                }
            }
        ];
    }

    const [events, total] = await Promise.all([
        prisma.webhookEvent.findMany({
            where,
            skip: (page - 1) * limit,
            take: limit,
            orderBy: [
                { createdAt: "desc" },
                { id: "desc" }
            ],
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
        }),
        prisma.webhookEvent.count({ where })
    ]);

    res.json({
        success: true,
        data: events,
        pagination: {
            page,
            limit,
            total,
            pages: Math.max(1, Math.ceil(total / limit))
        }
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

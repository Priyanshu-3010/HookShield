import { Router } from "express";
import { randomBytes } from "node:crypto";
import { prisma } from "../config/database.js";
import { AppError } from "../utils/AppError.js";

const router = Router();

router.post("/", async (req, res) => {
    const { name, targetUrl } = req.body ?? {};

    // Validate required fields
    if (typeof name !== "string" || !name.trim()) {
        throw new AppError("Endpoint name is required", 400);
    }

    if (typeof targetUrl !== "string" || !URL.canParse(targetUrl)) {
        throw new AppError("Invalid target URL", 400);
    }

    const url = new URL(targetUrl);

    if (!["http:", "https:"].includes(url.protocol)) {
        throw new AppError("Only HTTP and HTTPS URLs are allowed", 400);
    }

    // Temporary test user
    const user = await prisma.user.findUnique({
        where: {
            email: "developer@example.com"
        }
    });

    if (!user) {
        throw new AppError("Test user not found", 500);
    }

    // Generate a cryptographically secure signing secret
    const signingSecret = randomBytes(32).toString("hex");

    // Store endpoint in PostgreSQL
    const endpoint = await prisma.endpoint.create({
        data: {
            name: name.trim(),
            targetUrl: url.href,
            userId: user.id,
            signingSecret
        },
        omit: {
            signingSecret: true
        }
    });

    res.status(201).json({
        success: true,
        data: endpoint
    });
});

export default router;
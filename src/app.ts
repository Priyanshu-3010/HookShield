import express from "express";
import type { Request, Response } from "express";
import { env } from "./config/env.js";
import { errorHandler } from "./middlewares/errorHandler.js";
import { notFound } from "./middlewares/notFound.js";
import { prisma } from "./config/database.js";
import endpointRoutes from "./routes/endpoint.routes.js";
import ingestRoutes from "./routes/ingest.routes.js";
import dashboardRoutes from "./routes/dashboard.routes.js";
import paymentRoutes from "./routes/payment.routes.js";

const app = express();
app.use(express.json());

app.get("/", (req: Request, res: Response) => {
    res.status(200).json({
        message: "Welcome to HookShield"
    });
});

app.get("/health", async (req: Request, res: Response) => {
    await prisma.$queryRaw`SELECT 1`;

    res.status(200).json({
        status: "ok",
        service: "HookShield",
        database: "connected",
        uptime: process.uptime(),
        timestamp: new Date().toISOString()
    });
});

app.get("/api/v1/info", (req: Request, res: Response) => {
    res.status(200).json({
        "name": "HookShield",
        "version": "1.0.0",
        "environment": env.NODE_ENV,
        "status": "running"
    })
})

app.use("/api/v1/endpoints", endpointRoutes);
app.use("/api/v1/ingest", ingestRoutes);
app.use("/api/v1/dashboard", dashboardRoutes);
app.use("/api/v1/payments", paymentRoutes);
app.use(notFound);
app.use(errorHandler);
export default app;

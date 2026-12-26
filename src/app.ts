import express from "express";
import type { Request, Response } from "express";
import { env } from "./config/env.js";

const app = express();
app.use(express.json());

app.get("/", (req: Request, res: Response) => {
    res.status(200).json({
        message: "Welcome to HookShield"
    });
});

app.get("/health", (req: Request, res: Response) => {
    res.status(200).json({
        status: "ok",
        service: "HookShield",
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

export default app;

import express from "express";
import { prisma } from "../config/database.js";

const app = express();

app.use(express.json());

app.post("/webhooks", async (req, res) => {

    const eventId = req.get("X-Webhook-Id");

    if (!eventId) {
        res.status(400).json({
            success: false,
            message: "Missing webhook ID"
        });
        return;
    }

    const payload = req.body;

    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
        res.status(400).json({
            success: false,
            message: "Invalid payload"
        });
        return;
    }

    const result = await prisma.receiverEffect.createMany({
        data: [
            {
                eventId,
                payload
            }
        ],
        skipDuplicates: true
    });

    if (result.count === 0) {
        console.log("Duplicate webhook ignored:", eventId);

        res.status(200).json({
            success: true,
            duplicate: true,
            message: "Webhook already processed"
        });
        return;
    }

    console.log("Webhook processed:", eventId, payload);

    if (payload.simulateFailureAfterProcessing === true) {
        console.log("Simulating failure after processing:", eventId);

        res.status(503).json({
            success: false,
            message: "Simulated failure after processing"
        });

        return;
    }

    res.status(200).json({
        success: true,
        duplicate: false,
        message: "Webhook processed successfully"
    });
});

app.listen(4000, "127.0.0.1", () => {
    console.log("Mock receiver running on port 4000");
});
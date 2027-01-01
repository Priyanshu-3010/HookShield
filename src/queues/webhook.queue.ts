import { Queue } from "bullmq";
import { redis } from "../config/redis.js";

export interface WebhookJobData {
    eventId: string;
}

export const webhookQueue = new Queue<WebhookJobData>(
    "webhook-delivery",
    {
        connection: redis
    }
);
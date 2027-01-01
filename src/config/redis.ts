import { Redis } from "ioredis";
import { env } from "./env.js";

// Producer connection
export const redis = new Redis(env.REDIS_URL, {
    maxRetriesPerRequest: 1
});

// Worker connection
export const workerRedis = new Redis(env.REDIS_URL, {
    maxRetriesPerRequest: null
});

redis.on("error", (error: Error) => {
    console.error("Redis connection error:", error.message);
});

workerRedis.on("error", (error: Error) => {
    console.error("Worker Redis error:", error.message);
});
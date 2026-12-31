import app from "./app.js";
import { env } from "./config/env.js";
import { prisma } from "./config/database.js";

async function startServer(): Promise<void> {
    try {
        await prisma.$connect();

        console.log("PostgreSQL connected successfully");

        app.listen(env.PORT, () => {
            console.log(`HookShield server running on port ${env.PORT}`);
            console.log(`Environment: ${env.NODE_ENV}`);
        });

    } catch (error) {
        console.error("Failed to start server:", error);
        process.exit(1);
    }
}

startServer();
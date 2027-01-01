const PORT = Number(process.env.PORT ?? 3000);

const NODE_ENV = process.env.NODE_ENV ?? "development";

if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
    throw new Error("Invalid PORT configuration");
}

if (
    NODE_ENV !== "development" &&
    NODE_ENV !== "production" &&
    NODE_ENV !== "test"
) {
    throw new Error("Invalid NODE_ENV configuration");
}

const DATABASE_URL = process.env.DATABASE_URL;

if (!DATABASE_URL) {
    throw new Error("DATABASE_URL is required");
}

const REDIS_URL = process.env.REDIS_URL;

if (!REDIS_URL) {
    throw new Error("REDIS_URL is required");
}

export const env = {
    PORT,
    NODE_ENV,
    DATABASE_URL,
    REDIS_URL
};

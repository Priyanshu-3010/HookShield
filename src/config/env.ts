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

export const env = {
    PORT,
    NODE_ENV
};

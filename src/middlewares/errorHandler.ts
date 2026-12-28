import type { Request, Response, NextFunction } from "express";
import { AppError } from "../utils/AppError.js";

export function errorHandler(
    err: unknown,
    req: Request,
    res: Response,
    next: NextFunction
): void {

    // Handle malformed JSON requests
    if (
        err instanceof SyntaxError &&
        "type" in err &&
        err.type === "entity.parse.failed"
    ) {
        res.status(400).json({
            success: false,
            message: "Invalid JSON payload"
        });
        return;
    }

    // Check whether headers have already been sent
    if (res.headersSent) {
        next(err);
        return;
    }

    // Handle custom application errors
    if (err instanceof AppError) {
        res.status(err.statusCode).json({
            success: false,
            message: err.message
        });
        return;
    }

    // Log unexpected errors
    console.error("Unexpected error:", err);

    // Send generic response to client
    res.status(500).json({
        success: false,
        message: "Internal Server Error"
    });
}
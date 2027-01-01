import type { Request, Response, NextFunction } from "express";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";
import { AppError } from "../utils/errors";
import { logger } from "../utils/logger";

export function notFoundHandler(req: Request, res: Response) {
  res.status(404).json({
    success: false,
    error: { code: "NOT_FOUND", message: `Route not found: ${req.method} ${req.originalUrl}` },
  });
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  const requestId = (req as any).requestId as string | undefined;

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      error: { code: err.code, message: err.message, details: err.details, requestId },
    });
  }

  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid input",
        details: err.flatten().fieldErrors,
        requestId,
      },
    });
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      return res.status(409).json({
        success: false,
        error: { code: "UNIQUE_CONFLICT", message: "Record already exists with that unique field", requestId },
      });
    }
    if (err.code === "P2025") {
      return res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: "Record not found", requestId },
      });
    }
    if (err.code === "P1001" || err.code === "P2024") {
      logger.error({ requestId, code: err.code, path: req.originalUrl, err: err.message }, "Database connectivity/pool error");
      return res.status(503).json({
        success: false,
        error: {
          code: "DB_UNAVAILABLE",
          message: "Database temporarily busy. Please try again in a few seconds.",
          requestId,
        },
      });
    }
  }

  if (err instanceof Prisma.PrismaClientInitializationError) {
    logger.error({ requestId, path: req.originalUrl, err: err.message }, "Prisma initialization error");
    return res.status(503).json({
      success: false,
      error: {
        code: "DB_INIT_ERROR",
        message: "Database connection unavailable. Please try again shortly.",
        requestId,
      },
    });
  }

  // Surface Stripe API errors cleanly (invalid key, test/live mismatch, bad URL, etc.)
  const anyErr = err as { type?: string; code?: string; message?: string; statusCode?: number };
  if (typeof anyErr?.type === "string" && anyErr.type.startsWith("Stripe")) {
    logger.error(
      { requestId, path: req.originalUrl, stripeType: anyErr.type, stripeCode: anyErr.code, err: anyErr.message },
      "Stripe API error"
    );
    return res.status(502).json({
      success: false,
      error: {
        code: anyErr.code || "STRIPE_ERROR",
        message: anyErr.message || "Payment gateway error",
        requestId,
      },
    });
  }

  logger.error(
    {
      requestId,
      path: req.originalUrl,
      method: req.method,
      err: err instanceof Error ? err.message : String(err),
      stack: err instanceof Error ? err.stack : undefined,
    },
    "Unhandled API error"
  );

  res.status(500).json({
    success: false,
    error: { code: "INTERNAL_ERROR", message: "Internal server error", requestId },
  });
}

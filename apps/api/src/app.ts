import path from "path";
import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import { corsOrigins, env } from "./config/env";
import apiRoutes from "./routes";
import webhookRoutes from "./routes/webhook.routes";
import { activityLogger } from "./middleware/activity";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";
import { rateLimit } from "./middleware/rateLimit";
import { mongoSanitize, optionalAdminIpAllowlist } from "./middleware/security";
import {
  healthCheckHandler,
  metricsHandler,
  metricsMiddleware,
  readinessHandler,
  requestIdMiddleware,
} from "./middleware/observability";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);

  // Correlation ID + Prometheus metrics
  app.use(requestIdMiddleware);
  app.use(metricsMiddleware);

  // Strict security headers: CSP, HSTS, X-Content-Type-Options: nosniff, frameguard
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "https://challenges.cloudflare.com", "https://js.stripe.com"],
          frameSrc: ["'self'", "https://js.stripe.com", "https://challenges.cloudflare.com"],
          connectSrc: ["'self'", "https://api.stripe.com", ...corsOrigins],
          imgSrc: ["'self'", "data:", "https:"],
          styleSrc: ["'self'", "'unsafe-inline'"],
        },
      },
      hsts: { maxAge: 31536000, includeSubDomains: true, preload: true },
      noSniff: true,
      crossOriginResourcePolicy: { policy: "cross-origin" },
    })
  );

  // Strict CORS allowlist
  app.use(
    cors({
      origin(origin, cb) {
        if (!origin || corsOrigins.includes(origin)) return cb(null, true);
        cb(new Error(`Origin ${origin} blocked by CORS policy`));
      },
      credentials: true,
      methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
      allowedHeaders: [
        "Content-Type",
        "Authorization",
        "X-Request-ID",
        "X-Device-Fingerprint",
        "X-Turnstile-Token",
        "Stripe-Signature",
      ],
    })
  );

  // Health, readiness & Prometheus metrics endpoints
  app.get("/health", healthCheckHandler);
  app.get("/health/ready", readinessHandler);
  app.get("/metrics", (req, res, next) => {
    const token = process.env.METRICS_BEARER_TOKEN;
    if (env.NODE_ENV === "production" && token && req.headers.authorization !== `Bearer ${token}`) {
      return res.status(401).json({ error: "Unauthorized metrics scrape" });
    }
    return metricsHandler(req, res).catch(next);
  });

  // Webhooks MUST stay before express.json() so Stripe/PayPal HMAC verifies raw bytes
  app.use("/api/v1/webhooks", webhookRoutes);

  // Body parsing + MongoDB operator injection sanitizer
  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: true, limit: "1mb" }));
  app.use(cookieParser());
  app.use(mongoSanitize);

  // Global rate limit: 300 req/min/IP
  app.use("/api/v1", rateLimit({ keyPrefix: "global", windowSeconds: 60, maxRequests: 300 }));
  app.use("/api/v1", activityLogger);
  app.use("/api/v1/admin", optionalAdminIpAllowlist);

  // Static invoice PDFs (use signed S3/Cloudinary URLs in multi-node production)
  app.use("/uploads", express.static(path.resolve(process.cwd(), "uploads")));

  app.use("/api/v1", apiRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

import path from "path";
import dotenv from "dotenv";
import { z } from "zod";

// Load single root .env (works whether started from repo root or apps/api)
dotenv.config();
dotenv.config({ path: path.resolve(__dirname, "../../../../.env"), override: false });

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  WEB_URL: z.string().url().default("http://localhost:3000"),
  API_PUBLIC_URL: z.string().url().default("http://localhost:4000"),
  CORS_ORIGINS: z.string().default("http://localhost:3000"),

  DATABASE_URL: z
    .string()
    .min(1)
    .default("postgresql://venus_user:venus_dev_password@127.0.0.1:5432/venus_nexus"),
  DIRECT_URL: z.string().optional(),
  MONGODB_URI: z.string().min(1).default("mongodb://127.0.0.1:27017/venus_nexus_logs"),
  REDIS_URL: z.string().min(1).default("redis://127.0.0.1:6379/0"),

  JWT_SECRET: z.string().min(16).default("dev-venus-nexus-access-secret-key-min-32-chars!!"),
  JWT_REFRESH_SECRET: z.string().min(16).default("dev-venus-nexus-refresh-secret-key-min-32-chars!"),
  JWT_ACCESS_EXPIRES_IN: z.string().default("15m"),
  JWT_REFRESH_EXPIRES_DAYS: z.coerce.number().int().min(1).max(60).default(7),
  COOKIE_DOMAIN: z.string().optional(),
  COOKIE_SECURE: z
    .string()
    .optional()
    .transform((v) => v === "true"),

  STRIPE_SECRET_KEY: z.string().default("sk_test_stub"),
  STRIPE_WEBHOOK_SECRET: z.string().default("whsec_stub"),
  STRIPE_IDENTITY_RETURN_URL: z.string().default("http://localhost:3000/kyc?status=submitted"),

  PAYPAL_MODE: z.enum(["sandbox", "live"]).default("sandbox"),
  PAYPAL_CLIENT_ID: z.string().default(""),
  PAYPAL_SECRET: z.string().default(""),
  PAYPAL_WEBHOOK_ID: z.string().default(""),

  TURNSTILE_SECRET: z.string().default(""),
  TURNSTILE_BYPASS_DEV: z
    .string()
    .optional()
    .transform((v) => v !== "false"),

  AWS_REGION: z.string().default("us-east-1"),
  AWS_SES_FROM_EMAIL: z.string().default("no-reply@venusnexus.com"),
  AWS_ACCESS_KEY_ID: z.string().default(""),
  AWS_SECRET_ACCESS_KEY: z.string().default(""),

  STORAGE_PROVIDER: z.enum(["local", "s3", "cloudinary"]).default("local"),
  S3_BUCKET: z.string().default("venus-nexus-assets"),
  S3_REGION: z.string().default("us-east-1"),
  CLOUDINARY_URL: z.string().default(""),

  DEFAULT_COMMISSION_RATE: z.coerce.number().min(0.01).max(0.95).default(0.2),
  DEFAULT_REFERRAL_BONUS_USD: z.coerce.number().min(0).default(25),
  MIN_WITHDRAWAL_USD: z.coerce.number().min(1).default(2000),
  DAILY_GLOBAL_WITHDRAWAL_CAP_USD: z.coerce.number().min(1).default(50000),
  PER_USER_DAILY_WITHDRAWAL_CAP_USD: z.coerce.number().min(1).default(50000),
});

export const env = envSchema.parse(process.env);
export const corsOrigins = env.CORS_ORIGINS.split(",").map((s) => s.trim()).filter(Boolean);

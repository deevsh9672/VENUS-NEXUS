import express, { Router } from "express";
import * as ctrl from "../controllers/webhook.controller";

const router = Router();

// express.raw MUST run before express.json() for Stripe/PayPal HMAC signature verification
router.post("/stripe", express.raw({ type: "application/json" }), ctrl.stripe);
router.post("/paypal", express.raw({ type: "application/json" }), ctrl.paypal);

export default router;

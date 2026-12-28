import { Router } from "express";
import { completeAdSchema } from "../schemas";
import { requireAuth } from "../middleware/auth";
import { fraudCheck } from "../middleware/fraudCheck";
import { validateBody } from "../middleware/validate";
import { rateLimit } from "../middleware/rateLimit";
import * as ctrl from "../controllers/ads.controller";

const router = Router();
const adsRL = rateLimit({ keyPrefix: "ads", windowSeconds: 60, maxRequests: 30 });

router.get("/today", requireAuth, ctrl.getToday);
router.post("/:id/complete", requireAuth, adsRL, validateBody(completeAdSchema), fraudCheck("AD_COMPLETION"), ctrl.complete);

export default router;

import { Router } from "express";
import { requireAuth } from "../middleware/auth";
import * as ctrl from "../controllers/referral.controller";

const router = Router();

router.get("/link", requireAuth, ctrl.getLink);
router.get("/stats", requireAuth, ctrl.getStats);

export default router;

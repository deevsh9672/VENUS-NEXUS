import { Router } from "express";
import { requireAuth } from "../middleware/auth";
import * as ctrl from "../controllers/earnings.controller";

const router = Router();

router.get("/daily", requireAuth, ctrl.getDaily);
router.get("/history", requireAuth, ctrl.getHistory);

export default router;

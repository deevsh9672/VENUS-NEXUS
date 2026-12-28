import { Router } from "express";
import { requestWithdrawalSchema } from "../schemas";
import { requireAuth } from "../middleware/auth";
import { fraudCheck } from "../middleware/fraudCheck";
import { validateBody } from "../middleware/validate";
import { rateLimit } from "../middleware/rateLimit";
import * as ctrl from "../controllers/withdrawal.controller";

const router = Router();
const withdrawRL = rateLimit({ keyPrefix: "withdraw", windowSeconds: 60, maxRequests: 5 });

router.get("/limits", requireAuth, ctrl.getLimits);
router.post(
  "/request",
  requireAuth,
  withdrawRL,
  validateBody(requestWithdrawalSchema),
  fraudCheck("WITHDRAWAL"),
  ctrl.request
);
router.get("/history", requireAuth, ctrl.history);

export default router;

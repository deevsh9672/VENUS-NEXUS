import { Router } from "express";
import {
  adminCommissionSettingSchema,
  adminCreatePackageSchema,
  adminFlagUserSchema,
  adminKycDecisionSchema,
  adminReferralBonusSettingSchema,
  adminReferralDecisionSchema,
  adminUpdatePackageSchema,
  adminWithdrawalDecisionSchema,
  adminWithdrawalLimitsSchema,
} from "../schemas";
import { requireAuth, requireRole } from "../middleware/auth";
import { validateBody } from "../middleware/validate";
import { rateLimit } from "../middleware/rateLimit";
import * as ctrl from "../controllers/admin.controller";

const router = Router();
const adminRL = rateLimit({ keyPrefix: "admin", windowSeconds: 60, maxRequests: 60 });

router.use(requireAuth, requireRole("ADMIN", "SUPER_ADMIN"), adminRL);

router.get("/packages", ctrl.listPackages);
router.post("/packages", validateBody(adminCreatePackageSchema), ctrl.createPackage);
router.patch("/packages/:id", validateBody(adminUpdatePackageSchema), ctrl.updatePackage);
router.delete("/packages/:id", ctrl.deletePackage);

router.patch("/settings/commission", validateBody(adminCommissionSettingSchema), ctrl.updateCommission);
router.patch("/settings/referral-bonus", validateBody(adminReferralBonusSettingSchema), ctrl.updateReferralBonus);
router.patch("/settings/withdrawal-limits", validateBody(adminWithdrawalLimitsSchema), ctrl.updateWithdrawalLimits);

router.patch("/referrals/:id", validateBody(adminReferralDecisionSchema), ctrl.decideReferralBonus);

router.get("/withdrawals", ctrl.listWithdrawals);
router.patch("/withdrawals/:id", validateBody(adminWithdrawalDecisionSchema), ctrl.decideWithdrawal);

router.get("/users", ctrl.listUsers);
router.post("/users/:id/flag", validateBody(adminFlagUserSchema), ctrl.flagUser);
router.post("/users/:id/kyc", validateBody(adminKycDecisionSchema), ctrl.decideKyc);

router.get("/reports/financial", ctrl.financialReport);

export default router;

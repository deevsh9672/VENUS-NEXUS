import { Router } from "express";
import authRoutes from "./auth.routes";
import userRoutes from "./user.routes";
import packageRoutes from "./package.routes";
import adsRoutes from "./ads.routes";
import earningsRoutes from "./earnings.routes";
import referralRoutes from "./referral.routes";
import withdrawalRoutes from "./withdrawal.routes";
import adminRoutes from "./admin.routes";

const router = Router();

router.use("/auth", authRoutes);
router.use("/", userRoutes); // /me, /kyc/submit
router.use("/packages", packageRoutes);
router.use("/ads", adsRoutes);
router.use("/earnings", earningsRoutes);
router.use("/referral", referralRoutes);
router.use("/withdrawals", withdrawalRoutes);
router.use("/admin", adminRoutes);

export default router;

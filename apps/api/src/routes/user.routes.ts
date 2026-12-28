import { Router } from "express";
import { kycSubmitSchema } from "../schemas";
import { requireAuth } from "../middleware/auth";
import { validateBody } from "../middleware/validate";
import { validateUploadMetadata } from "../middleware/uploadPolicy";
import * as ctrl from "../controllers/user.controller";

const router = Router();

router.get("/me", requireAuth, ctrl.getMe);
router.post("/kyc/submit", requireAuth, validateUploadMetadata, validateBody(kycSubmitSchema), ctrl.submitKyc);

export default router;

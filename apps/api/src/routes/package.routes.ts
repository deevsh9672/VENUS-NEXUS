import { Router } from "express";
import { purchasePackageSchema } from "../schemas";
import { requireAuth } from "../middleware/auth";
import { validateBody } from "../middleware/validate";
import * as ctrl from "../controllers/package.controller";

const router = Router();

router.get("/", ctrl.listPackages);
router.post("/:id/purchase", requireAuth, validateBody(purchasePackageSchema), ctrl.purchasePackage);

export default router;

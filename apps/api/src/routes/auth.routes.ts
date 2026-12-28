import { Router } from "express";
import { loginSchema, registerSchema } from "../schemas";
import { validateBody } from "../middleware/validate";
import { rateLimit } from "../middleware/rateLimit";
import * as ctrl from "../controllers/auth.controller";

const router = Router();
const authRL = rateLimit({ keyPrefix: "auth", windowSeconds: 60, maxRequests: 10 });

router.post("/register", authRL, validateBody(registerSchema), ctrl.register);
router.post("/login", authRL, validateBody(loginSchema), ctrl.login);
router.post("/refresh", authRL, ctrl.refresh);
router.post("/logout", ctrl.logout);

export default router;

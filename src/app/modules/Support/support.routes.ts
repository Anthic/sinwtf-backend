import { UserRole } from "@prisma/client";
import express from "express";
import auth from "../../middlewares/auth";
import { SupportController } from "./support.controller";

const router = express.Router();

router.post(
  "/request-support",
  auth(),
  SupportController.requestSupport
);

router.get(
  "/get-support",
  // auth(UserRole.ADMIN),
  SupportController.getSupport
);

router.patch(
  "/update-support-status/:id",
  // auth(UserRole.ADMIN),
  SupportController.updateSupportStatus
);

export const SupportRoutes = router;

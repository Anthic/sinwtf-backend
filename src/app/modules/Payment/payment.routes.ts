import { UserRole } from "@prisma/client";
import express from "express";
import auth from "../../middlewares/auth";
import { PaymentController } from "./payment.controller";

const router = express.Router();

router.get(
  "/retrieve-owner-transactions",
  auth(UserRole.OWNER),
  PaymentController.RetriveOwnerTransaction
);

router.get(
  "/stripe-generate-onboarding-link",
  auth(),
  PaymentController.StripeGenerateOnboardingLink
);

router.post(
  "/create-owner-payment",
  auth(),
  PaymentController.CreateOwnerPayment
);

router.post(
  "/withdraw-cleaner-balance",
  auth(UserRole.CLEANER),
  PaymentController.withdrawCleanerBalance
);

router.post(
  "/transfer-owner-balance",
  auth(UserRole.ADMIN),
  PaymentController.TransferOwnerBalance
);

export const PaymentRoutes = router;

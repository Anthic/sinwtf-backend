import { UserRole } from "@prisma/client";
import express from "express";
import auth from "../../middlewares/auth";
import { AuthController } from "./auth.controller";
import { s3Uploader } from "../../../helpars/s3Bucket/fileUploadToS3";

const router = express.Router();

const fileUpload = s3Uploader.single("file");

export const updateCleaner = s3Uploader.fields([
  { name: "profile", maxCount: 1 }, // cleaner profile image
  { name: "governmentId", maxCount: 1 }, // governmentId profile image
  { name: "license", maxCount: 1 }, // license profile image
  { name: "business", maxCount: 10 }, // business photo images
]);

router.post("/registration", AuthController.registration);

router.post("/login-email-password", AuthController.loginUser);
router.post("/google-login", AuthController.loginWithGoogle);

router.post("/forgot-password", AuthController.forgetPassword);
router.post("/resend-otp", AuthController.resendOtp);

router.patch("/reset-password", auth(), AuthController.resetPassword);
router.patch("/change-password", auth(), AuthController.changePassword);

router.patch("/verify-otp", AuthController.verifyUserByOTP);

router.patch(
  "/logout",
  auth(UserRole.ADMIN, UserRole.CLEANER, UserRole.OWNER),
  AuthController.logOutUser
);

router.patch(
  "/update-owner",
  auth(UserRole.OWNER),
  fileUpload,
  AuthController.updateOwner
);

router.patch(
  "/update-cleaner",
  auth(UserRole.CLEANER),
  updateCleaner,
  AuthController.updateCleaner
);

router.get("/refresh-token", AuthController.refreshToken);

router.get(
  "/owner-profile",
  auth(UserRole.ADMIN, UserRole.CLEANER, UserRole.OWNER),
  AuthController.getOwnerProfile
);

router.get(
  "/cleaner-profile",
  auth(UserRole.CLEANER),
  AuthController.getCleanerProfile
);

export const AuthRoutes = router;

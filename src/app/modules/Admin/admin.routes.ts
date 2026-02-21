import { UserRole } from "@prisma/client";
import express from "express";
import { upload } from "../../../helpars/file/fileUploader";
import auth from "../../middlewares/auth";
import { AdminController } from "./admin.controller";

const router = express.Router();

const singleUpload = upload.single("image");

router.get("/get-users",auth(UserRole.ADMIN), AdminController.allUsers);
router.get("/get-cleaners",auth(UserRole.ADMIN), AdminController.GetCleaners);
router.get("/admin-stats",auth(UserRole.ADMIN), AdminController.AdminStats);
router.get("/get-refund-requests", AdminController.getRefundRequests); // auth(UserRole.ADMIN)
router.get("/get-owner-transactions", AdminController.RetriveAllOwnerTransactions); // auth(UserRole.ADMIN)
router.get("/get-cleaner-transactions", AdminController.RetriveAllCleanerTransactions); // auth(UserRole.ADMIN)

router.patch(
  "/update-status/:id",
  auth(UserRole.ADMIN),
  AdminController.updateStatus
);

router.patch(
  "/approved/:id",
  // auth(UserRole.ADMIN),
  AdminController.AdminApproped
);



export const AdminRoutes = router;

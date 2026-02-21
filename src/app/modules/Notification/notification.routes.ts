import { UserRole } from "@prisma/client";
import express from "express";
import auth from "../../middlewares/auth";
import { NotificationController } from "./notification.controller";

const router = express.Router();


router.get(
  "/owner-notifications",
  auth(UserRole.OWNER),
  NotificationController.getOwnerNotifications
);

router.get(
  "/cleaner-notifications",
  auth(),
  NotificationController.getCleanerNotifications
);

router.patch(
  "/toggle-notification",
  auth(),
  NotificationController.toggleNotification
);


export const NotificationRoutes = router;

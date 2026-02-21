import { UserRole } from "@prisma/client";
import express from "express";
import auth from "../../middlewares/auth";
import { s3Uploader } from "../../../helpars/s3Bucket/fileUploadToS3";
import { OfferController } from "./offer.controller";

const router = express.Router();

const fileUpload = s3Uploader.fields([{ name: "files", maxCount: 10 }]);

router.get(
  "/cleaner-offer",
  auth(UserRole.CLEANER),
  OfferController.CleanerOffer
);

router.get("/owner-offer", auth(UserRole.OWNER), OfferController.OwnerOffer);

router.get("/single-offer/:id", OfferController.SingleOffer);

router.patch(
  "/work-before/:id",
  auth(UserRole.CLEANER),
  fileUpload,
  OfferController.WorkBeforeUploadImage
);

router.patch(
  "/work-after/:id",
  auth(UserRole.CLEANER),
  fileUpload,
  OfferController.WorkAfterUploadImage
);

router.patch(
  "/owner-offer-cancel/:offerId",
  auth(UserRole.OWNER),
  OfferController.OwnerOfferCancel
);

router.patch(
  "/owner-offer-complete/:offerId",
  auth(UserRole.OWNER),
  OfferController.OwnerOfferComplete
);

export const OfferRoutes = router;

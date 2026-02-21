import { UserRole } from "@prisma/client";
import express from "express";
import { upload } from "../../../helpars/file/fileUploader";
import auth from "../../middlewares/auth";
import { OwnerController } from "./owner.controller";

const router = express.Router();

const singleUpload = upload.single("image");

router.post(
  "/create-rating",
  auth(UserRole.OWNER),
  singleUpload,
  OwnerController.createRating
);


export const OwnerRoutes = router;

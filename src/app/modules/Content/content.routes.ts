import { Router } from "express";
import { s3Uploader } from "../../../helpars/s3Bucket/fileUploadToS3";
import { ContentController } from "./content.controller";

const router = Router();

const fileUpload = s3Uploader.fields([{ name: "files", maxCount: 10 }]);

router.post("/create-banner", fileUpload, ContentController.createBanner);

router.get("/get-banner", ContentController.getBanner);

export const ContentRoutes = router;

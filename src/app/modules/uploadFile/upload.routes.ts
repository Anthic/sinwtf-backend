import { Router } from "express";
import { UploadController } from "./upload.controller";
import { s3Uploader } from "../../../helpars/s3Bucket/fileUploadToS3";

const router = Router();

const fileUpload = s3Uploader.fields([{ name: "files", maxCount: 10 }]);

router.post("/files", fileUpload, UploadController.uploadFiles);

export const UploadRoutes = router;

import { UserRole } from "@prisma/client";
import express from "express";
import { upload } from "../../../helpars/file/fileUploader";
import auth from "../../middlewares/auth";
import { CleanerController } from "./cleaner.controller";

const router = express.Router();

const singleUpload = upload.single("image");

router.get("/get-cleaner", auth(), CleanerController.getCleaner);
router.get("/cleaner-stats", auth(), CleanerController.CleanerStats);

router.get("/get-cleaner-by-id/:id", auth(), CleanerController.getCleanerById);

export const CleanerRoutes = router;

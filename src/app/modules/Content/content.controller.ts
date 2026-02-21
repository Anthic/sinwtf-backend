import { Request, Response } from "express";
import catchAsync from "../../../shared/catchAsync";
import ApiError from "../../../errors/ApiErrors";
import httpStatus from "http-status";
import { fileUploadToS3 } from "../../../helpars/s3Bucket/fileUploadToS3";
import sendResponse from "../../../shared/sendResponse";
import { ContentService } from "./content.service";

const createBanner = catchAsync(async (req: Request, res: Response) => {
  if (!req.files || !("files" in req.files)) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Files are missing");
  }

  const files = req.files as Record<string, Express.Multer.File[]>;

  const urls: string[] = [];

  for (const file of files.files) {
    const uploaded = await fileUploadToS3(
      "Upload Content",
      "content",
      file.originalname,
      file.mimetype,
      file.path
    );

    urls.push(uploaded);
  }

  const result = await ContentService.createBanner({ images: urls });

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Successfully Uploaded Banner",
    data: result,
  });
});

const getBanner = catchAsync(async (req: Request, res: Response) => {
  const result = await ContentService.getBanner();

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Successfully Get Banner",
    data: result,
  });
});

export const ContentController = {
  createBanner,
  getBanner
};

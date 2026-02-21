import { Request, Response } from "express";
import httpStatus from "http-status";
import catchAsync from "../../../shared/catchAsync";
import ApiError from "../../../errors/ApiErrors";
import { fileUploadToS3 } from "../../../helpars/s3Bucket/fileUploadToS3";
import sendResponse from "../../../shared/sendResponse";

const uploadFiles = catchAsync(async (req: Request, res: Response) => {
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

  sendResponse(res, {
    statusCode: httpStatus.CREATED,
    success: true,
    message: "Files uploaded successfully",
    data: urls,
  });
});

export const UploadController = {
  uploadFiles,
};

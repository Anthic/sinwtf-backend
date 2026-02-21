import { Request, Response } from "express";
import catchAsync from "../../../shared/catchAsync";
import pick from "../../../shared/pick";
import { OfferService } from "./offer.service";
import { paginationFields } from "../../../constants/pagination";
import sendResponse from "../../../shared/sendResponse";
import httpStatus from "http-status";
import ApiError from "../../../errors/ApiErrors";
import { fileUploadToS3 } from "../../../helpars/s3Bucket/fileUploadToS3";

const CleanerOffer = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user.id;
  const options = pick(req.query, paginationFields);
  const filters = pick(req.query, ["searchTerm", "offerStatus"]);

  const result = await OfferService.CleanerOffer(userId, filters, options);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Retrive cleaner offers successfully",
    meta: result.meta,
    data: result.data,
  });
});

const OwnerOffer = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user.id;
  const options = pick(req.query, paginationFields);
  const filters = pick(req.query, ["searchTerm", "offerStatus"]);

  const result = await OfferService.OwnerOffer(userId, filters, options);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Retrive owner offers successfully",
    meta: result.meta,
    data: result.data,
  });
});

const SingleOffer = catchAsync(async (req: Request, res: Response) => {
  const id = req.params.id;
  const result = await OfferService.SingleOffer(id);
  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Retrive single offer successfully",
    data: result,
  });
});

const WorkBeforeUploadImage = catchAsync(
  async (req: Request, res: Response) => {
    const id = req.params.id;
    const cleanerId = req.user.id;

    if (!req.files || !("files" in req.files)) {
      throw new ApiError(httpStatus.BAD_REQUEST, "Files are missing");
    }

    const files = req.files as Record<string, Express.Multer.File[]>;

    const urls: string[] = [];

    for (const file of files.files) {
      const uploaded = await fileUploadToS3(
        "offer",
        "work-before",
        file.originalname,
        file.mimetype,
        file.path
      );

      urls.push(uploaded);
    }

    const result = await OfferService.WorkBeforeUploadImage(
      id,
      cleanerId,
      urls
    );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Successfully start work",
      data: result,
    });
  }
);

const WorkAfterUploadImage = catchAsync(async (req: Request, res: Response) => {
  const id = req.params.id;
  const cleanerId = req.user.id;

  if (!req.files || !("files" in req.files)) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Files are missing");
  }

  const files = req.files as Record<string, Express.Multer.File[]>;

  const urls: string[] = [];

  for (const file of files.files) {
    const uploaded = await fileUploadToS3(
      "offer",
      "work-before",
      file.originalname,
      file.mimetype,
      file.path
    );

    urls.push(uploaded);
  }

  const result = await OfferService.WorkAfterUploadImage(id, cleanerId, urls);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Successfully finished work",
    data: result,
  });
});

const OwnerOfferCancel = catchAsync(async (req: Request, res: Response) => {
  const ownerId = req.user.id;
  const offerId = req.params.offerId;

  const result = await OfferService.OwnerOfferCancel(ownerId, offerId);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Refund request send successfully",
    data: result,
  });
});
const OwnerOfferComplete = catchAsync(async (req: Request, res: Response) => {
  const offerId = req.params.offerId;
  const ownerId = req.user.id;

  const result = await OfferService.OwnerOfferComplete(offerId, ownerId);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Successfully completed offer",
    data: result,
  });
});

export const OfferController = {
  CleanerOffer,
  OwnerOffer,
  WorkBeforeUploadImage,
  WorkAfterUploadImage,
  OwnerOfferCancel,
  OwnerOfferComplete,
  SingleOffer,
};

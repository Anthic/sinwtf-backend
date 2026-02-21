import { Request, Response } from "express";
import catchAsync from "../../../shared/catchAsync";
import pick from "../../../shared/pick";
import { paginationFields } from "../../../constants/pagination";
import { CleanerService } from "./cleaner.service";
import sendResponse from "../../../shared/sendResponse";
import httpStatus from "http-status";

const getCleaner = catchAsync(async (req: Request, res: Response) => {
  const options = pick(req.query, paginationFields);
  const userId = req.user.id;
  const filters = pick(req.query, ["searchTerm", "serviceCategory"]);

  const result = await CleanerService.getCleaner(filters, options, userId);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "All cleaners retrieved successfully",
    meta: result.meta,
    data: result.data,
  });
});

const CleanerStats = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user.id;

  const result = await CleanerService.CleanerStats(userId);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Retrive cleaner stats successfully",
    data: result,
  });
});

const getCleanerById = catchAsync(async (req: Request, res: Response) => {
  const userId = req.params.id;

  const result = await CleanerService.getCleanerById(userId);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Retrive cleaner successfully",
    data: result,
  });
});

export const CleanerController = {
  getCleaner,
  CleanerStats,
  getCleanerById,
};

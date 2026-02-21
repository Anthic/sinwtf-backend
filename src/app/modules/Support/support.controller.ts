import { Request, Response } from "express";
import catchAsync from "../../../shared/catchAsync";
import sendResponse from "../../../shared/sendResponse";
import httpStatus from "http-status";
import { SupportService } from "./support.service";
import pick from "../../../shared/pick";
import { paginationFields } from "../../../constants/pagination";

const requestSupport = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user.id;
  const { query } = req.body;
  
  const result = await SupportService.createSupport(userId, query);
  sendResponse(res, {
    statusCode: httpStatus.CREATED,
    success: true,
    message: "Support request submitted successfully",
    data: result,
  });
});

const getSupport = catchAsync(async (req: Request, res: Response) => {
  const filters = pick(req.query, ["searchTerm"]);
  const options = pick(req.query, paginationFields);
  
  const result = await SupportService.getAllSupports(filters, options);
  
  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Support queries retrieved successfully",
    meta: result.meta,
    data: result.data,
  });
});

const updateSupportStatus = catchAsync(async (req: Request, res: Response) => {
  const { id } = req.params;
  const { supportStatus } = req.body;
  
  const result = await SupportService.updateSupportStatus(id, supportStatus);
  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Support status updated successfully",
    data: result,
  });
});

export const SupportController = {
  requestSupport,
  getSupport,
  updateSupportStatus
};

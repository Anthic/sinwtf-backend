import { Request, Response } from "express";
import httpStatus from "http-status";
import config from "../../../config";
import { paginationFields } from "../../../constants/pagination";
import catchAsync from "../../../shared/catchAsync";
import pick from "../../../shared/pick";
import sendResponse from "../../../shared/sendResponse";
import { AdminService } from "./admin.service";

const allUsers = catchAsync(async (req: Request, res: Response) => {
  const options = pick(req.query, paginationFields);
  const filters = pick(req.query, ["searchTerm", "role"]);

  const result = await AdminService.allUsers(filters, options);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "All users retrieved successfully",
    meta: result.meta,
    data: result.data,
  });
});

const GetCleaners = catchAsync(async (req: Request, res: Response) => {
  const options = pick(req.query, paginationFields);
  const filters = pick(req.query, ["searchTerm"]);

  const result = await AdminService.GetCleaners(filters, options);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "All cleaners retrieved successfully",
    meta: result.meta,
    data: result.data,
  });
});

const updateStatus = catchAsync(async (req: Request, res: Response) => {
  const userId = req.params.id;
  const status = req.body.status;

  const result = await AdminService.updateStatus(userId, status);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "User status updated successfully",
    data: result,
  });
});

const AdminApproped = catchAsync(async (req: Request, res: Response) => {
  const userId = req.params.id;
  const status = req.body.status;

  const result = await AdminService.AdminApproped(userId);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "User status updated successfully",
    data: result,
  });
});

const AdminStats = catchAsync(async (req: Request, res: Response) => {
  const result = await AdminService.AdminStats();

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Admin stats retrieved successfully",
    data: result,
  });
});

const getRefundRequests = catchAsync(async (req: Request, res: Response) => {
  const options = pick(req.query, paginationFields);
  const filters = pick(req.query, [
    "searchTerm",
    "ownerStatus",
    "cleanerStatus",
  ]);

  const result = await AdminService.getRefundRequests(filters, options);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Refund requests retrieved successfully",
    meta: result.meta,
    data: result.data,
  });
});

const RetriveAllOwnerTransactions = catchAsync(async (req: Request, res: Response) => {

  const options = pick(req.query, paginationFields);
  const filters = pick(req.query, [
    "searchTerm"
  ]);

  const result = await AdminService.RetriveAllOwnerTransactions(filters, options);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Owner transactions retrieved successfully",
    data: result,
  });
});

const RetriveAllCleanerTransactions = catchAsync(async (req: Request, res: Response) => {

  const options = pick(req.query, paginationFields);
  const filters = pick(req.query, [
    "searchTerm"
  ]);

  const result = await AdminService.RetriveAllCleanerTransactions(filters, options);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Cleaner transactions retrieved successfully",
    data: result,
  });
});

export const AdminController = {
  allUsers,
  updateStatus,
  GetCleaners,
  AdminApproped,
  AdminStats,
  getRefundRequests,
  RetriveAllOwnerTransactions,
  RetriveAllCleanerTransactions,
};

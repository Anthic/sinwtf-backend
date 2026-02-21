import { Request, Response } from "express";
import catchAsync from "../../../shared/catchAsync";
import pick from "../../../shared/pick";
import { paginationFields } from "../../../constants/pagination";
import sendResponse from "../../../shared/sendResponse";
import httpStatus from "http-status";
import { NotificationService } from "./notification.servive";


const getOwnerNotifications = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user.id;
  const options = pick(req.query, paginationFields);
  const filters = pick(req.query, ["searchTerm", "offerStatus"]);

  const result = await NotificationService.getOwnerNotifications(userId, filters, options);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Retrive owner notifications successfully",
    meta: result.meta,
    data: result.data,
  });
});

const getCleanerNotifications = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user.id;
  const options = pick(req.query, paginationFields);
  const filters = pick(req.query, ["searchTerm", "offerStatus"]);

  const result = await NotificationService.getCleanerNotifications(userId, filters, options);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Retrive cleaner notifications successfully",
    meta: result.meta,
    data: result.data,
  });
});

const toggleNotification  = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user.id;
  const updatedUser = await NotificationService.toggleNotification(userId);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Notification toggle successfully",
    data: updatedUser,
  });
});



export const NotificationController = {
    getOwnerNotifications,
    getCleanerNotifications,
    toggleNotification
};

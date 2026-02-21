import { Request, Response } from "express";
import catchAsync from "../../../shared/catchAsync";
import sendResponse from "../../../shared/sendResponse";
import httpStatus from "http-status";
import { OwnerService } from "./owner.service";

const createRating = catchAsync(async (req: Request, res: Response) => {
  const ownerId = req.user.id;
  const result = await OwnerService.createRating(ownerId, req.body);
  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Rating created successfully",
    data: result,
  });
});



export const OwnerController = { createRating };

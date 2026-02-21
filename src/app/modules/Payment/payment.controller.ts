import { Request, Response } from "express";
import catchAsync from "../../../shared/catchAsync";
import sendResponse from "../../../shared/sendResponse";
import httpStatus from "http-status";
import { PaymentServices } from "./payment.service";
import pick from "../../../shared/pick";
import { paginationFields } from "../../../constants/pagination";

const CreateOwnerPayment = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user.id;
  const result = await PaymentServices.CreateOwnerPayment(userId, req.body);
  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Payment created successfully",
    data: result,
  });
});

const StripeGenerateOnboardingLink = catchAsync(
  async (req: Request, res: Response) => {
    const userId = req.user.id;
    const result = await PaymentServices.StripeGenerateOnboardingLink(userId);
    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Stripe onboarding link generated successfully",
      data: result,
    });
  }
);

const RetriveOwnerTransaction = catchAsync(
  async (req: Request, res: Response) => {
    const userId = req.user.id;

    const options = pick(req.query, paginationFields);
    const filters = pick(req.query, ["searchTerm", "price"]);

    const result = await PaymentServices.RetriveOwnerTransaction(
      userId,
      filters,
      options
    );
    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Transaction retrieved successfully",
      data: result,
    });
  }
);

const withdrawCleanerBalance = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user.id;
  const { amount } = req.body;
  
  const result = await PaymentServices.withdrawCleanerBalance(userId, amount);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Balance transfer successfully",
    data: result,
  });
});


const TransferOwnerBalance = catchAsync(async (req: Request, res: Response) => {
  const { requestedById, offerId, amount } = req.body;
  
  const result = await PaymentServices.TransferOwnerBalance(requestedById, offerId, amount);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Balance transfer successfully",
    data: result,
  });
});

export const PaymentController = {
  CreateOwnerPayment,
  StripeGenerateOnboardingLink,
  RetriveOwnerTransaction,
  withdrawCleanerBalance,
  TransferOwnerBalance
};

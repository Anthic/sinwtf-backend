import httpStatus from "http-status";
import ApiError from "../../../errors/ApiErrors";
import {
  BalanceTransfer,
  checkPaymentStatus,
  createPaymentIntent,
  createStripeAccount,
  generateAccountLink,
  updateStripeAccountStatus,
} from "../../../helpars/stripe/stripe";
import { ICardPaymentDetails } from "./payment.interface";
import prisma from "../../../shared/prisma";
import { MessageType, Offer, OfferStatus, PaymentStatus, Prisma, RefundStatus } from "@prisma/client";
import { IPaginationOptions } from "../../../interfaces/paginations";
import { paginationHelpers } from "../../../utils/paginationHelper";
import { NotificationService } from "../Notification/notification.servive";

const CreateOwnerPayment = async (
  userId: string,
  payload: ICardPaymentDetails
) => {
  const { offerId, paymentMethodId } = payload;

  console.log(offerId, paymentMethodId);

  const owner = await prisma.user.findUnique({
    where: {
      id: userId,
    },
    include: {
      owners: true,
    },
  });

  if (!owner) {
    throw new ApiError(httpStatus.NOT_FOUND, "Owner not found");
  }

  const offer = await prisma.offer.findUnique({
    where: {
      id: offerId,
    },
    include: {
      sender: true,
    }
  });

  if (!offer) {
    throw new ApiError(httpStatus.NOT_FOUND, "Offer not found");
  }

  if (offer.paymentStatus === PaymentStatus.COMPLETED) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Payment already completed");
  }

  const paymentIntent = await createPaymentIntent(offer.price, paymentMethodId);
  const PaymentStatustus = await checkPaymentStatus(paymentIntent.id);

  if (PaymentStatustus.status === "succeeded") {
    const tx = await prisma.$transaction(async (tx) => {
      //
      await tx.offer.update({
        where: {
          id: offerId,
        },
        data: {
          paymentStatus: PaymentStatus.COMPLETED,
          offerStatus: OfferStatus.ACCEPTED,
        },
      });

      // Update Owner wallet (Sender)
      await tx.owner.update({
        where: {
          userId: userId,
        },
        data: {
          wallet: {
            increment: offer.price,
          },
        },
      });

      // Create payment record
      await tx.ownerPayment.create({
        data: {
          offerId: offerId,
          senderId: userId,
          receiverId: offer.receiverId,
          price: offer.price,
        },
      });

      // Send COMPLETE_JOB notification via FCM
      await NotificationService.OfferNotification(
        offer.id,
        offer.title,
        "PAYMENT_SUCCESS",
        offer.senderId,
        offer.sender.fcmToken || ""
      );
    });
  }

  return PaymentStatustus;
};

const StripeGenerateOnboardingLink = async (userId: string) => {
  const user = await prisma.user.findUnique({
    where: {
      id: userId,
    },
    include: {
      cleaners: true,
    },
  });

  if (!user) {
    throw new ApiError(httpStatus.NOT_FOUND, "Cleaner not found");
  }

  const stripeAccountId = user.stripeAccountId;


  if (stripeAccountId) {
    const account = await updateStripeAccountStatus(stripeAccountId);
    if (account.charges_enabled && account.details_submitted) {
      await prisma.user.update({
        where: {
          id: userId,
        },
        data: {
          stripeDetailsSubmitted: true,
          stripePayoutsEnabled: true,
        },
      });
      return "Profile already completed";
    }
  }

  const generateAccount = await generateAccountLink(stripeAccountId || "");
  return generateAccount;
};

const RetriveOwnerTransaction = async (
  userId: string,
  filters: {
    searchTerm?: string;
    price?: number;
  },
  options: IPaginationOptions
) => {
  const { limit, page, skip, sortBy, sortOrder } =
    paginationHelpers.calculatePagination(options);
  const { searchTerm, price } = filters;

  const andConditions: Prisma.OwnerPaymentWhereInput[] = [{ senderId: userId }];

  if (price) {
    andConditions.push({
      price: price,
    });
  }

  const whereConditions =
    andConditions.length > 0 ? { AND: andConditions } : {};

  const payment = await prisma.ownerPayment.findMany({
    where: {
      ...whereConditions,
    },
    skip,
    take: limit,
    orderBy:
      sortBy && sortOrder
        ? { [sortBy]: sortOrder }
        : {
            createdAt: "desc",
          },
  });

  const total = await prisma.ownerPayment.count({
    where: {
      AND: andConditions,
    },
  });

  return {
    meta: {
      total,
      page,
      limit,
    },
    data: payment,
  };
};

const withdrawCleanerBalance = async (cleanerId: string, amount: number) => {

  const cleaner = await prisma.user.findUnique({
    where: {
      id: cleanerId,
    },
    include: {
      cleaners: true,
    },
  });

  if (!cleaner) {
    throw new ApiError(httpStatus.NOT_FOUND, "Cleaner not found");
  }

  if (!cleaner.stripeDetailsSubmitted && !cleaner.stripePayoutsEnabled) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Stripe account not completed");
  }

  if (cleaner.cleaners[0]?.wallet < amount) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Insufficient balance");
  }



  const transfer = await BalanceTransfer(
    amount,
    cleaner.stripeAccountId || ""
  );

  if (transfer.id) {
    // If Clener need to update wallet
    await prisma.cleaner.update({
      where: {
        userId: cleanerId,
      },
      data: {
        wallet: {
          decrement: amount,
        },
      },
    });
  
    // Create transfer record
    await prisma.cleanerPayment.create({
      data: {
        userId: cleanerId,
        price: amount,
        transferId: transfer.id,
      },
    });
  }

  return transfer;
};

const TransferOwnerBalance = async (requestedById: string, offerId: string, amount: number) => {
    const existingRefund = await prisma.refundRequest.findUnique({
    where: {
      requestedById_offerId: {
        requestedById: requestedById,
        offerId: offerId,
      },
    },
  });

  if (!existingRefund) {
    throw new ApiError(httpStatus.NOT_FOUND, "Refund request not found");
  }

  const owner = await prisma.user.findUnique({
    where: {
      id: existingRefund.requestedById,
    },
    include: {
      owners: true,
    },
  });

  if (!owner) {
    throw new ApiError(httpStatus.NOT_FOUND, "Owner not found");
  }

  if (!owner.stripeDetailsSubmitted && !owner.stripePayoutsEnabled) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Stripe account not completed");
  }


  const transfer = await BalanceTransfer(
    amount,
    owner.stripeAccountId || ""
  );

  if (transfer.id) {

      const ownerStatus =
    amount === existingRefund.ownerAmount
      ? RefundStatus.REFUNDED
      : RefundStatus.PARTIAL_REFUNDED;

    // Update Refund request
    await prisma.refundRequest.update({
      where: {
      id: existingRefund.id
      },
      data: {
        ownerStatus: ownerStatus,
      },
    });
  }

  return transfer;
}

export const PaymentServices = {
  CreateOwnerPayment,
  StripeGenerateOnboardingLink,
  RetriveOwnerTransaction,
  withdrawCleanerBalance,
  TransferOwnerBalance
};

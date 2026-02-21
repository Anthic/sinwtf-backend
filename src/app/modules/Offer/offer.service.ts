import {
  OfferStatus,
  Prisma,
  MessageType,
  PaymentStatus,
} from "@prisma/client";
import { IPaginationOptions } from "../../../interfaces/paginations";
import prisma from "../../../shared/prisma";
import { paginationHelpers } from "../../../utils/paginationHelper";
import ApiError from "../../../errors/ApiErrors";
import httpStatus from "http-status";
import { sendSocketNotification } from "../../../helpars/Socket/socketHelper";
import { NotificationService } from "../Notification/notification.servive";

const CleanerOffer = async (
  userId: string,
  filters: {
    searchTerm?: string;
    offerStatus?: OfferStatus;
  },
  options: IPaginationOptions
) => {
  const { limit, page, skip, sortBy, sortOrder } =
    paginationHelpers.calculatePagination(options);
  const { searchTerm } = filters;

  const andConditions: Prisma.OfferWhereInput[] = [{ senderId: userId }];

  if (searchTerm) {
    andConditions.push({
      OR: [
        { title: { contains: searchTerm, mode: "insensitive" } },
        { description: { contains: searchTerm, mode: "insensitive" } },
      ],
    });
  }

  if (filters.offerStatus) {
    andConditions.push({
      offerStatus: filters.offerStatus,
    });
  }

  const whereConditions =
    andConditions.length > 0 ? { AND: andConditions } : {};

  const users = await prisma.offer.findMany({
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

  const total = await prisma.offer.count({
    where: {
      ...whereConditions,
    },
  });

  return {
    meta: {
      page,
      limit,
      total,
    },
    data: users,
  };
};

const OwnerOffer = async (
  userId: string,
  filters: {
    searchTerm?: string;
    offerStatus?: OfferStatus;
  },
  options: IPaginationOptions
) => {
  const { limit, page, skip, sortBy, sortOrder } =
    paginationHelpers.calculatePagination(options);
  const { searchTerm } = filters;

  const andConditions: Prisma.OfferWhereInput[] = [{ receiverId: userId }];

  if (searchTerm) {
    andConditions.push({
      OR: [
        { title: { contains: searchTerm, mode: "insensitive" } },
        { description: { contains: searchTerm, mode: "insensitive" } },
      ],
    });
  }

  // If status
  if (filters.offerStatus) {
    andConditions.push({
      offerStatus: filters.offerStatus,
    });
  }

  const whereConditions =
    andConditions.length > 0 ? { AND: andConditions } : {};

  const users = await prisma.offer.findMany({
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

  const total = await prisma.offer.count({
    where: {
      ...whereConditions,
    },
  });

  return {
    meta: {
      page,
      limit,
      total,
    },
    data: users,
  };
};

const SingleOffer = async (id: string) => {
  const offer = await prisma.offer.findUnique({
    where: {
      id: id,
    },
  });

  if (!offer) {
    throw new ApiError(httpStatus.NOT_FOUND, "Offer not found");
  }

  return offer;
};

const WorkBeforeUploadImage = async (
  id: string,
  cleanerId: string,
  workBefore: string[]
) => {
  const offer = await prisma.offer.findUnique({
    where: {
      id: id,
    },
    include: {
      sender: true,
      receiver: true,
    },
  });

  if (!offer) {
    throw new ApiError(httpStatus.NOT_FOUND, "Offer not found");
  }

  if (offer.workStarted === true) {
    return { message: "You have already started the work" };
  }

  if (offer.senderId !== cleanerId) {
    throw new ApiError(
      httpStatus.NOT_FOUND,
      "You are not able to upload before work photos"
    );
  }

  // Update the offer with before work photos
  const work = await prisma.offer.update({
    where: {
      id: offer.id,
    },
    data: {
      beforeWorkPhoto: workBefore,
      workStarted: true,
    },
  });

  // Send START_JOB notification via WebSocket
  try {
    await sendSocketNotification(
      offer.chatId,
      offer.senderId, // cleaner (sender)
      offer.receiverId, // owner (receiver)
      MessageType.START_JOB,
      "The cleaner has started the job and uploaded before-work images."
    );

    // Send START_JOB notification via FCM
    await NotificationService.OfferNotification(
      offer.id,
      offer.title,
      MessageType.START_JOB,
      offer.receiverId,
      offer.receiver.fcmToken || ""
    );

    console.log(`✅ START_JOB notification sent for offer ${offer.id}`);
  } catch (error) {
    console.error("❌ Error sending START_JOB notification:", error);
    // Don't throw error here, the work is already saved
    // Just log the error and continue
  }

  return { work };
};

const WorkAfterUploadImage = async (
  id: string,
  cleanerId: string,
  workAfter: string[]
) => {
  const offer = await prisma.offer.findUnique({
    where: {
      id: id,
    },
    include: {
      receiver: true,
    }
  });

  if (!offer) {
    throw new ApiError(httpStatus.NOT_FOUND, "Offer not found");
  }

  if (offer.senderId !== cleanerId) {
    throw new ApiError(
      httpStatus.NOT_FOUND,
      "You are not able to upload after work photos"
    );
  }

  if (offer.workFinished === true) {
    return { message: "You have already finished the work" };
  }

  const work = await prisma.offer.update({
    where: {
      id: offer.id,
    },
    data: {
      afterWorkPhoto: workAfter,
      // status: OfferStatus.COMPLETED,
      workFinished: true,
    },
  });

  // Send COMPLETE_JOB notification via WebSocket
  try {
    await sendSocketNotification(
      offer.chatId,
      offer.senderId, // cleaner (sender)
      offer.receiverId, // owner (receiver)
      MessageType.COMPLETE_JOB,
      "The cleaner has completed the job and uploaded after-work images."
    );

    // Send COMPLETE_JOB notification via FCM
    await NotificationService.OfferNotification(
      offer.id,
      offer.title,
      MessageType.COMPLETE_JOB,
      offer.receiverId,
      offer.receiver.fcmToken || ""
    );

    console.log(`✅ COMPLETE_JOB notification sent for offer ${offer.id}`);
  } catch (error) {
    console.error("❌ Error sending COMPLETE_JOB notification:", error);
    // Don't throw error here, the work is already saved
    // Just log the error and continue
  }

  return { work };
};

const OwnerOfferCancel = async (ownerId: string, offerId: string) => {
  const existingRefund = await prisma.refundRequest.findUnique({
    where: {
      requestedById_offerId: {
        requestedById: ownerId,
        offerId: offerId,
      },
    },
  });

  if (existingRefund) {
    return { message: "You have already requested refund for this offer." };
  }

  const offer = await prisma.offer.findUnique({
    where: {
      id: offerId,
    },
    include: {
      sender: true,
    }
  });

  if(ownerId !== offer?.receiverId){
    return { message: "You are not authorized to request refund for this offer." };
  }

  if(offer.paymentStatus !== PaymentStatus.COMPLETED){
    return { message: "You are not authorized to request refund for this offer." };
  }

  const refundRequest = await prisma.refundRequest.create({
    data: {
      offerId: offerId,
      requestedById: ownerId,
    },
  });

    // Send CANCEL_JOB notification via FCM
    await NotificationService.OfferNotification(
      offer.id,
      offer.title,
      MessageType.CANCEL_JOB,
      offer.senderId,
      offer.sender.fcmToken || ""
    );

  return refundRequest;
};

const OwnerOfferComplete = async (offerId: string, ownerId: string) => {
  const offer = await prisma.offer.findUnique({
    where: { id: offerId },
    include: {
      sender: true,
    }
  });

  if (!offer) {
    throw new ApiError(httpStatus.NOT_FOUND, "Offer not found");
  }

  if (offer.receiverId !== ownerId) {
    throw new ApiError(
      httpStatus.UNAUTHORIZED,
      "You are not able to complete this order"
    );
  }

  if (offer.paymentStatus !== PaymentStatus.COMPLETED) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Order not paid");
  }

  if (offer.offerStatus === OfferStatus.COMPLETED) {
    return { message: "Order already completed" };
  }

  const result = await prisma.$transaction(async (tx) => {
    // 1️⃣ Mark offer completed
    const work = await tx.offer.update({
      where: { id: offer.id },
      data: {
        offerStatus: OfferStatus.COMPLETED,
      },
    });

    console.log(offer.senderId);


    // 2️⃣ Credit cleaner wallet
    await tx.cleaner.update({
      where: { userId: offer.senderId },
      data: {
        wallet: {
          increment: offer.price, // cents preferred
        },
      },
    });

    return work;
  });

  // 🔔 Send socket notification (outside transaction)
  try {
    await sendSocketNotification(
      offer.chatId,
      offer.receiverId,
      offer.senderId,
      MessageType.COMPLETE_JOB,
      "The owner has completed the job."
    );


    // Send COMPLETE_JOB notification via FCM
    await NotificationService.OfferNotification(
      offer.id,
      offer.title,
      MessageType.COMPLETE_JOB,
      offer.senderId,
      offer.sender.fcmToken || ""
    );

  } catch (error) {
    console.error("❌ Error sending COMPLETE_JOB notification:", error);
  }

  return { work: result };
};

export const OfferService = {
  CleanerOffer,
  OwnerOffer,
  WorkBeforeUploadImage,
  WorkAfterUploadImage,
  OwnerOfferCancel,
  OwnerOfferComplete,
  SingleOffer,
};

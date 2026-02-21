import prisma from "../../../shared/prisma";
import admin from "../../../helpars/firebase/firebase";
import { OfferStatus, Prisma } from "@prisma/client";
import { IPaginationOptions } from "../../../interfaces/paginations";
import { paginationHelpers } from "../../../utils/paginationHelper";

const CreateCallNotification = async (
  callId: string,
  callerName: string,
  notificationType: string,
  receiverId: string,
  fcmToken?: string
) => {
  console.log("Sending call notification...");

  if (!fcmToken) {
    console.log("FCM token is null");
    return { success: false, message: "FCM token is null" };
  }

  const message = {
    notification: {
      title: `${callerName} is calling`,
      body: "Tap to answer the call",
    },
    data: {
      callId,
      notificationType,
      callerName,
      receiverId,
    },
    android: {
      notification: {
        channelId: "default_channel",
        sound: "notification_sound",
        priority: "high" as const,
      },
    },
    apns: {
      payload: {
        aps: {
          sound: "notification_sound.aiff",
          alert: {
            title: `${callerName} is calling`,
            body: "Tap to answer the call",
          },
          category: "CALL_CATEGORY",
        },
      },
    },
    token: fcmToken,
  };

  try {
    const response = await admin.messaging().send(message);
    console.log("FCM notification sent:", response);
    return { success: true, message: "Notification sent", response };
  } catch (error) {
    console.error("FCM send error:", error);
    return { success: false, message: "Notification failed", error };
  }
};

const OfferNotification = async (
  offerId: string,
  offerTitle: string,
  notificationType: string,
  receiverId: string,
  fcmToken?: string
) => {
  console.log("Sending offer notification...");

  if (!fcmToken) {
    console.log("FCM token is null");
    return { success: false, message: "FCM token is null" };
  }

  const message = {
    notification: {
      title: `${offerTitle} is calling`,
      body: "Tap to answer the call",
    },
    data: {
      offerId,
      notificationType,
      offerTitle,
      receiverId,
    },
    android: {
      notification: {
        channelId: "default_channel",
        sound: "notification_sound",
        priority: "high" as const,
      },
    },
    apns: {
      payload: {
        aps: {
          sound: "notification_sound.aiff",
          alert: {
            title: `${offerTitle} is calling`,
            body: "Tap to answer the call",
          },
          category: "CALL_CATEGORY",
        },
      },
    },
    token: fcmToken,
  };

  try {
    const response = await admin.messaging().send(message);
    console.log("FCM notification sent:", response);
    return { success: true, message: "Notification sent", response };
  } catch (error) {
    console.error("FCM send error:", error);
    return { success: false, message: "Notification failed", error };
  }
};

const getOwnerNotifications =  async (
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

const getCleanerNotifications =  async (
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

  const andConditions: Prisma.OfferWhereInput[] = [
  {
    senderId: userId,
    paymentStatus: {
      in: ["COMPLETED", "REFUNDED"],
    },
    offerStatus: {
      in: ["ACCEPTED", "COMPLETED"],
    },
  },
];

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

const toggleNotification = async (userId: string) => {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new Error("User not found");
  }
  
  await prisma.user.update({ where: { id: userId }, data: { allowNotification: !user.allowNotification } });

};

export const NotificationService = {
  CreateCallNotification,
  OfferNotification,
  getOwnerNotifications,
  getCleanerNotifications,
  toggleNotification
};

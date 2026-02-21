import { Prisma, RefundStatus, UserRole, UserStatus } from "@prisma/client";
import httpStatus from "http-status";
import { Secret } from "jsonwebtoken";
import config from "../../../config";
import { otpEmail } from "../../../emails/otpEmail";
import ApiError from "../../../errors/ApiErrors";
import emailSender from "../../../helpars/emailSender/emailSender";
import stripe from "../../../helpars/stripe/stripe";
import { IPaginationOptions } from "../../../interfaces/paginations";
import prisma from "../../../shared/prisma";
import { jwtHelpers } from "../../../utils/jwtHelpers";
import { paginationHelpers } from "../../../utils/paginationHelper";
import { hashPassword } from "../../../utils/passwordHelpers";

const allUsers = async (
  filters: {
    searchTerm?: string;
    role?: UserRole;
  },
  options: IPaginationOptions
) => {
  const { limit, page, skip, sortBy, sortOrder } =
    paginationHelpers.calculatePagination(options);
  const { searchTerm, role } = filters;

  const andConditions: any[] = [];

  if (searchTerm) {
    andConditions.push({
      OR: [
        { firstName: { contains: searchTerm, mode: "insensitive" } },
        { lastName: { contains: searchTerm, mode: "insensitive" } },
        { email: { contains: searchTerm, mode: "insensitive" } },
      ],
    });
  }

  if (role) {
    andConditions.push({
      role: role,
    });
  }

  const whereConditions =
    andConditions.length > 0 ? { AND: andConditions } : {};

  const users = await prisma.user.findMany({
    where: {
      ...whereConditions,
      status: { not: UserStatus.DELETED },
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      role: true,
      phoneNumber: true,
      dateOfBirth: true,
      createdAt: true,
      updatedAt: true,
      isVerified: true,
      status: true,
      adminApproped: true,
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

  const total = await prisma.user.count({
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

const GetCleaners = async (
  filters: {
    searchTerm?: string;
  },
  options: IPaginationOptions
) => {
  const { limit, page, skip, sortBy, sortOrder } =
    paginationHelpers.calculatePagination(options);
  const { searchTerm } = filters;

  const andConditions: any[] = [{ role: UserRole.CLEANER }];

  if (searchTerm) {
    andConditions.push({
      OR: [
        { firstName: { contains: searchTerm, mode: "insensitive" } },
        { lastName: { contains: searchTerm, mode: "insensitive" } },
        { email: { contains: searchTerm, mode: "insensitive" } },
      ],
    });
  }

  const whereConditions =
    andConditions.length > 0 ? { AND: andConditions } : {};

  const users = await prisma.user.findMany({
    where: {
      ...whereConditions,
      status: { not: UserStatus.DELETED },
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      role: true,
      phoneNumber: true,
      dateOfBirth: true,
      createdAt: true,
      updatedAt: true,
      isVerified: true,
      status: true,
      adminApproped: true,
      cleaners: {
        select: {
          loacation: true,
          serviceCategory: true,
          businessName: true,
          businessDescription: true,
          businessLocation: true,
          rate: true,
          govtId: true,
          license: true,
          businessImages: true,
        },
      },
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

  const total = await prisma.user.count({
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

const updateStatus = async (userId: string, status: UserStatus) => {
  if (!userId) {
    throw new ApiError(httpStatus.BAD_REQUEST, "User ID is required");
  }

  const user = await prisma.user.update({
    where: { id: userId },
    data: { status },
  });

  if (!user) {
    throw new ApiError(httpStatus.NOT_FOUND, "User not found");
  }

  return {
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    role: user.role,
    status: user.status,
  };
};

const AdminApproped = async (userId: string) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user) {
    throw new ApiError(httpStatus.NOT_FOUND, "User not found");
  }

  await prisma.user.update({
    where: {
      id: user.id,
    },
    data: {
      adminApproped: true,
    },
  });

  return { message: "User status updated successfully" };
};

const AdminStats = async () => {
  const users = await prisma.user.count({
    where: {
      status: { not: UserStatus.DELETED },
      role: { not: UserRole.ADMIN },
    },
  });

  const cleaners = await prisma.user.count({
    where: {
      role: UserRole.CLEANER,
      status: { not: UserStatus.DELETED },
    },
  });

  const owners = await prisma.user.count({
    where: {
      role: UserRole.OWNER,
      status: { not: UserStatus.DELETED },
    },
  });

  return {
    users,
    cleaners,
    owners,
  };
};

const getRefundRequests = async (
  filters: {
    searchTerm?: string;
    ownerStatus?: RefundStatus;
    cleanerStatus?: RefundStatus;
  },
  options: IPaginationOptions
) => {
  const { limit, page, skip, sortBy, sortOrder } =
    paginationHelpers.calculatePagination(options);
  const { searchTerm, ownerStatus, cleanerStatus } = filters;

  const andConditions: Prisma.RefundRequestWhereInput[] = [];

  if (searchTerm) {
    andConditions.push({
      OR: [
        {
          user: {
            OR: [
              { firstName: { contains: searchTerm, mode: "insensitive" } },
              { lastName: { contains: searchTerm, mode: "insensitive" } },
              { email: { contains: searchTerm, mode: "insensitive" } },
              { phoneNumber: { contains: searchTerm, mode: "insensitive" } },
            ],
          },
        },
        {
          offer: {
            sender: {
              owners: {
                some: {
                  OR: [
                    { loacation: { contains: searchTerm, mode: "insensitive" } },
                    {
                      companyName: { contains: searchTerm, mode: "insensitive" },
                    },
                  ],
                },
              },
            },
          },
        },
        {
          offer: {
            receiver: {
              owners: {
                some: {
                  OR: [
                    { loacation: { contains: searchTerm, mode: "insensitive" } },
                    {
                      companyName: { contains: searchTerm, mode: "insensitive" },
                    },
                  ],
                },
              },
            },
          },
        },
      ],
    });
  }

  if (ownerStatus) {
    andConditions.push({
      ownerStatus: ownerStatus,
    });
  }

  if (cleanerStatus) {
    andConditions.push({
      cleanerStatus: cleanerStatus,
    });
  }

  const whereConditions =
    andConditions.length > 0 ? { AND: andConditions } : {};

  const result = await prisma.refundRequest.findMany({
    where: whereConditions,
    select: {
      id: true,
      requestedById: true,
      ownerStatus: true,
      ownerAmount: true,
      // cleanerStatus: true,
      // cleanerAmount: true,
      createdAt: true,
      user: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          role: true,
          phoneNumber: true,
          dateOfBirth: true,
          createdAt: true,
        },
      },
      offer: {
        select: {
          id: true,
          title: true,
          description: true,
          price: true,
          scheduledDate: true,
          scheduledTime: true,
          estimatedArrival: true,
          estimatedWorkTime: true,
          location: true,
          beforeWorkPhoto: true,
          afterWorkPhoto: true,
          workStarted: true,
          workFinished: true,
          offerStatus: true,
          paymentStatus: true,
          // sender: {
          //   select: {
          //     id: true,
          //     firstName: true,
          //     lastName: true,
          //     email: true,
          //     role: true,
          //     phoneNumber: true,
          //     dateOfBirth: true,
          //     createdAt: true,
          //   },
          // },
        },
      },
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

  const total = await prisma.refundRequest.count({
    where: whereConditions,
  });

  return {
    meta: {
      page,
      limit,
      total,
    },
    data: result,
  };
};


const RetriveAllOwnerTransactions = async ( filters: { searchTerm?: string }, options: IPaginationOptions ) => {
  
  const { limit, page, skip, sortBy, sortOrder } =
    paginationHelpers.calculatePagination(options);
  const { searchTerm } = filters;

  const andConditions: Prisma.OwnerPaymentWhereInput[] = [];

  if(searchTerm){
    andConditions.push({
      OR: [
        {
          sender: {
            OR: [
              { firstName: { contains: searchTerm, mode: "insensitive" } },
              { lastName: { contains: searchTerm, mode: "insensitive" } },
              { email: { contains: searchTerm, mode: "insensitive" } },
              { phoneNumber: { contains: searchTerm, mode: "insensitive" } },
            ],
          },
        },
      ],
    });
  }

  const whereConditions =
    andConditions.length > 0 ? { AND: andConditions } : {};

  const transactions = await prisma.ownerPayment.findMany({
    where: whereConditions,
    select: {
      id: true,
      price: true,
      createdAt: true,
      sender: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          role: true,
          phoneNumber: true,
        },
      },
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
    where: whereConditions,
  });

  const totalTransactionValue = await prisma.ownerPayment.aggregate({
    _sum: {
      price: true,
    },
  }); 

  return {
    meta: {
      page,
      limit,
      total,
      totalTransactionValue,
    },
    data: transactions,
  };
}

const RetriveAllCleanerTransactions =async ( filters: { searchTerm?: string }, options: IPaginationOptions ) => {
  
  const { limit, page, skip, sortBy, sortOrder } =
    paginationHelpers.calculatePagination(options);
  const { searchTerm } = filters;

  const andConditions: Prisma.CleanerPaymentWhereInput[] = [];

  if(searchTerm){
    andConditions.push({
      OR: [
        {
          user: {
            OR: [
              { firstName: { contains: searchTerm, mode: "insensitive" } },
              { lastName: { contains: searchTerm, mode: "insensitive" } },
              { email: { contains: searchTerm, mode: "insensitive" } },
              { phoneNumber: { contains: searchTerm, mode: "insensitive" } },
            ],
          },
        },
      ],
    });
  }

  const whereConditions =
    andConditions.length > 0 ? { AND: andConditions } : {};

  const transactions = await prisma.cleanerPayment.findMany({
    where: whereConditions,
    select: {
      id: true,
      price: true,
      createdAt: true,
      user: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          role: true,
          phoneNumber: true,
        },
      },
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

  const total = await prisma.cleanerPayment.count({
    where: whereConditions,
  });

  const totalTransactionValue = await prisma.cleanerPayment.aggregate({
    _sum: {
      price: true,
    },
  }); 

  return {
    meta: {
      page,
      limit,
      total,
      totalTransactionValue,
    },
    data: transactions,
  };
}
export const AdminService = {
  allUsers,
  updateStatus,
  AdminApproped,  
  GetCleaners,
  AdminStats,
  getRefundRequests,
  RetriveAllOwnerTransactions,
  RetriveAllCleanerTransactions,
};

import { UserRole, UserStatus } from "@prisma/client";
import bcrypt from "bcrypt";
import httpStatus from "http-status";
import { Secret } from "jsonwebtoken";
import config from "../../../config";
import { otpEmail } from "../../../emails/otpEmail";
import ApiError from "../../../errors/ApiErrors";
import emailSender from "../../../helpars/emailSender/emailSender";
import prisma from "../../../shared/prisma";
import { jwtHelpers } from "../../../utils/jwtHelpers";
import { comparePassword, hashPassword } from "../../../utils/passwordHelpers";
import {
  IGoogleLogin,
  IRegisterCleaner,
  IRegisterOwner,
  IUpdateCleaner,
  IUpdateOwner,
} from "./auth.interface";
import { createStripeAccount } from "../../../helpars/stripe/stripe";

const registration = async (payload: IRegisterOwner) => {
  const isExist = await prisma.user.findUnique({
    where: {
      email: payload.email,
    },
  });

  if (isExist?.isVerified === false) {
    const randomOtp = Math.floor(1000 + Math.random() * 9000).toString();
    const otpExpiry = new Date(Date.now() + 5 * 60 * 1000);

    console.log(randomOtp);

    await prisma.user.update({
      where: {
        id: isExist.id,
      },
      data: {
        otp: randomOtp,
        otpExpiresAt: otpExpiry,
      },
    });

    const html = otpEmail(randomOtp);

    await emailSender("OTP", isExist.email, html);

    return {
      id: isExist.id,
      email: isExist.email,
      role: isExist.role,
      profileCompleted: isExist.profileCompleted,
      fcmToken: isExist.fcmToken,
      message: "OTP sent! Please verify your email",
    };
  }

  if (isExist) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      "This email is already registered!"
    );
  }

  const hashPassword = await bcrypt.hash(payload.password, 12);

  // let stripeAccountId: string | undefined;
  // if (payload.role === UserRole.ORGANIZER) {
  //   const stripe_accountId = await createStripeAccount(payload?.email);

  //   if (stripe_accountId) {
  //     stripeAccountId = stripe_accountId;
  //   } else {
  //     throw new ApiError(
  //       httpStatus.BAD_REQUEST,
  //       "Stripe account creation failed"
  //     );
  //   }
  // }

  const result = await prisma.$transaction(
    async (tx) => {
      const randomOtp = Math.floor(1000 + Math.random() * 9000).toString();
      const otpExpiry = new Date(Date.now() + 5 * 60 * 1000);

      const stripe_accountId = await createStripeAccount(payload.email);

      if (!stripe_accountId) {
        throw new ApiError(
          httpStatus.BAD_REQUEST,
          "Stripe account creation failed"
        );
      }

      console.log("OTP", randomOtp);

      if (payload.role === UserRole.OWNER) {
        const user = await tx.user.create({
          data: {
            firstName: payload.firstName,
            lastName: payload.lastName,
            phoneNumber: payload.phoneNumber,
            dateOfBirth: payload.dateOfBirth,
            email: payload.email,
            password: hashPassword,
            role: UserRole.OWNER,
            otp: randomOtp,
            otpExpiresAt: otpExpiry,
            adminApproped: true,
            profileCompleted: true,
            fcmToken: payload.fcmToken,
            stripeAccountId: stripe_accountId,
            // Create Owner
            owners: {
              create: {},
            },
          },
        });

        const html = otpEmail(randomOtp);
        await emailSender("OTP Verification Code", user.email, html);
        return {
          id: user.id,
          firstName: user.firstName,
          lastName: user.lastName,
          email: user.email,
          role: user.role,
          profileCompleted: user.profileCompleted,
          fcmToken: user.fcmToken,
          message:
            "OTP sent! Please verify your email to complete registration.",
        };
      } else if (payload.role === UserRole.CLEANER) {
        const user = await tx.user.create({
          data: {
            firstName: payload.firstName,
            lastName: payload.lastName,
            phoneNumber: payload.phoneNumber,
            dateOfBirth: payload.dateOfBirth,
            email: payload.email,
            password: hashPassword,
            role: UserRole.CLEANER,
            otp: randomOtp,
            otpExpiresAt: otpExpiry,
            fcmToken: payload.fcmToken,
            stripeAccountId: stripe_accountId,
            // Create Cleaner
            cleaners: {
              create: {
                // stripeAccountId: stripe_accountId,
              },
            },
          },
        });

        const html = otpEmail(randomOtp);
        await emailSender("OTP Verification Code", user.email, html);
        return {
          id: user.id,
          firstName: user.firstName,
          lastName: user.lastName,
          email: user.email,
          role: user.role,
          profileCompleted: user.profileCompleted,
          fcmToken: user.fcmToken,
          message:
            "OTP sent! Please verify your email to complete registration.",
        };
      } else {
        throw new ApiError(httpStatus.BAD_REQUEST, "Invalid role provided");
      }
    },
    {
      timeout: 60000,
    }
  );

  return result;
};

// const registerCleaner = async (payload: IRegisterCleaner) => {
//   const isExist = await prisma.user.findUnique({
//     where: {
//       email: payload.email,
//     },
//   });

//   if (isExist?.isVerified === false) {
//     const randomOtp = Math.floor(1000 + Math.random() * 9000).toString();
//     const otpExpiry = new Date(Date.now() + 5 * 60 * 1000);

//     console.log(randomOtp);

//     await prisma.user.update({
//       where: {
//         id: isExist.id,
//       },
//       data: {
//         otp: randomOtp,
//         otpExpiresAt: otpExpiry,
//       },
//     });

//     const html = otpEmail(randomOtp);

//     await emailSender("OTP", isExist.email, html);

//     return {
//       id: isExist.id,
//       email: isExist.email,
//       role: isExist.role,
//       profileCompleted: isExist.profileCompleted,
//       message: "OTP sent! Please verify your email",
//     };
//   }

//   if (isExist) {
//     throw new ApiError(
//       httpStatus.BAD_REQUEST,
//       "This email is already registered!"
//     );
//   }

//   const hashPassword = await bcrypt.hash(payload.password, 12);

//   // let stripeAccountId: string | undefined;
//   // if (payload.role === UserRole.ORGANIZER) {
//   //   const stripe_accountId = await createStripeAccount(payload?.email);

//   //   if (stripe_accountId) {
//   //     stripeAccountId = stripe_accountId;
//   //   } else {
//   //     throw new ApiError(
//   //       httpStatus.BAD_REQUEST,
//   //       "Stripe account creation failed"
//   //     );
//   //   }
//   // }

//   const result = await prisma.$transaction(
//     async (tx) => {
//       const randomOtp = Math.floor(1000 + Math.random() * 9000).toString();
//       const otpExpiry = new Date(Date.now() + 5 * 60 * 1000);

//       console.log("OTP", randomOtp);

//       const user = await tx.user.create({
//         data: {
//           firstName: payload.firstName,
//           lastName: payload.lastName,
//           phoneNumber: payload.phoneNumber,
//           dateOfBirth: payload.dateOfBirth,
//           email: payload.email,
//           password: hashPassword,
//           role: UserRole.CLENER,
//           otp: randomOtp,
//           otpExpiresAt: otpExpiry,
//           // Create Cleaner
//           cleaners: {
//             create: {},
//           },
//         },
//       });

//       const html = otpEmail(randomOtp);
//       await emailSender("OTP Verification Code", user.email, html);
//       return {
//         id: user.id,
//         email: user.email,
//         role: user.role,
//         profileCompleted: user.profileCompleted,
//         message: "OTP sent! Please verify your email to complete registration.",
//       };
//     },
//     {
//       timeout: 60000,
//     }
//   );

//   return result;
// };

const updateOwner = async (userId: string, payload: IUpdateOwner) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      owners: true,
    },
  });

  const updateUser = await prisma.user.update({
    where: { id: userId },
    data: {
      ...(payload.firstName && { firstName: payload.firstName }),
      ...(payload.lastName && { lastName: payload.lastName }),
      ...(payload.phoneNumber && { phoneNumber: payload.phoneNumber }),
      ...(payload.dateOfBirth && { dateOfBirth: payload.dateOfBirth }),
      ...(payload.profileImage && { profileImage: payload.profileImage }),

      // Update Owner table using nested update
      owners: {
        update: {
          where: { id: user?.owners[0]?.id },
          data: {
            ...(payload.loacation && { loacation: payload.loacation }),
            ...(payload.companyName && { companyName: payload.companyName }),
            ...(payload.latitude && { latitude: payload.latitude }),
            ...(payload.longitude && { longitude: payload.longitude }),
          },
        },
      },
    },
    include: {
      owners: true,
    },
  });

  return {
    firstName: updateUser.firstName ?? null,
    lastName: updateUser.lastName ?? null,
    phoneNumber: updateUser.phoneNumber ?? null,
    dateOfBirth: updateUser.dateOfBirth ?? null,
    profileImage: updateUser.profileImage ?? null,
    loacation: updateUser.owners[0]?.loacation ?? null,
    companyName: updateUser.owners[0]?.companyName ?? null,
  };
};

const updateCleaner = async (userId: string, payload: IUpdateCleaner) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      cleaners: true,
    },
  });

  if (!user) {
    throw new ApiError(httpStatus.NOT_FOUND, "User not found");
  }

  const updateUser = await prisma.user.update({
    where: { id: userId },
    data: {
      ...(payload.firstName && { firstName: payload.firstName }),
      ...(payload.lastName && { lastName: payload.lastName }),
      ...(payload.phoneNumber && { phoneNumber: payload.phoneNumber }),
      ...(payload.dateOfBirth && { dateOfBirth: payload.dateOfBirth }),
      ...(payload.profileImage && { profileImage: payload.profileImage }),
      profileCompleted: true,

      // Update Cleaner table using nested update
      cleaners: {
        update: {
          where: { id: user.cleaners[0].id },
          data: {
            ...(payload.loacation && { loacation: payload.loacation }),
            ...(payload.serviceCategory && {
              serviceCategory: payload.serviceCategory,
            }),
            ...(payload.businessName && { businessName: payload.businessName }),
            ...(payload.businessDescription && {
              businessDescription: payload.businessDescription,
            }),
            ...(payload.businessLocation && {
              businessLocation: payload.businessLocation,
            }),
            ...(payload.govtId && { govtId: payload.govtId }),
            ...(payload.license && { license: payload.license }),
            ...(payload.rate !== undefined && { rate: Number(payload.rate) }),
            ...(payload.businessImages && {
              businessImages: payload.businessImages,
            }),
            ...(payload.latitude && { latitude: payload.latitude }),
            ...(payload.longitude && { longitude: payload.longitude }),
          },
        },
      },
    },
    include: {
      cleaners: true, // include cleaner data so we can return it
    },
  });

  // Return combined object
  const cleanerData = updateUser.cleaners[0]; // get the first cleaner

  return {
    firstName: updateUser.firstName ?? null,
    lastName: updateUser.lastName ?? null,
    phoneNumber: updateUser.phoneNumber ?? null,
    dateOfBirth: updateUser.dateOfBirth ?? null,
    profileImage: updateUser.profileImage ?? null,
    loacation: cleanerData?.loacation ?? null,
    serviceCategory: cleanerData?.serviceCategory ?? null,
    businessName: cleanerData?.businessName ?? null,
    businessDEscription: cleanerData?.businessDescription ?? null,
    businessLocation: cleanerData?.businessLocation ?? null,
    govtId: cleanerData?.govtId ?? null,
    license: cleanerData?.license ?? null,
    rate: cleanerData?.rate ?? null,
    businessImages: cleanerData?.businessImages ?? [],
    longitude: cleanerData?.longitude ?? null,
    latitude: cleanerData?.latitude ?? null,
    profileCompleted: updateUser.profileCompleted ?? null,
  };
};

const verifyUserByOTP = async (email: string, otp: string) => {
  const user = await prisma.user.findUnique({
    where: {
      email,
    },
  });

  if (!user) {
    throw new ApiError(httpStatus.NOT_FOUND, "User not found");
  }

  if (user.otp !== otp) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Invalid OTP");
  }

  if (!user.otpExpiresAt || user.otpExpiresAt < new Date()) {
    throw new ApiError(httpStatus.BAD_REQUEST, "OTP expired");
  }

  await prisma.user.update({
    where: {
      email: user.email,
    },
    data: {
      isVerified: true,
      otp: null,
      otpExpiresAt: null,
    },
  });

  const accessToken = jwtHelpers.generateToken(
    {
      id: user.id,
      email: user.email,
      role: user.role,
    },
    config.jwt.jwt_secret as Secret,
    config.jwt.expires_in as string
  );

  const refreshToken = jwtHelpers.generateToken(
    {
      id: user.id,
      email: user.email,
      role: user.role,
    },
    config.jwt.refresh_token_secret as Secret,
    config.jwt.refresh_token_expires_in as string
  );

  await prisma.user.update({
    where: {
      email: user.email,
    },
    data: {
      accessToken: accessToken,
      refreshToken: refreshToken,
    },
  });

  return {
    accessToken,
    refreshToken,
  };
};

const refreshToken = async (refreshToken: string) => {
  const decodedToken = jwtHelpers.verifyToken(
    refreshToken,
    config.jwt.refresh_token_secret as Secret
  );

  if (!decodedToken) {
    throw new ApiError(httpStatus.UNAUTHORIZED, "Invalid token");
  }

  const user = await prisma.user.findUnique({
    where: {
      email: decodedToken.email,
    },
  });

  if (!user) {
    throw new ApiError(httpStatus.NOT_FOUND, "User not found");
  }

  if (user.refreshToken !== refreshToken) {
    throw new ApiError(httpStatus.UNAUTHORIZED, "Invalid token");
  }

  const accessToken = jwtHelpers.generateToken(
    {
      id: user.id,
      email: user.email,
      role: user.role,
    },
    config.jwt.jwt_secret as Secret,
    config.jwt.expires_in as string
  );

  await prisma.user.update({
    where: {
      email: user.email,
    },
    data: {
      accessToken: accessToken,
    },
  });

  return { accessToken };
};

const loginUser = async (
  email: string,
  password: string,
  fcmToken?: string
) => {
  const userData = await prisma.user.findUniqueOrThrow({
    where: {
      email: email,
    },
  });

  console.log(fcmToken);

  if (!userData) {
    throw new ApiError(404, "User not found");
  }

  if (userData.status === UserStatus.DELETED) {
    throw new ApiError(403, "Your account is deleted");
  }

  if (userData.status === UserStatus.SUSPENDED) {
    throw new ApiError(403, "Your account is suspended");
  }

  if (!password || !userData?.password) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Password is required");
  }

  const isCorrectPassword: boolean = await comparePassword(
    password,
    userData.password
  );

  if (!isCorrectPassword) {
    throw new ApiError(401, "Password is incorrect");
  }

  if (userData?.isVerified === false) {
    const randomOtp = Math.floor(100000 + Math.random() * 900000).toString();
    const otpExpiry = new Date(Date.now() + 5 * 60 * 1000);

    const user = await prisma.user.update({
      where: {
        id: userData.id,
      },
      data: {
        fcmToken: fcmToken,
        otp: randomOtp,
        otpExpiresAt: otpExpiry,
      },
    });

    const html = otpEmail(randomOtp);

    await emailSender("OTP", userData.email, html);

    return {
      data: {
        id: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        role: user.role,
        fcmToken: user.fcmToken,
      },
      message:
        "Please verify your email with the OTP sent to your email address.",
    };
  } else {
    const accessToken = jwtHelpers.generateToken(
      {
        id: userData.id,
        email: userData.email,
        role: userData.role,
      },
      config.jwt.jwt_secret as Secret,
      config.jwt.expires_in as string
    );

    // const accessToken = jwtHelpers.generateToken(
    //   {
    //     id: userData.id,
    //     email: userData.email,
    //     role: userData.role,
    //   },
    //   config.jwt.jwt_secret as Secret,
    //   keepMeLogin as boolean,
    // );

    const refreshToken = jwtHelpers.generateToken(
      {
        id: userData.id,
        email: userData.email,
        role: userData.role,
      },
      config.jwt.refresh_token_secret as Secret,
      config.jwt.refresh_token_expires_in as string
    );

    await prisma.user.update({
      where: {
        email: userData.email,
      },
      data: {
        accessToken: accessToken,
        refreshToken: refreshToken,
        fcmToken: fcmToken,
      },
    });

    return {
      data: {
        accessToken,
        refreshToken,
        id: userData.id,
        firstName: userData.firstName,
        lastName: userData.lastName,
        email: userData.email,
        role: userData.role,
        profileCompleted: userData.profileCompleted,
        adminApproped: userData.adminApproped,
        fcmToken: userData.fcmToken,
      },
      message: "Login successful",
    };
  }
};

const loginWithGoogle = async (payload: IGoogleLogin) => {
  const userData = await prisma.user.findUnique({
    where: {
      email: payload.email,
    },
  });

  if (userData?.status === "SUSPENDED") {
    throw new ApiError(
      403,
      "Your account has been suspended. Please contact support."
    );
  }

  if (!userData) {
    const user = await prisma.$transaction(async (TX) => {
      const stripe_accountId = await createStripeAccount(payload.email);

      if (!stripe_accountId) {
        throw new ApiError(
          httpStatus.BAD_REQUEST,
          "Stripe account creation failed"
        );
      }

      const newUser = await TX.user.create({
        data: {
          ...(payload.firstName && { firstName: payload.firstName }),
          ...(payload.lastName && { lastName: payload.lastName }),
          ...(payload.profileImage && { profileImage: payload.profileImage }),
          ...(payload.fcmToken && { fcmToken: payload.fcmToken }),
          stripeAccountId: stripe_accountId,
          role: payload.role,
          email: payload.email,
          isVerified: true,
        },
      });

      // Create Owner and Cleaner
      if (payload.role === "OWNER") {
        await TX.owner.create({
          data: {
            userId: newUser.id,
          },
        });
      } else if (payload.role === UserRole.CLEANER) {
        await TX.cleaner.create({
          data: {
            userId: newUser.id,
          },
        });
      }

      const accessToken = jwtHelpers.generateToken(
        {
          id: newUser.id,
          email: newUser.email,
          role: newUser.role,
        },
        config.jwt.jwt_secret as Secret,
        config.jwt.expires_in as string
      );

      const refreshToken = jwtHelpers.generateToken(
        {
          id: newUser.id,
          email: newUser.email,
          role: newUser.role,
        },
        config.jwt.refresh_token_secret as Secret,
        config.jwt.refresh_token_expires_in as string
      );

      const updateUser = await TX.user.update({
        where: {
          email: newUser.email,
        },
        data: {
          accessToken: accessToken,
          refreshToken: refreshToken,
        },
      });

      return {
        id: updateUser.id,
        firstName: updateUser.firstName,
        lastName: updateUser.lastName,
        accessToken,
        refreshToken,
        role: updateUser.role,
        profileCompleted: updateUser.profileCompleted,
        fcmToken: updateUser.fcmToken,
      };
    });

    return {
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      accessToken: user.accessToken,
      refreshToken: user.refreshToken,
      role: user.role,
      profileCompleted: user.profileCompleted,
      fcmToken: user.fcmToken,
    };
  } else {
    const accessToken = jwtHelpers.generateToken(
      {
        id: userData.id,
        email: userData.email,
        role: userData.role,
      },
      config.jwt.jwt_secret as Secret,
      config.jwt.expires_in as string
    );

    const refreshToken = jwtHelpers.generateToken(
      {
        id: userData.id,
        email: userData.email,
        role: userData.role,
      },
      config.jwt.refresh_token_secret as Secret,
      config.jwt.refresh_token_expires_in as string
    );

    const updateUser = await prisma.user.update({
      where: {
        email: userData.email,
      },
      data: {
        ...(payload.firstName && { firstName: payload.firstName }),
        ...(payload.lastName && { lastName: payload.lastName }),
        accessToken: accessToken,
        refreshToken: refreshToken,
        fcmToken: payload.fcmToken,
      },
    });

    return {
      id: userData.id,
      accessToken,
      refreshToken,
      role: updateUser.role,
      fcmToken: updateUser.fcmToken,
      profileCompleted: updateUser.profileCompleted,
    };
  }
};

// get user profile
const getOwnerProfile = async (email: string) => {
  if (!email) {
    throw new ApiError(httpStatus.UNAUTHORIZED, "Unauthorized");
  }

  const userProfile = await prisma.user.findUnique({
    where: {
      email,
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      role: true,
      phoneNumber: true,
      dateOfBirth: true,
      profileImage: true,
      profileCompleted: true,
      allowNotification: true,
      stripePayoutsEnabled: true,
      stripeDetailsSubmitted: true,
      fcmToken: true,
      owners: {
        select: {
          companyName: true,
          loacation: true,
          wallet: true,
          latitude: true,
          longitude: true,
        },
      },
    },
  });

  if (!userProfile) {
    throw new ApiError(404, "User not found");
  }

  return userProfile;
};

const getCleanerProfile = async (email: string) => {
  if (!email) {
    throw new ApiError(httpStatus.UNAUTHORIZED, "Unauthorized");
  }

  const userProfile = await prisma.user.findUnique({
    where: {
      email,
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      role: true,
      phoneNumber: true,
      dateOfBirth: true,
      profileImage: true,
      profileCompleted: true,
      lastSeen: true,
      isOnline: true,
      stripePayoutsEnabled: true,
      stripeDetailsSubmitted: true,
      adminApproped: true,
      allowNotification: true,
      fcmToken: true,
      cleaners: {
        select: {
          loacation: true,
          serviceCategory: true,
          businessName: true,
          businessDescription: true,
          businessLocation: true,
          govtId: true,
          license: true,
          rate: true,
          businessImages: true,
          wallet: true,
          latitude: true,
          longitude: true,
        },
      },
    },
  });

  if (!userProfile) {
    throw new ApiError(404, "User not found");
  }

  return userProfile;
};

const forgetPassword = async (email: string) => {
  const user = await prisma.user.findUnique({
    where: {
      email,
    },
  });

  if (!user) {
    throw new ApiError(httpStatus.NOT_FOUND, "User not found");
  }

  const randomOtp = Math.floor(1000 + Math.random() * 9000).toString();
  const otpExpiry = new Date(Date.now() + 5 * 60 * 1000);

  console.log(randomOtp);

  await prisma.user.update({
    where: {
      id: user.id,
    },
    data: {
      otp: randomOtp,
      otpExpiresAt: otpExpiry,
    },
  });

  const html = otpEmail(randomOtp);

  await emailSender("OTP", user.email, html);
};

const resendOtp = async (email: string) => {
  const user = await prisma.user.findUnique({
    where: {
      email,
    },
  });

  if (!user) {
    throw new ApiError(httpStatus.NOT_FOUND, "User not found");
  }

  const randomOtp = Math.floor(1000 + Math.random() * 9000).toString();
  const otpExpiry = new Date(Date.now() + 5 * 60 * 1000);

  console.log(randomOtp);

  await prisma.user.update({
    where: {
      id: user.id,
    },
    data: {
      otp: randomOtp,
      otpExpiresAt: otpExpiry,
    },
  });

  const html = otpEmail(randomOtp);

  await emailSender("Resend OTP", user.email, html);
};

const resetPassword = async (email: string, password: string) => {
  const user = await prisma.user.findUnique({
    where: {
      email,
    },
  });

  if (!user) {
    throw new ApiError(httpStatus.NOT_FOUND, "User not found");
  }

  const hashedPassword = await hashPassword(password);

  await prisma.user.update({
    where: {
      id: user.id,
    },
    data: {
      password: hashedPassword,
      otp: null,
      otpExpiresAt: null,
    },
  });
};

const logOutUser = async (email: string) => {
  const user = await prisma.user.findUnique({
    where: {
      email,
    },
  });

  if (!user) {
    throw new ApiError(httpStatus.NOT_FOUND, "User not found");
  }

  await prisma.user.update({
    where: {
      id: user.id,
    },
    data: {
      accessToken: null,
      refreshToken: null,
    },
  });
};


const changePassword = async (userId: string, oldPassword: string, newPassword: string, repeatPassword: string) => {

  const user = await prisma.user.findUniqueOrThrow({
    where: {
      id: userId,
    },
  });

  if (!user.password) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      "User has no password set (maybe logged in via social)"
    );
  }

  const isPasswordMatch = await comparePassword(oldPassword, user.password);

  if (!isPasswordMatch) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Old password is incorrect");
  }

  if (newPassword !== repeatPassword) {
    throw new ApiError(httpStatus.BAD_REQUEST, "New password and repeat password do not match");
  }

  const hashedPassword = await hashPassword(newPassword);

  await prisma.user.update({
    where: {
      id: userId,
    },
    data: {
      password: hashedPassword,
    },
  });

  return {
    message: "Password changed successfully",
  };
};



export const AuthServices = {
  registration,
  verifyUserByOTP,
  refreshToken,
  loginUser,
  loginWithGoogle,
  logOutUser,
  getOwnerProfile,
  getCleanerProfile,
  forgetPassword,
  resetPassword,
  updateOwner,
  updateCleaner,
  resendOtp,
  changePassword
};

/*
* Login Flow
1. User requests to login
2. If user is not verified, generate OTP and send email
3. If user is verified, generate access and refresh token and send them to the user

* OTP Flow
1. User requests to verify OTP
2. If OTP is valid, update user to verified and generate access and refresh token
3. If OTP is invalid, return error

* Forget Password Flow
1. User requests to forget password
2. Generate OTP and send email
3. Verify OTP, if valid, generate access and refresh token and save them to the user table
4. save token and set password and login


*/

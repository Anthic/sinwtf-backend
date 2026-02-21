import { Request, Response } from "express";
import httpStatus from "http-status";
import config from "../../../config";
import catchAsync from "../../../shared/catchAsync";
import sendResponse from "../../../shared/sendResponse";
import { AuthServices } from "./auth.service";
import { fileUploadToS3 } from "../../../helpars/s3Bucket/fileUploadToS3";

const registration = catchAsync(async (req: Request, res: Response) => {
  const result = await AuthServices.registration(req.body);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Register owner successfully",
    data: result,
  });
});

// const registerCleaner = catchAsync(async (req: Request, res: Response) => {
//   const result = await AuthServices.registerCleaner(req.body);

//   sendResponse(res, {
//     statusCode: httpStatus.OK,
//     success: true,
//     message: "Register cleaner successfully",
//     data: result,
//   });
// });

const verifyUserByOTP = catchAsync(async (req: Request, res: Response) => {
  const { email, otp } = req.body;

  const result = await AuthServices.verifyUserByOTP(email, otp);

  res.cookie("token", result.accessToken, {
    secure: config.env === "production",
    httpOnly: true,
    sameSite: "none",
    maxAge: 1000 * 60 * 60 * 24 * 365,
  });

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "User verified successfully",
    data: result,
  });
});

const refreshToken = catchAsync(async (req: Request, res: Response) => {
  const refreshToken = req.headers.authorization;

  const result = await AuthServices.refreshToken(refreshToken as string);

  res.cookie("token", result.accessToken, {
    secure: config.env === "production",
    httpOnly: true,
    sameSite: "none",
    maxAge: 1000 * 60 * 60 * 24 * 365,
  });

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Token refreshed successfully",
    data: result,
  });
});

const loginUser = catchAsync(async (req: Request, res: Response) => {
  const { email, password, fcmToken } = req.body;

  const result = await AuthServices.loginUser(email, password, fcmToken);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: result.message,
    data: result.data,
  });
});

const loginWithGoogle = catchAsync(async (req: Request, res: Response) => {
  const result = await AuthServices.loginWithGoogle(req.body);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "login successfully",
    data: result,
  });
});

// get user profile
const getOwnerProfile = catchAsync(async (req: Request, res: Response) => {
  const user = req.user;

  const result = await AuthServices.getOwnerProfile(user?.email);
  sendResponse(res, {
    success: true,
    statusCode: 201,
    message: "User profile retrieved successfully",
    data: result,
  });
});

const getCleanerProfile = catchAsync(async (req: Request, res: Response) => {
  const user = req.user;

  const result = await AuthServices.getCleanerProfile(user?.email);
  sendResponse(res, {
    success: true,
    statusCode: 201,
    message: "User profile retrieved successfully",
    data: result,
  });
});

const forgetPassword = catchAsync(async (req: Request, res: Response) => {
  const { email } = req.body;

  const result = await AuthServices.forgetPassword(email);
  sendResponse(res, {
    success: true,
    statusCode: 201,
    message: "Forget password OTP sent successfully",
    data: result,
  });
});

const resendOtp = catchAsync(async (req: Request, res: Response) => {
  const { email } = req.body;

  const result = await AuthServices.resendOtp(email);

  sendResponse(res, {
    success: true,
    statusCode: 201,
    message: "Resend OTP sent successfully",
    data: result,
  });
});

const resetPassword = catchAsync(async (req: Request, res: Response) => {
  const { password } = req.body;
  const user = req.user;

  const result = await AuthServices.resetPassword(user?.email, password);

  sendResponse(res, {
    success: true,
    statusCode: 201,
    message: "Password reset successfully",
    data: result,
  });
});

const logOutUser = catchAsync(async (req: Request, res: Response) => {
  const email = req.body.email;

  const result = await AuthServices.logOutUser(email);

  res.clearCookie("token", {
    secure: config.env === "production",
    httpOnly: true,
    sameSite: "none",
  });

  sendResponse(res, {
    success: true,
    statusCode: 201,
    message: "Logged out successfully",
    data: result,
  });
});

const updateOwner = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user.id;
  let profileImage = "";

  if (req.file) {
    const file = req.file;

    const uploadedUrl = await fileUploadToS3(
      "profile",
      "owner",
      file.originalname,
      file.mimetype,
      file.path
    );

    profileImage = uploadedUrl;
  }

  const parsedData = JSON.parse(req.body.data);

  const productData = { ...parsedData, profileImage: profileImage };

  const result = await AuthServices.updateOwner(userId, productData);
  sendResponse(res, {
    success: true,
    statusCode: 201,
    message: "Owner profile update successfully",
    data: result,
  });
});

const updateCleaner = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user.id;
  const parsedData = JSON.parse(req.body.data);

  const updateData: any = { ...parsedData };

  // Cast req.files to proper type for multer.fields
  const files = req.files as {
    profile?: Express.Multer.File[];
    governmentId?: Express.Multer.File[];
    license?: Express.Multer.File[];
    business?: Express.Multer.File[];
  };

  // Upload profile image
  if (files?.profile?.[0]) {
    const profileFile = files.profile[0];
    updateData.profileImage = await fileUploadToS3(
      "profile",
      "cleaner",
      profileFile.originalname,
      profileFile.mimetype,
      profileFile.path
    );
  }

  // Upload government ID if exists
  if (files?.governmentId?.[0]) {
    const govFile = files.governmentId[0];
    updateData.govtId = await fileUploadToS3(
      "governmentId",
      "cleaner",
      govFile.originalname,
      govFile.mimetype,
      govFile.path
    );
  }

  // Upload license if exists
  if (files?.license?.[0]) {
    const licenseFile = files.license[0];
    updateData.license = await fileUploadToS3(
      "license",
      "cleaner",
      licenseFile.originalname,
      licenseFile.mimetype,
      licenseFile.path
    );
  }

  // Upload business images if exist
  if (files?.business?.length) {
    updateData.businessImages = [];
    for (const file of files.business) {
      const url = await fileUploadToS3(
        "business",
        "cleaner",
        file.originalname,
        file.mimetype,
        file.path
      );
      updateData.businessImages.push(url);
    }
  }

  // Update cleaner associated with the user
  const result = await AuthServices.updateCleaner(userId, updateData);

  sendResponse(res, {
    success: true,
    statusCode: 201,
    message: "Cleaner profile updated successfully",
    data: result,
  });
});

const changePassword = catchAsync(async (req: Request, res: Response) => {
  const { oldPassword, newPassword, repeatPassword } = req.body;
  const user = req.user;

  const result = await AuthServices.changePassword(
    user?.id,
    oldPassword,
    newPassword,
    repeatPassword
  );

  sendResponse(res, {
    success: true,
    statusCode: 201,
    message: "Password changed successfully",
    data: result,
  });
});

export const AuthController = {
  registration,
  verifyUserByOTP,
  refreshToken,
  loginUser,
  loginWithGoogle,
  getOwnerProfile,
  getCleanerProfile,
  forgetPassword,
  resetPassword,
  logOutUser,
  updateOwner,
  updateCleaner,
  resendOtp,
  changePassword
};

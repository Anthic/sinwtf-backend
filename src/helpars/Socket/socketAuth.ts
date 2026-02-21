// src/utils/socketAuth.ts
import { Secret } from "jsonwebtoken";
import prisma from "../../shared/prisma";
import config from "../../config";
import { jwtHelpers } from "../../utils/jwtHelpers";

export const socketAuth = async (token: string) => {
  if (!token) {
    throw new Error("Unauthorized: Token required");
  }

  // verify token
  const verifiedUser = jwtHelpers.verifyToken(
    token,
    config.jwt.jwt_secret as Secret
  );

  // check user exists
  const user = await prisma.user.findUnique({
    where: { email: verifiedUser.email },
  });

  if (!user) {
    throw new Error("Unauthorized: User not found");
  }

  // validate token stored in DB
  // if (user.accessToken !== token) {
  //   throw new Error("Unauthorized: Invalid token");
  // }

  await prisma.user.update({
    where: {
      id: user.id,
    },
    data: {
      isOnline: true,
      lastSeen: null,
    },
  });

  return {
    id: user.id, // ✅ userId from DB
    email: user.email,
    role: user.role,
    name: `${user.firstName} ${user.lastName}`,
  };
};

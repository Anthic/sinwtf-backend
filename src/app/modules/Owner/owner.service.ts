import prisma from "../../../shared/prisma";
import { IRating } from "./owner.interface";

const createRating = async (ownerId: string, data: IRating) => {
  const existingRating = await prisma.rating.findUnique({
    where: {
      unique_offer_owner_cleaner: {
        offerId: data.offerId,
        ownerId: ownerId,
        cleanerId: data.cleanerId,
      },
    },
  });

  if (existingRating) {
    return { message: "You have already rated this offer for this cleaner." };
  }

  const rating = await prisma.rating.create({
    data: {
      offerId: data.offerId,
      ownerId: ownerId,
      cleanerId: data.cleanerId,
      rating: data.rating,
      message: data.message,
    },
  });

  return rating;
};



export const OwnerService = {
  createRating,
};

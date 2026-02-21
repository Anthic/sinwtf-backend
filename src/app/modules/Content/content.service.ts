import prisma from "../../../shared/prisma";
import { IBanner } from "./content.interface";

const createBanner = async (payload: IBanner) => {
  const isExist = await prisma.banner.findFirst();

  if (isExist) {
    const banner = await prisma.banner.update({
      where: {
        id: isExist.id,
      },
      data: {
        images: payload.images,
      },
    });
    return banner;
  } else {
    const banner = await prisma.banner.create({
      data: {
        images: payload.images,
      },
    });
    return banner;
  }
};


const getBanner = async () => {
  const banner = await prisma.banner.findFirst();
  return {banner};
};

export const ContentService = {
  createBanner,
  getBanner
};

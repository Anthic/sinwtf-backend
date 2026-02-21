import { ServiceCategory, UserRole } from "@prisma/client";

export type IRegisterOwner = {
  firstName?: string;
  lastName?: string;
  email: string;
  phoneNumber?: string;
  dateOfBirth?: string;
  password: string;
  role: UserRole;
  fcmToken?: string;
};

export type IRegisterCleaner = {
  firstName?: string;
  lastName?: string;
  email: string;
  phoneNumber?: string;
  dateOfBirth?: string;
  password: string;
};

export type IUpdateOwner = {
  firstName?: string;
  lastName?: string;
  profileImage?: string;
  phoneNumber?: string;
  dateOfBirth?: string;
  // Owner table
  loacation?: string;
  companyName?: string;
  latitude?: string;
  longitude?: string;
};

export type IUpdateCleaner = {
  firstName?: string;
  lastName?: string;
  profileImage?: string;
  phoneNumber?: string;
  dateOfBirth?: string;
  // Cleaner table
  loacation?: string;
  serviceCategory?: ServiceCategory;
  businessName?: string;
  businessDescription?: string;
  businessLocation?: string;
  govtId?: string;
  license?: string;
  rate?: string;
  businessImages?: string[];
  longitude?: string;
  latitude?: string;
};

export interface IGoogleLogin {
  email: string;
  firstName?: string;
  lastName?: string;
  fcmToken?: string;
  profileImage?: string;
  role: UserRole;
}

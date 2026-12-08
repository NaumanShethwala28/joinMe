import { z } from "zod";

export const ActivityCategory = {
  FOOD: "FOOD",
  TRAVEL: "TRAVEL",
  MOVIE: "MOVIE",
  OUTDOORS: "OUTDOORS",
  CULTURE: "CULTURE",
  SHOPPING: "SHOPPING",
  OTHER: "OTHER",
} as const;

export const RequestStatus = {
  PENDING: "PENDING",
  ACCEPTED: "ACCEPTED",
  DECLINED: "DECLINED",
  CANCELLED: "CANCELLED",
} as const;

export type RequestStatus = (typeof RequestStatus)[keyof typeof RequestStatus];

export const genderSchema = z.enum(["MALE", "FEMALE", "OTHER"]);
export const genderPreferenceSchema = z.enum(["MALE", "FEMALE", "ANY"]);
export const activityCategorySchema = z.enum(["FOOD", "TRAVEL", "MOVIE", "OUTDOORS", "CULTURE", "SHOPPING", "OTHER"]);
export const requestStatusSchema = z.enum(["PENDING", "ACCEPTED", "DECLINED", "CANCELLED"]);

export type ActivityCategory = (typeof ActivityCategory)[keyof typeof ActivityCategory];

export interface UserDocument {
  _id: import("mongodb").ObjectId;
  email: string;
  passwordHash: string;
  name: string;
  age?: number;
  bio?: string;
  avatarUrl?: string;
  gender: "MALE" | "FEMALE" | "OTHER";
  genderPreference: "MALE" | "FEMALE" | "ANY";
  city: string;
  interests: string[];
  verified: boolean;
  createdAt: Date;
}

export interface ActivityDocument {
  _id: import("mongodb").ObjectId;
  title: string;
  category: ActivityCategory;
  placeName: string;
  address: string;
  city: string;
  latitude?: number;
  longitude?: number;
  startsAt: Date;
  budgetMin?: number;
  budgetMax?: number;
  companionsNeeded: number;
  genderPreference: "MALE" | "FEMALE" | "ANY";
  description: string;
  imageUrl?: string;
  hostId: import("mongodb").ObjectId;
  createdAt: Date;
}

export interface JoinRequestDocument {
  _id: import("mongodb").ObjectId;
  activityId: import("mongodb").ObjectId;
  userId: import("mongodb").ObjectId;
  status: RequestStatus;
  message?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface MessageDocument {
  _id: import("mongodb").ObjectId;
  activityId: import("mongodb").ObjectId;
  senderId: import("mongodb").ObjectId;
  content: string;
  createdAt: Date;
}

export interface ReviewDocument {
  _id: import("mongodb").ObjectId;
  authorId: import("mongodb").ObjectId;
  subjectId: import("mongodb").ObjectId;
  rating: number;
  comment?: string;
  createdAt: Date;
}

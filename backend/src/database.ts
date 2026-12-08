import "dotenv/config";
import { Collection, MongoClient } from "mongodb";
import type { ActivityDocument, JoinRequestDocument, MessageDocument, ReviewDocument, UserDocument } from "./domain.js";

const uri = process.env.MONGODB_URI;
if (!uri) throw new Error("MONGODB_URI must be set");

export const mongoClient = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
const database = mongoClient.db(process.env.MONGODB_DATABASE || "together");

export const users: Collection<Omit<UserDocument, "_id">> = database.collection("users");
export const activities: Collection<Omit<ActivityDocument, "_id">> = database.collection("activities");
export const joinRequests: Collection<Omit<JoinRequestDocument, "_id">> = database.collection("joinRequests");
export const messages: Collection<Omit<MessageDocument, "_id">> = database.collection("messages");
export const reviews: Collection<Omit<ReviewDocument, "_id">> = database.collection("reviews");

export async function connectDatabase() {
  await mongoClient.connect();
  await Promise.all([
    users.createIndex({ email: 1 }, { unique: true }),
    activities.createIndex({ city: 1, startsAt: 1 }),
    activities.createIndex({ category: 1, startsAt: 1 }),
    activities.createIndex({ hostId: 1, startsAt: 1 }),
    joinRequests.createIndex({ activityId: 1, userId: 1 }, { unique: true }),
    joinRequests.createIndex({ userId: 1, status: 1 }),
    joinRequests.createIndex({ activityId: 1, status: 1 }),
    messages.createIndex({ activityId: 1, createdAt: 1 }),
    reviews.createIndex({ subjectId: 1, createdAt: -1 }),
  ]);
}

export async function closeDatabase() {
  await mongoClient.close();
}

export function isDuplicateKeyError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === 11000;
}

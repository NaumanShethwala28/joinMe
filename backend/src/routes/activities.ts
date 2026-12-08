import { Router } from "express";
import { ObjectId } from "mongodb";
import { z } from "zod";
import { ActivityCategory, RequestStatus, activityCategorySchema, genderPreferenceSchema, type ActivityDocument } from "../domain.js";
import { authenticate } from "../middleware/auth.js";
import { activityViews } from "../presenters.js";
import { activities, joinRequests } from "../database.js";

const router = Router();
const activityInput = z.object({
  title: z.string().trim().min(4).max(100),
  category: activityCategorySchema,
  placeName: z.string().trim().min(2).max(120),
  address: z.string().trim().min(3).max(200),
  city: z.string().trim().min(2).max(100),
  startsAt: z.coerce.date().refine((date) => date.getTime() > Date.now(), "Choose a future date and time."),
  budgetMin: z.number().int().min(0).optional(),
  budgetMax: z.number().int().min(0).optional(),
  companionsNeeded: z.number().int().min(1).max(10).default(1),
  genderPreference: genderPreferenceSchema.default("ANY"),
  description: z.string().trim().min(10).max(2000),
});

function escapedRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

router.get("/", async (request, response, next) => {
  try {
    const category = typeof request.query.category === "string" && Object.values(ActivityCategory).includes(request.query.category as ActivityCategory)
      ? request.query.category as ActivityCategory
      : undefined;
    const city = typeof request.query.city === "string" ? request.query.city.trim().slice(0, 100) : undefined;
    const search = typeof request.query.search === "string" ? request.query.search.trim().slice(0, 100) : undefined;
    const startsAfter = typeof request.query.startsAfter === "string" ? new Date(request.query.startsAfter) : undefined;
    const startsBefore = typeof request.query.startsBefore === "string" ? new Date(request.query.startsBefore) : undefined;
    const startsAt: { $gt: Date; $gte?: Date; $lte?: Date } = { $gt: new Date() };
    if (startsAfter && !Number.isNaN(startsAfter.getTime())) startsAt.$gte = startsAfter;
    if (startsBefore && !Number.isNaN(startsBefore.getTime())) startsAt.$lte = startsBefore;
    const filter = {
      startsAt,
      ...(category ? { category } : {}),
      ...(city ? { city: { $regex: escapedRegex(city), $options: "i" } } : {}),
      ...(search ? {
        $or: ["title", "placeName", "address", "city"].map((field) => ({ [field]: { $regex: escapedRegex(search), $options: "i" } })),
      } : {}),
    };
    const documents = await activities.find(filter).sort({ startsAt: 1 }).limit(60).toArray();
    response.json({ activities: await activityViews(documents, { requests: true }) });
  } catch (error) {
    next(error);
  }
});

router.post("/", authenticate, async (request, response, next) => {
  const parsed = activityInput.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: parsed.error.issues[0]?.message || "Please check your activity details." });
    return;
  }
  if (parsed.data.budgetMin !== undefined && parsed.data.budgetMax !== undefined && parsed.data.budgetMin > parsed.data.budgetMax) {
    response.status(400).json({ error: "The minimum budget can't be higher than the maximum." });
    return;
  }
  if (!ObjectId.isValid(request.userId || "")) {
    response.status(401).json({ error: "Please sign in again." });
    return;
  }
  try {
    const activity: Omit<ActivityDocument, "_id"> = {
      ...parsed.data,
      hostId: new ObjectId(request.userId),
      createdAt: new Date(),
    };
    const result = await activities.insertOne(activity);
    const created = { ...activity, _id: result.insertedId };
    response.status(201).json({ activity: (await activityViews([created], { requests: true }))[0] });
  } catch (error) {
    next(error);
  }
});

router.get("/mine/hosted", authenticate, async (request, response, next) => {
  if (!ObjectId.isValid(request.userId || "")) {
    response.status(401).json({ error: "Please sign in again." });
    return;
  }
  try {
    const documents = await activities.find({ hostId: new ObjectId(request.userId) }).sort({ startsAt: 1 }).toArray();
    response.json({ activities: await activityViews(documents, { requests: true }) });
  } catch (error) {
    next(error);
  }
});

router.get("/mine/requests", authenticate, async (request, response, next) => {
  if (!ObjectId.isValid(request.userId || "")) {
    response.status(401).json({ error: "Please sign in again." });
    return;
  }
  try {
    const requests = await joinRequests.find({
      userId: new ObjectId(request.userId),
      status: { $in: [RequestStatus.PENDING, RequestStatus.ACCEPTED] },
    }).sort({ createdAt: -1 }).toArray();
    const statusByActivity = new Map(requests.map((joinRequest) => [joinRequest.activityId.toHexString(), joinRequest.status]));
    const documents = await activities.find({ _id: { $in: requests.map((joinRequest) => joinRequest.activityId) } }).toArray();
    response.json({ requests: await activityViews(documents, { requests: true, joinRequestStatuses: statusByActivity }) });
  } catch (error) {
    next(error);
  }
});

export default router;

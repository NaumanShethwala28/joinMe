import { Router } from "express";
import { ObjectId } from "mongodb";
import { z } from "zod";
import type { Server } from "socket.io";
import { authenticate } from "../middleware/auth.js";
import { areCompanionsCompatible } from "../matching.js";
import { activities, isDuplicateKeyError, joinRequests, users } from "../database.js";
import { RequestStatus } from "../domain.js";
import { profile } from "../presenters.js";

export function requestRoutes(io: Server) {
  const router = Router();
  router.post("/:activityId/requests", authenticate, async (request, response, next) => {
    const message = z.object({ message: z.string().max(500).optional() }).safeParse(request.body);
    if (!message.success) {
      response.status(400).json({ error: "Your note is too long." });
      return;
    }
    if (!ObjectId.isValid(request.params.activityId) || !ObjectId.isValid(request.userId || "")) {
      response.status(404).json({ error: "This plan is no longer available." });
      return;
    }
    try {
      const activityId = new ObjectId(request.params.activityId);
      const userId = new ObjectId(request.userId);
      const activity = await activities.findOne({ _id: activityId });
      if (!activity) {
        response.status(404).json({ error: "This plan is no longer available." });
        return;
      }
      if (activity.hostId.equals(userId)) {
        response.status(400).json({ error: "You can't request to join your own plan." });
        return;
      }
      if (activity.startsAt <= new Date()) {
        response.status(400).json({ error: "This plan has already started." });
        return;
      }
      const acceptedCount = await joinRequests.countDocuments({ activityId, status: RequestStatus.ACCEPTED });
      if (acceptedCount >= activity.companionsNeeded) {
        response.status(409).json({ error: "This plan already has all the companions it needs." });
        return;
      }
      const [host, companion] = await Promise.all([
        users.findOne({ _id: activity.hostId }),
        users.findOne({ _id: userId }),
      ]);
      if (!host || !companion) {
        response.status(401).json({ error: "Please sign in again." });
        return;
      }
      if (!areCompanionsCompatible(host.gender, activity.genderPreference, companion.gender, companion.genderPreference)) {
        response.status(403).json({ error: "This plan isn't a mutual match for your companion preferences." });
        return;
      }
      const now = new Date();
      const joinRequest = {
        activityId,
        userId,
        status: RequestStatus.PENDING,
        ...(message.data.message ? { message: message.data.message } : {}),
        createdAt: now,
        updatedAt: now,
      };
      const result = await joinRequests.insertOne(joinRequest);
      io.to(`user:${activity.hostId.toHexString()}`).emit("notification", {
        type: "join_request",
        message: `${companion.name} would love to join your plan.`,
        activityId: activityId.toHexString(),
        requestId: result.insertedId.toHexString(),
      });
      response.status(201).json({
        request: { ...joinRequest, id: result.insertedId.toHexString(), user: profile(companion) },
      });
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        response.status(409).json({ error: "You've already requested to join this plan." });
        return;
      }
      next(error);
    }
  });

  router.get("/:activityId/requests", authenticate, async (request, response, next) => {
    if (!ObjectId.isValid(request.params.activityId) || !ObjectId.isValid(request.userId || "")) {
      response.status(404).json({ error: "This plan could not be found." });
      return;
    }
    try {
      const activityId = new ObjectId(request.params.activityId);
      const activity = await activities.findOne({ _id: activityId }, { projection: { hostId: 1 } });
      if (!activity) {
        response.status(404).json({ error: "This plan could not be found." });
        return;
      }
      if (!activity.hostId.equals(new ObjectId(request.userId))) {
        response.status(403).json({ error: "Only the host can view these requests." });
        return;
      }
      const requests = await joinRequests.find({ activityId }).sort({ createdAt: -1 }).toArray();
      const requestUsers = await users.find({ _id: { $in: requests.map((item) => item.userId) } }).toArray();
      const userById = new Map(requestUsers.map((user) => [user._id.toHexString(), profile(user)]));
      response.json({
        requests: requests.map(({ _id, activityId: requestActivityId, userId, ...fields }) => ({
          ...fields,
          id: _id.toHexString(),
          activityId: requestActivityId.toHexString(),
          userId: userId.toHexString(),
          user: userById.get(userId.toHexString()) || null,
        })),
      });
    } catch (error) {
      next(error);
    }
  });

  router.patch("/requests/:requestId", authenticate, async (request, response, next) => {
    const parsed = z.object({ status: z.enum(["ACCEPTED", "DECLINED"]) }).safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ error: "Choose whether to accept or decline this request." });
      return;
    }
    if (!ObjectId.isValid(request.params.requestId) || !ObjectId.isValid(request.userId || "")) {
      response.status(404).json({ error: "This request could not be found." });
      return;
    }
    try {
      const joinRequestId = new ObjectId(request.params.requestId);
      const joinRequest = await joinRequests.findOne({ _id: joinRequestId });
      if (!joinRequest) {
        response.status(404).json({ error: "This request could not be found." });
        return;
      }
      const [activity, companion] = await Promise.all([
        activities.findOne({ _id: joinRequest.activityId }),
        users.findOne({ _id: joinRequest.userId }),
      ]);
      if (!activity || !companion) {
        response.status(404).json({ error: "This request could not be found." });
        return;
      }
      if (!activity.hostId.equals(new ObjectId(request.userId))) {
        response.status(403).json({ error: "Only the plan's host can respond to this request." });
        return;
      }
      if (joinRequest.status !== RequestStatus.PENDING) {
        response.status(409).json({ error: "This request has already been answered." });
        return;
      }
      if (parsed.data.status === "ACCEPTED") {
        const [acceptedCount, host] = await Promise.all([
          joinRequests.countDocuments({
            activityId: activity._id,
            status: RequestStatus.ACCEPTED,
          }),
          users.findOne({ _id: activity.hostId }),
        ]);
        if (acceptedCount >= activity.companionsNeeded) {
          response.status(409).json({ error: "This plan already has all the companions it needs." });
          return;
        }
        if (!host) {
          response.status(404).json({ error: "This plan's host could not be found." });
          return;
        }
        if (!areCompanionsCompatible(host.gender, activity.genderPreference, companion.gender, companion.genderPreference)) {
          response.status(403).json({ error: "This request no longer meets the mutual companion preferences." });
          return;
        }
      }
      const updatedAt = new Date();
      const update = await joinRequests.updateOne(
        { _id: joinRequestId, status: RequestStatus.PENDING },
        { $set: { status: parsed.data.status, updatedAt } },
      );
      if (!update.modifiedCount) {
        response.status(409).json({ error: "This request has already been answered." });
        return;
      }
      io.to(`user:${joinRequest.userId.toHexString()}`).emit("notification", {
        type: parsed.data.status === "ACCEPTED" ? "request_accepted" : "request_declined",
        message: parsed.data.status === "ACCEPTED" ? "Your request was accepted! You can now chat." : "Your request wasn't accepted this time.",
        activityId: joinRequest.activityId.toHexString(),
      });
      response.json({
        request: {
          id: joinRequestId.toHexString(),
          activityId: joinRequest.activityId.toHexString(),
          userId: joinRequest.userId.toHexString(),
          status: parsed.data.status,
          ...(joinRequest.message ? { message: joinRequest.message } : {}),
          createdAt: joinRequest.createdAt,
          updatedAt,
        },
      });
    } catch (error) {
      next(error);
    }
  });

  return router;
}

import { Router } from "express";
import { ObjectId } from "mongodb";
import { z } from "zod";
import type { Server } from "socket.io";
import { authenticate } from "../middleware/auth.js";
import { activities, joinRequests, messages, users } from "../database.js";
import { RequestStatus } from "../domain.js";

async function canChat(activityId: ObjectId, userId: ObjectId) {
  const activity = await activities.findOne({ _id: activityId }, { projection: { hostId: 1 } });
  if (!activity) return false;
  const participant = activity.hostId.equals(userId)
    ? { activityId, status: RequestStatus.ACCEPTED }
    : { activityId, userId, status: RequestStatus.ACCEPTED };
  return (await joinRequests.countDocuments(participant)) > 0;
}

function messageDto(message: {
  _id: ObjectId;
  activityId: ObjectId;
  senderId: ObjectId;
  content: string;
  createdAt: Date;
}, sender: { name: string; avatarUrl?: string } | null) {
  return {
    id: message._id.toHexString(),
    activityId: message.activityId.toHexString(),
    content: message.content,
    createdAt: message.createdAt,
    sender: {
      id: message.senderId.toHexString(),
      name: sender?.name || "Together member",
      ...(sender?.avatarUrl ? { avatarUrl: sender.avatarUrl } : {}),
    },
  };
}

export function messageRoutes(io: Server) {
  const router = Router();
  router.get("/:activityId/messages", authenticate, async (request, response, next) => {
    if (!ObjectId.isValid(request.params.activityId) || !ObjectId.isValid(request.userId || "")) {
      response.status(404).json({ error: "This conversation could not be found." });
      return;
    }
    try {
      const activityId = new ObjectId(request.params.activityId);
      const userId = new ObjectId(request.userId);
      if (!(await canChat(activityId, userId))) {
        response.status(403).json({ error: "Chat opens after a request is accepted." });
        return;
      }
      const results = await messages.find({ activityId }).sort({ createdAt: 1 }).limit(200).toArray();
      const senders = await users.find({ _id: { $in: [...new Map(results.map((message) => [message.senderId.toHexString(), message.senderId])).values()] } }).toArray();
      const senderById = new Map(senders.map((sender) => [sender._id.toHexString(), sender]));
      response.json({ messages: results.map((message) => messageDto(message, senderById.get(message.senderId.toHexString()) || null)) });
    } catch (error) {
      next(error);
    }
  });
  router.post("/:activityId/messages", authenticate, async (request, response, next) => {
    const parsed = z.object({ content: z.string().trim().min(1).max(2000) }).safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ error: "Messages need to be between 1 and 2,000 characters." });
      return;
    }
    if (!ObjectId.isValid(request.params.activityId) || !ObjectId.isValid(request.userId || "")) {
      response.status(404).json({ error: "This conversation could not be found." });
      return;
    }
    try {
      const activityId = new ObjectId(request.params.activityId);
      const senderId = new ObjectId(request.userId);
      if (!(await canChat(activityId, senderId))) {
        response.status(403).json({ error: "Chat opens after a request is accepted." });
        return;
      }
      const message = {
        activityId,
        senderId,
        content: parsed.data.content,
        createdAt: new Date(),
      };
      const result = await messages.insertOne(message);
      const sender = await users.findOne({ _id: senderId });
      const dto = messageDto({ ...message, _id: result.insertedId }, sender);
      io.to(`activity:${activityId.toHexString()}`).emit("message", dto);
      response.status(201).json({ message: dto });
    } catch (error) {
      next(error);
    }
  });
  return router;
}

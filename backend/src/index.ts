import "dotenv/config";
import { createServer } from "node:http";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import { ObjectId } from "mongodb";
import { activities, closeDatabase, connectDatabase, joinRequests } from "./database.js";
import { RequestStatus } from "./domain.js";
import authRoutes from "./routes/auth.js";
import activityRoutes from "./routes/activities.js";
import { requestRoutes } from "./routes/requests.js";
import { messageRoutes } from "./routes/messages.js";

if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI must be set");
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) throw new Error("Set JWT_SECRET to a random secret of at least 32 characters.");

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: { origin: process.env.CLIENT_ORIGIN || "http://localhost:5173", methods: ["GET", "POST"] },
});

app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_ORIGIN || "http://localhost:5173" }));
app.use(express.json({ limit: "32kb" }));
app.use("/api/auth", rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false }), authRoutes);
app.use("/api/activities", activityRoutes);
app.use("/api/activities", requestRoutes(io));
app.use("/api/activities", messageRoutes(io));
app.get("/api/health", (_request, response) => response.json({ status: "ok" }));
app.use((_request, response) => response.status(404).json({ error: "That endpoint could not be found." }));
app.use((error: unknown, _request: express.Request, response: express.Response, _next: express.NextFunction) => {
  console.error(error);
  response.status(500).json({ error: "Something went wrong on our end. Please try again." });
});

function tokenFrom(value: unknown) {
  if (typeof value !== "string") return null;
  try {
    const payload = jwt.verify(value, process.env.JWT_SECRET!);
    return typeof payload !== "string" && typeof payload.sub === "string" ? payload.sub : null;
  } catch {
    return null;
  }
}

io.use((socket, next) => {
  const userId = tokenFrom(socket.handshake.auth.token);
  if (!userId) {
    next(new Error("Authentication required"));
    return;
  }
  socket.data.userId = userId;
  next();
});

io.on("connection", (socket) => {
  const userId = socket.data.userId as string;
  socket.join(`user:${userId}`);
  socket.on("join_activity", async (activityId: unknown, acknowledge?: (result: { ok: boolean; error?: string }) => void) => {
    if (typeof activityId !== "string" || activityId.length > 100) {
      acknowledge?.({ ok: false, error: "Invalid activity." });
      return;
    }
    try {
      if (!ObjectId.isValid(activityId) || !ObjectId.isValid(userId)) {
        acknowledge?.({ ok: false, error: "Invalid activity." });
        return;
      }
      const objectActivityId = new ObjectId(activityId);
      const objectUserId = new ObjectId(userId);
      const activity = await activities.findOne({ _id: objectActivityId }, { projection: { hostId: 1 } });
      const accepted = activity && (activity.hostId.equals(objectUserId)
        ? await joinRequests.countDocuments({ activityId: objectActivityId, status: RequestStatus.ACCEPTED }) > 0
        : await joinRequests.countDocuments({ activityId: objectActivityId, userId: objectUserId, status: RequestStatus.ACCEPTED }) > 0);
      if (!accepted) {
        acknowledge?.({ ok: false, error: "Chat opens after a request is accepted." });
        return;
      }
      socket.join(`activity:${objectActivityId.toHexString()}`);
      acknowledge?.({ ok: true });
    } catch (error) {
      console.error("Could not join activity chat:", error);
      acknowledge?.({ ok: false, error: "Could not join this chat." });
    }
  });
});

const port = Number(process.env.PORT || 4000);
try {
  await connectDatabase();
} catch (error) {
  console.error(
    "Could not connect to MongoDB. Start MongoDB at MONGODB_URI or set MONGODB_URI to your Atlas connection string.",
    error,
  );
  process.exit(1);
}
const server = httpServer.listen(port, () => console.log(`Together API listening on ${port}`));

async function shutdown() {
  server.close(async () => {
    await closeDatabase();
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

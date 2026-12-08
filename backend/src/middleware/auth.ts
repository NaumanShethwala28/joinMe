import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";

declare global {
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

function getSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET must be set");
  return secret;
}

export function signToken(userId: string) {
  return jwt.sign({ sub: userId }, getSecret(), { expiresIn: "7d" });
}

export function authenticate(request: Request, response: Response, next: NextFunction) {
  const value = request.header("authorization");
  if (!value?.startsWith("Bearer ")) {
    response.status(401).json({ error: "Please sign in to continue." });
    return;
  }
  try {
    const payload = jwt.verify(value.slice(7), getSecret());
    if (typeof payload === "string" || typeof payload.sub !== "string") {
      response.status(401).json({ error: "Your session is invalid. Please sign in again." });
      return;
    }
    request.userId = payload.sub;
    next();
  } catch {
    response.status(401).json({ error: "Your session has expired. Please sign in again." });
  }
}

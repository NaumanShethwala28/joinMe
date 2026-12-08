import { Router } from "express";
import bcrypt from "bcryptjs";
import { ObjectId } from "mongodb";
import { z } from "zod";
import { users, isDuplicateKeyError } from "../database.js";
import { genderPreferenceSchema, genderSchema, type UserDocument } from "../domain.js";
import { authenticate, signToken } from "../middleware/auth.js";

const router = Router();

const signupSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(8).max(128),
  name: z.string().trim().min(2).max(80),
  age: z.number().int().min(18).max(120),
  city: z.string().trim().min(2).max(100),
  bio: z.string().trim().max(500).optional(),
  avatarUrl: z.string().url().max(500).optional(),
  interests: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  gender: genderSchema,
  genderPreference: genderPreferenceSchema.default("ANY"),
});

function publicUser(user: UserDocument) {
  const { _id, passwordHash: _passwordHash, ...fields } = user;
  return { id: _id.toHexString(), ...fields };
}

router.post("/register", async (request, response, next) => {
  const parsed = signupSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: parsed.error.issues[0]?.message || "Please check your details." });
    return;
  }
  try {
    const user: Omit<UserDocument, "_id"> = {
      ...parsed.data,
      email: parsed.data.email.toLowerCase(),
      passwordHash: await bcrypt.hash(parsed.data.password, 12),
      verified: false,
      createdAt: new Date(),
    };
    const result = await users.insertOne(user);
    response.status(201).json({ user: publicUser({ ...user, _id: result.insertedId }), token: signToken(result.insertedId.toHexString()) });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      response.status(409).json({ error: "An account with that email already exists." });
      return;
    }
    next(error);
  }
});

router.post("/login", async (request, response, next) => {
  const parsed = z.object({ email: z.string().email().max(254), password: z.string().min(1).max(128) }).safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: "Enter a valid email and password." });
    return;
  }
  try {
    const user = await users.findOne({ email: parsed.data.email.toLowerCase() });
    if (!user || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) {
      response.status(401).json({ error: "That email and password don't match." });
      return;
    }
    response.json({ user: publicUser(user), token: signToken(user._id.toHexString()) });
  } catch (error) {
    next(error);
  }
});

router.get("/me", authenticate, async (request, response, next) => {
  try {
    if (!ObjectId.isValid(request.userId || "")) {
      response.status(401).json({ error: "Your session is invalid. Please sign in again." });
      return;
    }
    const user = await users.findOne({ _id: new ObjectId(request.userId) });
    if (!user) {
      response.status(404).json({ error: "That account could not be found." });
      return;
    }
    response.json({ user: publicUser(user) });
  } catch (error) {
    next(error);
  }
});

export default router;

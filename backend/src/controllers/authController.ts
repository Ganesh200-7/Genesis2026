import { NextFunction, Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { prisma } from "../config/prisma";
import { env } from "../config/env";
import { AuthRequest } from "../middleware/auth";
import { logActivity } from "../utils/activity";

const registerSchema = z.object({
  email: z.string().email(),
  fullName: z.string().min(2).max(255),
  password: z.string().min(6).max(128),
  role: z.enum(["admin", "analyst", "viewer"]).optional().default("analyst"),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function register(req: Request, res: Response, next: NextFunction) {
  try {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ detail: parsed.error.issues[0]?.message ?? "Invalid input" });
    return;
  }

  const existing = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  if (existing) {
    res.status(400).json({ detail: "An account with this email already exists." });
    return;
  }

  const hashedPassword = await bcrypt.hash(parsed.data.password, 10);
  const user = await prisma.user.create({
    data: {
      email: parsed.data.email,
      fullName: parsed.data.fullName,
      hashedPassword,
      role: parsed.data.role,
    },
    select: { id: true, email: true, fullName: true, role: true, isActive: true, createdAt: true },
  });

  await logActivity({
    action: "USER_REGISTERED",
    entityType: "user",
    entityId: user.id,
    userEmail: user.email,
    summary: `Registered user ${user.email} (${user.role}).`,
  });

  const accessToken = jwt.sign(
    { sub: user.email, role: user.role },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions["expiresIn"] }
  );

  res.status(201).json({ access_token: accessToken, token_type: "bearer", user });
  } catch (err) {
    next(err);
  }
}

export async function login(req: Request, res: Response, next: NextFunction) {
  try {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ detail: "Valid email and password are required." });
    return;
  }

  const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  if (!user || !(await bcrypt.compare(parsed.data.password, user.hashedPassword))) {
    res.status(401).json({ detail: "Invalid email or password." });
    return;
  }
  if (!user.isActive) {
    res.status(403).json({ detail: "User account is inactive." });
    return;
  }

  const accessToken = jwt.sign(
    { sub: user.email, role: user.role },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions["expiresIn"] }
  );

  res.json({
    access_token: accessToken,
    token_type: "bearer",
    user: {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      isActive: user.isActive,
      createdAt: user.createdAt,
    },
  });
  } catch (err) {
    next(err);
  }
}

export async function getMe(req: AuthRequest, res: Response) {
  res.json(req.user);
}

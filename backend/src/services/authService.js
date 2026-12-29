import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/errors.js';

function sanitizeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt.toISOString(),
  };
}

function issueAccessToken(user) {
  const jti = crypto.randomUUID();
  const token = jwt.sign(
    {
      sub: user.id,
      email: user.email,
      role: user.role,
      jti,
    },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN }
  );
  return token;
}

export const authService = {
  async register({ name, email, password, role }) {
    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existing) {
      throw new AppError('An account with this email already exists.', 409, 'EMAIL_EXISTS');
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        role: role || 'AGENT',
      },
    });

    return {
      user: sanitizeUser(user),
    };
  },

  async login({ email, password }) {
    const user = await prisma.user.findFirst({
      where: {
        email,
        deletedAt: null,
      },
    });

    if (!user || !user.isActive) {
      throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
    }

    const token = issueAccessToken(user);

    return {
      token,
      user: sanitizeUser(user),
    };
  },

  async logout({ userId, jti, exp }) {
    if (!jti) {
      return { loggedOut: true };
    }

    const expiresAt = exp ? new Date(exp * 1000) : new Date(Date.now() + 7 * 86400000);
    await prisma.revokedToken.upsert({
      where: { jti },
      update: {},
      create: {
        jti,
        userId,
        expiresAt,
      },
    });

    return { loggedOut: true };
  },

  async getProfile(userId) {
    const user = await prisma.user.findFirst({
      where: {
        id: userId,
        isActive: true,
        deletedAt: null,
      },
    });

    if (!user) {
      throw new AppError('User not found.', 404, 'NOT_FOUND');
    }

    return sanitizeUser(user);
  },
};

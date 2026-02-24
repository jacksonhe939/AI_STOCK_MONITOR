// StockPilot API - Authentication Service

import { FastifyRequest, FastifyReply } from 'fastify';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from './db';

const JWT_SECRET = process.env.JWT_SECRET || 'super-secret-key-change-in-production';
const SALT_ROUNDS = 10;

// ===== Types =====

export interface AuthUser {
  id: string;
  email: string;
  telegramChatId?: string;
  role: 'user' | 'pro' | 'admin';
}

declare module 'fastify' {
  interface FastifyRequest {
    user?: AuthUser;
  }
}

// ===== Password Utilities =====

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

// ===== JWT Utilities =====

export function generateToken(user: AuthUser): string {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

export function verifyToken(token: string): AuthUser | null {
  try {
    return jwt.verify(token, JWT_SECRET) as AuthUser;
  } catch {
    return null;
  }
}

// ===== Auth Middleware =====

export async function authMiddleware(request: FastifyRequest, reply: FastifyReply) {
  const authHeader = request.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    reply.code(401).send({ error: 'Missing authorization token' });
    return;
  }

  const token = authHeader.slice(7);
  const user = verifyToken(token);

  if (!user) {
    reply.code(401).send({ error: 'Invalid or expired token' });
    return;
  }

  request.user = user;
}

// ===== Optional Auth Middleware =====

export async function optionalAuthMiddleware(request: FastifyRequest, reply: FastifyReply) {
  const authHeader = request.headers.authorization;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7);
    const user = verifyToken(token);
    if (user) {
      request.user = user;
    }
  }
}

// ===== Auth Service =====

export class AuthService {

  // Register new user
  static async register(email: string, password: string, telegramChatId?: string): Promise<{ user: AuthUser; token: string } | null> {
    try {
      // Check if user exists
      const existing = await prisma.user.findUnique({ where: { email } });
      if (existing) {
        return null; // User already exists
      }

      // Create user
      const passwordHash = await hashPassword(password);
      const user = await prisma.user.create({
        data: {
          email,
          passwordHash,
          telegramChatId,
          settings: {
            notifications: {
              telegram: !!telegramChatId,
              email: true,
              dailyDigest: true,
              priceAlerts: true,
              newsAlerts: true,
              insiderAlerts: true
            },
            timezone: 'America/New_York',
            language: 'en',
            riskTolerance: 'moderate'
          }
        }
      });

      const authUser: AuthUser = {
        id: user.id,
        email: user.email,
        telegramChatId: user.telegramChatId || undefined,
        role: user.role
      };

      return {
        user: authUser,
        token: generateToken(authUser)
      };
    } catch (error) {
      console.error('Registration error:', error);
      return null;
    }
  }

  // Login
  static async login(email: string, password: string): Promise<{ user: AuthUser; token: string } | null> {
    try {
      const user = await prisma.user.findUnique({ where: { email } });

      if (!user || !user.passwordHash) {
        return null;
      }

      const valid = await verifyPassword(password, user.passwordHash);
      if (!valid) {
        return null;
      }

      const authUser: AuthUser = {
        id: user.id,
        email: user.email,
        telegramChatId: user.telegramChatId || undefined,
        role: user.role
      };

      return {
        user: authUser,
        token: generateToken(authUser)
      };
    } catch (error) {
      console.error('Login error:', error);
      return null;
    }
  }

  // Link Telegram
  static async linkTelegram(userId: string, telegramChatId: string, telegramUsername?: string): Promise<boolean> {
    try {
      await prisma.user.update({
        where: { id: userId },
        data: { telegramChatId, telegramUsername }
      });
      return true;
    } catch (error) {
      console.error('Telegram link error:', error);
      return false;
    }
  }

  // Get user by ID
  static async getUser(userId: string) {
    return prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        telegramChatId: true,
        telegramUsername: true,
        role: true,
        settings: true,
        createdAt: true
      }
    });
  }

  // Update settings
  static async updateSettings(userId: string, settings: Record<string, any>) {
    return prisma.user.update({
      where: { id: userId },
      data: { settings }
    });
  }
}

export default AuthService;

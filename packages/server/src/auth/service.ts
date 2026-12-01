import crypto from 'node:crypto';
import {
  ErrorCode,
  resolveUserAvatar,
  type LoginRequest,
  type QuickPassportRequest,
  type RegisterRequest,
  type UpdateProfileRequest,
  type UserProfile,
} from '@deskgame/shared';
import type { AppConfig } from '../config/env.js';
import type { UserRepository } from '../db/repositories.js';
import { signJwt, verifyJwt } from './jwt.js';

export class AuthError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string,
    public readonly statusCode = 400,
  ) {
    super(message);
  }
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const [salt, expectedHex] = stored.split(':');
  if (!salt || !expectedHex) return false;
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  const actualBuf = crypto.scryptSync(password, salt, 64);
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export class AuthService {
  constructor(
    private readonly userRepo: UserRepository,
    private readonly config: AppConfig,
  ) {}

  private signForUser(user: UserProfile): string {
    return signJwt(
      { sub: user.id, username: user.username, nickname: user.nickname },
      this.config.jwtSecret,
    );
  }

  register(input: RegisterRequest): { token: string; user: UserProfile } {
    if (input.inviteCode !== this.config.serverInviteCode) {
      throw new AuthError(ErrorCode.INVALID_INVITE_CODE, '服务器邀请口令不正确', 403);
    }

    const existing = this.userRepo.findByUsername(input.username);
    if (existing) {
      throw new AuthError(ErrorCode.USER_EXISTS, '该用户名已被注册', 409);
    }

    const user: UserProfile = {
      id: `usr_${crypto.randomUUID()}`,
      username: input.username,
      nickname: input.nickname,
      avatar: resolveUserAvatar(input.avatar, input.nickname || input.username),
      createdAt: new Date().toISOString(),
    };

    this.userRepo.create({
      ...user,
      passwordHash: hashPassword(input.password),
    });

    return { token: this.signForUser(user), user };
  }

  issueQuickPassport(
    input: QuickPassportRequest,
    existingUser?: UserProfile | null,
  ): { token: string; user: UserProfile } {
    if (input.inviteCode !== this.config.serverInviteCode) {
      throw new AuthError(ErrorCode.INVALID_INVITE_CODE, '服务器邀请口令不正确', 403);
    }

    if (existingUser) {
      const nextAvatar = input.avatar
        ? resolveUserAvatar(input.avatar, input.nickname)
        : resolveUserAvatar(existingUser.avatar, existingUser.id);
      const updated = this.userRepo.updateProfile(
        existingUser.id,
        input.nickname,
        nextAvatar,
      );
      if (updated) {
        return { token: this.signForUser(updated), user: updated };
      }
    }

    const shortCode = crypto.randomBytes(4).toString('hex');
    const id = `usr_${crypto.randomUUID()}`;
    const user: UserProfile = {
      id,
      username: `guest_${shortCode}`,
      nickname: input.nickname,
      avatar: resolveUserAvatar(input.avatar, `${input.nickname}_${shortCode}`),
      createdAt: new Date().toISOString(),
    };

    this.userRepo.create({
      ...user,
      passwordHash: hashPassword(crypto.randomUUID()),
    });

    return { token: this.signForUser(user), user };
  }

  updateProfile(
    userId: string,
    patch: UpdateProfileRequest,
  ): { token: string; user: UserProfile } {
    const current = this.userRepo.findById(userId);
    if (!current) {
      throw new AuthError(ErrorCode.UNAUTHORIZED, '用户不存在', 401);
    }
    const nextAvatar = patch.avatar
      ? resolveUserAvatar(patch.avatar, current.id)
      : resolveUserAvatar(current.avatar, current.id);
    const updated = this.userRepo.updateProfile(
      userId,
      patch.nickname ?? current.nickname,
      nextAvatar,
    );
    if (!updated) {
      throw new AuthError(ErrorCode.UNAUTHORIZED, '更新用户信息失败', 401);
    }
    return { token: this.signForUser(updated), user: updated };
  }

  login(input: LoginRequest): { token: string; user: UserProfile } {
    const record = this.userRepo.findByUsername(input.username);
    if (!record || !verifyPassword(input.password, record.passwordHash)) {
      throw new AuthError(ErrorCode.INVALID_CREDENTIALS, '用户名或密码错误', 401);
    }

    const user: UserProfile = {
      id: record.id,
      username: record.username,
      nickname: record.nickname,
      avatar: resolveUserAvatar(record.avatar, record.id),
      createdAt: record.createdAt,
    };

    return { token: this.signForUser(user), user };
  }

  authenticateToken(token: string | undefined): UserProfile | null {
    if (!token) return null;
    const payload = verifyJwt(token, this.config.jwtSecret);
    if (!payload) return null;
    const found = this.userRepo.findById(payload.sub);
    if (!found) return null;
    return {
      ...found,
      avatar: resolveUserAvatar(found.avatar, found.id),
    };
  }
}

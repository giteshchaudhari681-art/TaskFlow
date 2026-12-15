import crypto from 'node:crypto';
import { RegisterInput, LoginInput } from '@taskflow/validation';
import { AuthUser, AuthResponseData, CurrentUserResponse, UserRole } from '@taskflow/shared';
import { userRepository } from '../repositories/user.repository.js';
import { sessionRepository } from '../repositories/session.repository.js';
import { organizationRepository } from '../repositories/organization.repository.js';
import { hashPassword, comparePassword } from '../lib/auth/password.js';
import { signAccessToken } from '../lib/auth/jwt.js';
import { generateRefreshToken, hashRefreshToken } from '../lib/auth/session.js';
import { env } from '../config/env.js';
import { auditService } from './audit.service.js';
import { AuditAction, ActorType, AuditSource, Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';

export interface RequestMeta {
  userAgent?: string;
  ipAddress?: string;
  requestId?: string;
}

export interface AuthServiceResult {
  data: AuthResponseData;
  rawRefreshToken: string;
}

export class AuthService {
  /**
   * Register a new user and provision an initial organization workspace with OWNER role.
   */
  async register(input: RegisterInput, meta?: RequestMeta): Promise<AuthServiceResult> {
    const existing = await userRepository.findByEmail(input.email);
    if (existing) {
      const err = new Error('An account with this email address already exists');
      (err as unknown as { statusCode: number }).statusCode = 409;
      throw err;
    }

    const orgName = input.organizationName?.trim() || `${input.name}'s Workspace`;
    const baseSlug =
      orgName
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '') || 'workspace';
    const uniqueSlug = `${baseSlug}-${crypto.randomBytes(4).toString('hex')}`;

    const passwordHash = await hashPassword(input.password);

    const { user, organization, membership } = await userRepository.createWithOrganization({
      name: input.name,
      email: input.email,
      passwordHash,
      orgName,
      orgSlug: uniqueSlug,
    });

    // Create session and issue tokens
    const rawRefreshToken = generateRefreshToken();
    const refreshTokenHash = hashRefreshToken(rawRefreshToken);
    const expiresAt = new Date(Date.now() + env.REFRESH_TOKEN_EXPIRES_DAYS * 24 * 60 * 60 * 1000);

    await sessionRepository.create({
      userId: user.id,
      refreshTokenHash,
      expiresAt,
      userAgent: meta?.userAgent,
      ipAddress: meta?.ipAddress,
    });

    const accessToken = signAccessToken({
      sub: user.id,
      email: user.email,
      defaultOrgId: organization.id,
    });

    const authUser: AuthUser = {
      id: user.id,
      email: user.email,
      name: user.name,
      avatarUrl: user.avatarUrl,
    };

    // Audit record for organization provisioning
    await auditService.record({
      organizationId: organization.id,
      actorUserId: user.id,
      actorType: ActorType.USER,
      action: AuditAction.ORGANIZATION_CREATED,
      resourceType: 'Organization',
      resourceId: organization.id,
      requestId: meta?.requestId,
      source: AuditSource.USER,
      metadata: {
        organizationId: organization.id,
        name: organization.name,
        slug: organization.slug,
      },
    });

    return {
      data: {
        user: authUser,
        accessToken,
        defaultOrganization: {
          id: organization.id,
          name: organization.name,
          slug: organization.slug,
          role: membership.role as UserRole,
        },
      },
      rawRefreshToken,
    };
  }

  /**
   * Authenticate an existing user by email and password.
   */
  async login(input: LoginInput, meta?: RequestMeta): Promise<AuthServiceResult> {
    const user = await userRepository.findByEmail(input.email);
    if (!user) {
      const err = new Error('Invalid email or password');
      (err as unknown as { statusCode: number }).statusCode = 401;
      throw err;
    }

    const isValidPassword = await comparePassword(input.password, user.passwordHash);
    if (!isValidPassword) {
      const err = new Error('Invalid email or password');
      (err as unknown as { statusCode: number }).statusCode = 401;
      throw err;
    }

    // Lookup default organization membership
    const memberships = await organizationRepository.getUserMemberships(user.id);
    const primaryMembership = memberships[0];

    // Create session
    const rawRefreshToken = generateRefreshToken();
    const refreshTokenHash = hashRefreshToken(rawRefreshToken);
    const expiresAt = new Date(Date.now() + env.REFRESH_TOKEN_EXPIRES_DAYS * 24 * 60 * 60 * 1000);

    await sessionRepository.create({
      userId: user.id,
      refreshTokenHash,
      expiresAt,
      userAgent: meta?.userAgent,
      ipAddress: meta?.ipAddress,
    });

    const accessToken = signAccessToken({
      sub: user.id,
      email: user.email,
      defaultOrgId: primaryMembership?.organization.id,
    });

    const authUser: AuthUser = {
      id: user.id,
      email: user.email,
      name: user.name,
      avatarUrl: user.avatarUrl,
    };

    if (primaryMembership?.organization.id) {
      await auditService.record({
        organizationId: primaryMembership.organization.id,
        actorUserId: user.id,
        actorType: ActorType.USER,
        action: AuditAction.AUTH_LOGIN,
        resourceType: 'User',
        resourceId: user.id,
        requestId: meta?.requestId,
        source: AuditSource.USER,
        metadata: {
          userId: user.id,
          email: user.email,
          ipAddress: meta?.ipAddress,
          userAgent: meta?.userAgent,
        },
      });
    }

    return {
      data: {
        user: authUser,
        accessToken,
        ...(primaryMembership
          ? {
              defaultOrganization: {
                id: primaryMembership.organization.id,
                name: primaryMembership.organization.name,
                slug: primaryMembership.organization.slug,
                role: primaryMembership.role as UserRole,
              },
            }
          : {}),
      },
      rawRefreshToken,
    };
  }

  /**
   * Rotate a refresh token and issue a fresh access token.
   * Performs reuse detection: if an already-revoked token is presented, all user sessions are revoked.
   */
  async refresh(rawRefreshToken: string, meta?: RequestMeta): Promise<AuthServiceResult> {
    if (!rawRefreshToken) {
      const err = new Error('Refresh token is required');
      (err as unknown as { statusCode: number }).statusCode = 401;
      throw err;
    }

    const tokenHash = hashRefreshToken(rawRefreshToken);
    const newRawRefreshToken = generateRefreshToken();
    const newRefreshTokenHash = hashRefreshToken(newRawRefreshToken);
    const newExpiresAt = new Date(
      Date.now() + env.REFRESH_TOKEN_EXPIRES_DAYS * 24 * 60 * 60 * 1000
    );

    const result = await prisma.$transaction(
      async (tx: Prisma.TransactionClient) => {
        const rows = await tx.$queryRaw<
          Array<{ id: string; revokedAt: Date | null; userId: string; expiresAt: Date }>
        >`
          SELECT id, "revokedAt", "userId", "expiresAt"
          FROM sessions
          WHERE "refreshTokenHash" = ${tokenHash}
          FOR UPDATE
        `;
        const s = rows[0];

        if (!s) {
          return { notFound: true as const };
        }

        // Reuse detection: token has already been revoked
        if (s.revokedAt) {
          await tx.session.updateMany({
            where: { userId: s.userId, revokedAt: null },
            data: { revokedAt: new Date() },
          });
          return { isReuse: true as const, userId: s.userId, sessionId: s.id };
        }

        // Expiration check
        if (s.expiresAt.getTime() < Date.now()) {
          await tx.session.update({
            where: { id: s.id },
            data: { revokedAt: new Date() },
          });
          return { isExpired: true as const };
        }

        // 1. Revoke the old session
        await tx.session.update({
          where: { id: s.id },
          data: { revokedAt: new Date() },
        });

        // 2. Generate replacement session
        await tx.session.create({
          data: {
            userId: s.userId,
            refreshTokenHash: newRefreshTokenHash,
            expiresAt: newExpiresAt,
            rotatedFromSessionId: s.id,
            userAgent: meta?.userAgent,
            ipAddress: meta?.ipAddress,
          },
        });

        const user = await tx.user.findUnique({
          where: { id: s.userId },
        });
        if (!user) {
          return { notFound: true as const };
        }

        return { session: { ...s, user } };
      },
      {
        maxWait: 10_000,
        timeout: 30_000,
      }
    );

    if ('notFound' in result) {
      const err = new Error('Invalid or expired refresh session');
      (err as unknown as { statusCode: number }).statusCode = 401;
      throw err;
    }

    if ('isReuse' in result && result.userId) {
      console.warn(
        `🚨 Suspicious refresh token reuse detected for user ${result.userId}. Revoking all sessions.`
      );
      const memberships = await organizationRepository.getUserMemberships(result.userId);
      const primaryOrgId = memberships[0]?.organization.id;
      if (primaryOrgId) {
        await auditService.record({
          organizationId: primaryOrgId,
          actorUserId: result.userId,
          actorType: ActorType.SYSTEM,
          action: AuditAction.AUTH_REFRESH_REUSE_DETECTED,
          resourceType: 'Session',
          resourceId: result.sessionId,
          requestId: meta?.requestId,
          source: AuditSource.SYSTEM,
          metadata: {
            userId: result.userId,
            sessionId: result.sessionId,
            detectedAt: new Date().toISOString(),
            ipAddress: meta?.ipAddress,
            userAgent: meta?.userAgent,
          },
        });
      }

      const err = new Error('Suspicious session activity detected. Please log in again.');
      (err as unknown as { statusCode: number }).statusCode = 401;
      throw err;
    }

    if ('isExpired' in result) {
      const err = new Error('Refresh session has expired. Please log in again.');
      (err as unknown as { statusCode: number }).statusCode = 401;
      throw err;
    }

    if (!('session' in result) || !result.session) {
      const err = new Error('Invalid session state');
      (err as unknown as { statusCode: number }).statusCode = 401;
      throw err;
    }

    const { session } = result;
    const memberships = await organizationRepository.getUserMemberships(session.userId);
    const primaryMembership = memberships[0];

    const accessToken = signAccessToken({
      sub: session.user.id,
      email: session.user.email,
      defaultOrgId: primaryMembership?.organization.id,
    });

    const authUser: AuthUser = {
      id: session.user.id,
      email: session.user.email,
      name: session.user.name,
      avatarUrl: session.user.avatarUrl,
    };

    return {
      data: {
        user: authUser,
        accessToken,
        ...(primaryMembership
          ? {
              defaultOrganization: {
                id: primaryMembership.organization.id,
                name: primaryMembership.organization.name,
                slug: primaryMembership.organization.slug,
                role: primaryMembership.role as UserRole,
              },
            }
          : {}),
      },
      rawRefreshToken: newRawRefreshToken,
    };
  }

  /**
   * Revoke the session matching the presented refresh token.
   */
  async logout(rawRefreshToken?: string, meta?: RequestMeta): Promise<void> {
    if (!rawRefreshToken) return;
    try {
      const tokenHash = hashRefreshToken(rawRefreshToken);
      const session = await sessionRepository.findByHash(tokenHash);
      if (session && !session.revokedAt) {
        await sessionRepository.revoke(session.id);

        const memberships = await organizationRepository.getUserMemberships(session.userId);
        const primaryOrgId = memberships[0]?.organization.id;
        if (primaryOrgId) {
          await auditService.record({
            organizationId: primaryOrgId,
            actorUserId: session.userId,
            actorType: ActorType.USER,
            action: AuditAction.AUTH_LOGOUT,
            resourceType: 'Session',
            resourceId: session.id,
            requestId: meta?.requestId,
            source: AuditSource.USER,
            metadata: {
              userId: session.userId,
              sessionId: session.id,
            },
          });
        }
      }
    } catch {
      // Logout is idempotent and safe against invalid inputs
    }
  }

  /**
   * Get current authenticated user details and all organization memberships.
   */
  async getCurrentUser(userId: string): Promise<CurrentUserResponse> {
    const user = await userRepository.findById(userId);
    if (!user) {
      const err = new Error('User not found');
      (err as unknown as { statusCode: number }).statusCode = 404;
      throw err;
    }

    const memberships = await organizationRepository.getUserMemberships(userId);

    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        avatarUrl: user.avatarUrl,
      },
      organizations: memberships.map(m => ({
        id: m.id,
        organizationId: m.organization.id,
        organizationName: m.organization.name,
        organizationSlug: m.organization.slug,
        role: m.role as UserRole,
        joinedAt: m.joinedAt.toISOString(),
      })),
    };
  }
}

export const authService = new AuthService();

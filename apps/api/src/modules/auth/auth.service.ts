import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import * as argon2 from 'argon2';
import { createHash, randomBytes } from 'node:crypto';
import { Prisma } from '../../generated/prisma/client';
import { ApiException } from '../../lib/api-error';
import { PrismaService } from '../../lib/prisma.service';
import { AuthCredentials } from './auth.schemas';
import { SESSION_TTL_MS } from './session-cookie';

const ARGON2_OPTIONS: argon2.HashOptions = {
  type: argon2.argon2id,
  memoryCost: 19 * 1024,
  timeCost: 2,
  parallelism: 1,
};
const SESSION_PURGE_INTERVAL_MS = 60 * 60 * 1000;
const GENERIC_LOGIN_ERROR = 'Email or password is incorrect.';
const DUMMY_PASSWORD = 'dummy-password-for-nonexistent-account-check';

export type AuthenticatedUser = {
  id: string;
  email: string;
  createdAt: Date;
};

export type AuthResult = {
  user: AuthenticatedUser;
  token: string;
};

/** Owns password hashing and database-backed session authentication. */
@Injectable()
export class AuthService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AuthService.name);
  private readonly dummyHash = argon2.hash(DUMMY_PASSWORD, ARGON2_OPTIONS);
  private purgeTimer?: NodeJS.Timeout;

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit(): Promise<void> {
    await this.dummyHash;
    await this.purgeExpiredSessions();
    this.purgeTimer = setInterval(() => {
      void this.purgeExpiredSessions().catch(() => {
        this.logger.warn('Expired-session cleanup failed.');
      });
    }, SESSION_PURGE_INTERVAL_MS);
    this.purgeTimer.unref();
  }

  onModuleDestroy(): void {
    if (this.purgeTimer) {
      clearInterval(this.purgeTimer);
    }
  }

  async register(credentials: AuthCredentials): Promise<AuthResult> {
    const passwordHash = await argon2.hash(
      credentials.password,
      ARGON2_OPTIONS,
    );
    const token = randomBytes(32).toString('base64url');
    const tokenHash = hashToken(token);
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

    const user = await this.prisma.$transaction(async (transaction) => {
      let createdUser;
      try {
        createdUser = await transaction.user.create({
          data: {
            email: credentials.email,
            passwordHash,
          },
          select: {
            id: true,
            email: true,
            createdAt: true,
          },
        });
      } catch (error) {
        if (isUniqueConstraintError(error)) {
          throw new ApiException(
            409,
            'EMAIL_ALREADY_REGISTERED',
            'An account with this email already exists.',
          );
        }
        throw error;
      }

      await transaction.session.create({
        data: {
          tokenHash,
          userId: createdUser.id,
          expiresAt,
        },
      });

      return createdUser;
    });

    return { user, token };
  }

  async login(credentials: AuthCredentials): Promise<AuthResult> {
    const user = await this.prisma.user.findUnique({
      where: { email: credentials.email },
      select: {
        id: true,
        email: true,
        createdAt: true,
        passwordHash: true,
      },
    });

    if (!user) {
      await argon2.verify(await this.dummyHash, credentials.password);
      throw new ApiException(401, 'INVALID_CREDENTIALS', GENERIC_LOGIN_ERROR);
    }

    const passwordMatches = await argon2.verify(
      user.passwordHash,
      credentials.password,
    );
    if (!passwordMatches) {
      throw new ApiException(401, 'INVALID_CREDENTIALS', GENERIC_LOGIN_ERROR);
    }

    const token = randomBytes(32).toString('base64url');
    await this.prisma.session.create({
      data: {
        tokenHash: hashToken(token),
        userId: user.id,
        expiresAt: new Date(Date.now() + SESSION_TTL_MS),
      },
    });

    const { passwordHash: _passwordHash, ...publicUser } = user;
    return { user: publicUser, token };
  }

  async authenticate(token: string | undefined): Promise<AuthenticatedUser> {
    if (!token) {
      throw new ApiException(
        401,
        'UNAUTHENTICATED',
        'Authentication is required.',
      );
    }

    const session = await this.prisma.session.findUnique({
      where: { tokenHash: hashToken(token) },
      select: {
        id: true,
        expiresAt: true,
        user: {
          select: {
            id: true,
            email: true,
            createdAt: true,
          },
        },
      },
    });

    if (!session) {
      throw new ApiException(
        401,
        'UNAUTHENTICATED',
        'Authentication is required.',
      );
    }

    if (session.expiresAt.getTime() <= Date.now()) {
      await this.prisma.session.deleteMany({ where: { id: session.id } });
      throw new ApiException(
        401,
        'UNAUTHENTICATED',
        'Authentication is required.',
      );
    }

    return session.user;
  }

  async logout(token: string | undefined): Promise<void> {
    if (token) {
      await this.prisma.session.deleteMany({
        where: { tokenHash: hashToken(token) },
      });
    }
  }

  private async purgeExpiredSessions(): Promise<void> {
    await this.prisma.session.deleteMany({
      where: { expiresAt: { lte: new Date() } },
    });
  }
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function isUniqueConstraintError(
  error: unknown,
): error is Prisma.PrismaClientKnownRequestError {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

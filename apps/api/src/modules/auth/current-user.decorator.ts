import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { AuthenticatedUser } from './auth.service';

type AuthenticatedRequest = Request & { authUser?: AuthenticatedUser };

/** Gets the user set by RequireAuthGuard from the verified session. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthenticatedUser | undefined =>
    context.switchToHttp().getRequest<AuthenticatedRequest>().authUser,
);

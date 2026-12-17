import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { ApiException } from '../../lib/api-error';
import { AuthenticatedUser, AuthService } from './auth.service';
import { sessionCookieName } from './session-cookie';

type AuthenticatedRequest = Request & { authUser?: AuthenticatedUser };

/** Resolves the session cookie on every protected request and attaches its user. */
@Injectable()
export class RequireAuthGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = request.cookies?.[sessionCookieName];

    if (typeof token !== 'string') {
      throw new ApiException(
        401,
        'UNAUTHENTICATED',
        'Authentication is required.',
      );
    }

    request.authUser = await this.authService.authenticate(token);
    return true;
  }
}

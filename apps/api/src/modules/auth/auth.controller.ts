import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { ZodValidationPipe } from '../../lib/zod-validation.pipe';
import { AuthCredentials, loginSchema, registerSchema } from './auth.schemas';
import { AuthService, AuthenticatedUser } from './auth.service';
import { CurrentUser } from './current-user.decorator';
import { RequireAuthGuard } from './require-auth.guard';
import {
  clearSessionCookieOptions,
  sessionCookieName,
  sessionCookieOptions,
} from './session-cookie';

/** Exposes registration, login, logout, and current-session routes. */
@Controller('api/auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  async register(
    @Body(new ZodValidationPipe(registerSchema)) credentials: AuthCredentials,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthenticatedUser> {
    const result = await this.authService.register(credentials);
    response.cookie(sessionCookieName, result.token, sessionCookieOptions());
    return result.user;
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body(new ZodValidationPipe(loginSchema)) credentials: AuthCredentials,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthenticatedUser> {
    const result = await this.authService.login(credentials);
    response.cookie(sessionCookieName, result.token, sessionCookieOptions());
    return result.user;
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    const token = request.cookies?.[sessionCookieName];
    await this.authService.logout(
      typeof token === 'string' ? token : undefined,
    );
    response.clearCookie(sessionCookieName, clearSessionCookieOptions());
  }

  @Get('me')
  @UseGuards(RequireAuthGuard)
  me(@CurrentUser() user: AuthenticatedUser): AuthenticatedUser {
    return user;
  }
}

import cookieParser from 'cookie-parser';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { RequestHandler } from 'express';
import { env } from '../config/env';
import { bodyParserErrorMiddleware } from '../middleware/body-parser-error.middleware';
import { originMiddleware } from '../middleware/origin.middleware';
import { sendApiError } from './api-error';

// Only password attempts get the strict limit, not session checks or logout.
const credentialPaths = ['/api/auth/login', '/api/auth/register'];
const credentialPathPattern = /^\/auth\/(login|register)\/?$/i;

const noStoreMiddleware: RequestHandler = (_request, response, next) => {
  response.setHeader('Cache-Control', 'no-store');
  next();
};

/** Installs shared API security, parsing, origin, and rate limiting middleware. */
export function configureApiMiddleware(app: NestExpressApplication): void {
  app.set('trust proxy', env.TRUST_PROXY_HOPS);
  app.use(helmet());
  app.use(noStoreMiddleware);
  app.use(cookieParser());

  // This process-local store is single-instance; use a shared store if the API is scaled out.
  app.use(
    '/api',
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 300,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      skip: (request) => credentialPathPattern.test(request.path),
      handler: (_request, response) =>
        sendApiError(
          response,
          429,
          'RATE_LIMITED',
          'Too many requests. Please try again later.',
        ),
    }),
  );
  app.use(
    credentialPaths,
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 10,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      handler: (_request, response) =>
        sendApiError(
          response,
          429,
          'RATE_LIMITED',
          'Too many authentication attempts. Please try again later.',
        ),
    }),
  );

  app.use(originMiddleware);
  app.use(express.json({ limit: '10kb', strict: true }));
  app.use(bodyParserErrorMiddleware);
}

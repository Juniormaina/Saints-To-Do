import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { env } from './config/env';
import { configureApiMiddleware } from './lib/api-middleware';
import { ApiExceptionFilter } from './middleware/api-exception.filter';

/** Creates the configured Nest application without starting its HTTP listener. */
export async function createApp(): Promise<NestExpressApplication> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false,
    logger: env.NODE_ENV === 'test' ? false : undefined,
  });
  configureApiMiddleware(app);
  app.enableCors({ origin: env.WEB_ORIGIN, credentials: true });
  app.useGlobalFilters(new ApiExceptionFilter());
  return app;
}

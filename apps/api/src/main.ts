import { NestFactory } from '@nestjs/core';
import { env } from './config/env';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  app.enableCors({ origin: env.WEB_ORIGIN, credentials: true });
  await app.listen(env.API_PORT);
}

void bootstrap();

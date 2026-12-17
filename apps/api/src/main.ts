import { createApp } from './app';
import { env } from './config/env';

async function bootstrap(): Promise<void> {
  const app = await createApp();
  await app.listen(env.API_PORT);
}

void bootstrap();

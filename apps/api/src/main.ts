import { createApp } from './app';
import { env } from './config/env';

async function bootstrap(): Promise<void> {
  const app = await createApp();
  // Render supplies PORT and expects the server on all interfaces.
  await app.listen(env.PORT ?? env.API_PORT, '0.0.0.0');
}

void bootstrap();

import { defineConfig, env } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    url: env(
      process.env.NODE_ENV === 'test' ? 'TEST_DATABASE_URL' : 'DATABASE_URL',
    ),
  },
});

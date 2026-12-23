import { existsSync } from 'node:fs';
import { join, sep } from 'node:path';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { RequestHandler } from 'express';

// Resolves to apps/web/dist from both apps/api/src and apps/api/dist.
const defaultWebRoot = join(__dirname, '../../../web/dist');

/**
 * Serves the built Vite app from the API process, so both share one origin.
 * Does nothing when the frontend has not been built (local development).
 */
export function serveWebApp(
  app: NestExpressApplication,
  webRoot: string = defaultWebRoot,
): void {
  const indexFile = join(webRoot, 'index.html');
  if (!existsSync(indexFile)) {
    return;
  }

  app.useStaticAssets(webRoot, {
    setHeaders: (response, filePath) => {
      // Vite puts a content hash in asset names, so they can be cached for good.
      if (filePath.includes(`${sep}assets${sep}`)) {
        response.setHeader(
          'Cache-Control',
          'public, max-age=31536000, immutable',
        );
      }
    },
  });

  const spaFallback: RequestHandler = (request, response, next) => {
    const path = request.path.toLowerCase();
    const isPageRequest =
      (request.method === 'GET' || request.method === 'HEAD') &&
      !/^\/(api|health)(\/|$)/.test(path) &&
      !path.includes('.') &&
      Boolean(request.accepts('html'));

    if (!isPageRequest) {
      next();
      return;
    }
    response.sendFile(indexFile);
  };
  app.use(spaFallback);
}

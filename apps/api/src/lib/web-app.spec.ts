import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NestFactory } from '@nestjs/core';
import { Module } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { serveWebApp } from './web-app';

@Module({})
class EmptyModule {}

describe('serveWebApp', () => {
  let app: NestExpressApplication;
  let webRoot: string;

  beforeAll(async () => {
    webRoot = mkdtempSync(join(tmpdir(), 'web-dist-'));
    mkdirSync(join(webRoot, 'assets'));
    writeFileSync(join(webRoot, 'index.html'), '<div id="root"></div>');
    writeFileSync(join(webRoot, 'assets', 'app-abc123.js'), '');
    app = await NestFactory.create<NestExpressApplication>(EmptyModule, {
      logger: false,
    });
    serveWebApp(app, webRoot);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    rmSync(webRoot, { recursive: true, force: true });
  });

  it('returns the app for page routes', async () => {
    for (const path of ['/', '/lists/123']) {
      const response = await request(app.getHttpServer()).get(path).expect(200);
      expect(response.text).toContain('id="root"');
    }
  });

  it('caches hashed assets', async () => {
    const response = await request(app.getHttpServer())
      .get('/assets/app-abc123.js')
      .expect(200);
    expect(response.headers['cache-control']).toContain('immutable');
  });

  it('leaves API paths and missing files as 404', async () => {
    for (const path of ['/api/nope', '/API/nope', '/assets/missing.js']) {
      await request(app.getHttpServer()).get(path).expect(404);
    }
  });
});

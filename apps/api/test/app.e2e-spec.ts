import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { PrismaService } from '../src/lib/prisma.service';
import { SESSION_TTL_MS } from '../src/modules/auth/session-cookie';
import { createHash, randomBytes } from 'node:crypto';
import * as argon2 from 'argon2';

const webOrigin = 'http://localhost:5173';

function cookiePair(response: request.Response): string {
  const cookies = cookieHeaders(response);
  return cookies[0].split(';', 1)[0];
}

function cookieHeaders(response: request.Response): string[] {
  const cookies = response.headers['set-cookie'];
  if (!cookies) {
    throw new Error('Expected a Set-Cookie response header.');
  }
  return Array.isArray(cookies) ? cookies : [cookies];
}

function cookieToken(cookie: string): string {
  return cookie.slice(cookie.indexOf('=') + 1);
}

describe('AppController (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeEach(async () => {
    app = await createApp();
    await app.init();
    prisma = app.get(PrismaService);
    await prisma.user.deleteMany();
  });

  it('GET /health returns the service status', () => {
    return request(app.getHttpServer())
      .get('/health')
      .expect(200)
      .expect('Cache-Control', 'no-store')
      .expect({ status: 'ok' });
  });

  it('rejects a mutation from a different origin with the standard error shape', () => {
    return request(app.getHttpServer())
      .post('/api/unknown')
      .set('Origin', 'https://other.example')
      .send({ value: 'test' })
      .expect(403)
      .expect({
        error: {
          code: 'ORIGIN_REJECTED',
          message: 'The request origin is not allowed.',
          fields: {},
        },
      });
  });

  it('returns the standard error shape for malformed JSON', () => {
    return request(app.getHttpServer())
      .post('/api/unknown')
      .set('Origin', webOrigin)
      .set('Content-Type', 'application/json')
      .send('{')
      .expect(400)
      .expect({
        error: {
          code: 'INVALID_INPUT',
          message: 'Request body must contain valid JSON.',
          fields: { body: ['Malformed JSON.'] },
        },
      });
  });

  it('requires JSON when a mutating request has a body', () => {
    return request(app.getHttpServer())
      .post('/api/unknown')
      .set('Origin', webOrigin)
      .set('Content-Type', 'text/plain')
      .send('plain text')
      .expect(400)
      .expect({
        error: {
          code: 'INVALID_INPUT',
          message: 'Request bodies must use application/json.',
          fields: { body: ['Expected application/json.'] },
        },
      });
  });

  it('returns the standard error shape when a JSON body exceeds 10 KB', () => {
    return request(app.getHttpServer())
      .post('/api/unknown')
      .set('Origin', webOrigin)
      .send({ value: 'x'.repeat(11_000) })
      .expect(400)
      .expect({
        error: {
          code: 'INVALID_INPUT',
          message: 'Request body exceeds the 10 KB limit.',
          fields: { body: ['Body is too large.'] },
        },
      });
  });

  it('returns the standard error shape for an unknown route', () => {
    return request(app.getHttpServer())
      .get('/api/unknown')
      .expect(404)
      .expect({
        error: {
          code: 'NOT_FOUND',
          message: 'The requested resource was not found.',
          fields: {},
        },
      });
  });

  it('applies the stricter authentication rate limit with the standard error shape', async () => {
    let response;
    for (let attempt = 0; attempt < 11; attempt += 1) {
      response = await request(app.getHttpServer()).get('/api/auth/me');
    }

    expect(response?.status).toBe(429);
    expect(response?.body).toEqual({
      error: {
        code: 'RATE_LIMITED',
        message: 'Too many authentication attempts. Please try again later.',
        fields: {},
      },
    });
  });

  it('registers a normalized account, hashes its password, and issues an HttpOnly cookie', async () => {
    const password = 'correct horse battery staple';
    const response = await request(app.getHttpServer())
      .post('/api/auth/register')
      .set('Origin', webOrigin)
      .send({ email: '  Alice@Example.COM  ', password })
      .expect(201);

    expect(response.body).toMatchObject({ email: 'alice@example.com' });
    expect(response.body).not.toHaveProperty('passwordHash');

    const user = await prisma.user.findUnique({
      where: { email: 'alice@example.com' },
    });
    expect(user?.passwordHash).not.toBe(password);
    expect(user?.passwordHash).toContain('$argon2id$v=19$m=19456,t=2,p=1$');
    expect(await argon2.verify(user!.passwordHash, password)).toBe(true);

    const cookie = cookiePair(response);
    expect(cookie).toMatch(/^session=[A-Za-z0-9_-]{43}$/);
    expect(cookieHeaders(response)[0]).toContain('HttpOnly');
    expect(cookieHeaders(response)[0]).toContain('SameSite=Lax');
    expect(cookieHeaders(response)[0]).toContain('Path=/');
    expect(cookieHeaders(response)[0]).toContain('Max-Age=604800');
    expect(cookieHeaders(response)[0]).not.toContain('Domain=');
    expect(cookieHeaders(response)[0]).not.toMatch(/; Secure(?:;|$)/);

    const tokenHash = createHash('sha256')
      .update(cookieToken(cookie))
      .digest('hex');
    const session = await prisma.session.findUnique({ where: { tokenHash } });
    expect(session?.userId).toBe(user?.id);
    expect(session?.expiresAt.getTime()).toBeGreaterThan(
      Date.now() + SESSION_TTL_MS - 5_000,
    );
  });

  it('logs in with a fresh session token and returns the same generic error for unknown users and wrong passwords', async () => {
    const password = 'correct horse battery staple';
    const registration = await request(app.getHttpServer())
      .post('/api/auth/register')
      .set('Origin', webOrigin)
      .send({ email: 'bob@example.com', password })
      .expect(201);
    const firstCookie = cookiePair(registration);

    const login = await request(app.getHttpServer())
      .post('/api/auth/login')
      .set('Origin', webOrigin)
      .send({ email: ' BOB@EXAMPLE.COM ', password })
      .expect(200);
    const secondCookie = cookiePair(login);

    expect(cookieToken(secondCookie)).not.toBe(cookieToken(firstCookie));
    expect(await prisma.session.count()).toBe(2);
    expect(login.body).not.toHaveProperty('passwordHash');

    const wrongPassword = await request(app.getHttpServer())
      .post('/api/auth/login')
      .set('Origin', webOrigin)
      .send({ email: 'bob@example.com', password: 'wrong password value' })
      .expect(401);
    const unknownUser = await request(app.getHttpServer())
      .post('/api/auth/login')
      .set('Origin', webOrigin)
      .send({ email: 'nobody@example.com', password: 'wrong password value' })
      .expect(401);

    expect(wrongPassword.body).toEqual(unknownUser.body);
    expect(unknownUser.body.error.message).toBe(
      'Email or password is incorrect.',
    );
  });

  it('returns a clear conflict when the database rejects a duplicate normalized email', async () => {
    const password = 'correct horse battery staple';
    await request(app.getHttpServer())
      .post('/api/auth/register')
      .set('Origin', webOrigin)
      .send({ email: 'duplicate@example.com', password })
      .expect(201);

    const duplicate = await request(app.getHttpServer())
      .post('/api/auth/register')
      .set('Origin', webOrigin)
      .send({ email: ' Duplicate@Example.com ', password })
      .expect(409);

    expect(duplicate.body.error.code).toBe('EMAIL_ALREADY_REGISTERED');
    expect(duplicate.body.error.message).toBe(
      'An account with this email already exists.',
    );
  });

  it('rejects empty credentials with the standard validation response', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/auth/register')
      .set('Origin', webOrigin)
      .send({ email: '', password: '' })
      .expect(400);

    expect(response.body.error.code).toBe('INVALID_INPUT');
    expect(response.body.error.fields).toHaveProperty('email');
    expect(response.body.error.fields).toHaveProperty('password');
  });

  it('rejects and deletes expired sessions', async () => {
    const user = await prisma.user.create({
      data: {
        email: 'expired@example.com',
        passwordHash: 'unused-test-hash',
      },
    });
    const token = randomBytes(32).toString('base64url');
    const tokenHash = createHash('sha256').update(token).digest('hex');
    await prisma.session.create({
      data: {
        tokenHash,
        userId: user.id,
        expiresAt: new Date(Date.now() - 1_000),
      },
    });

    await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Cookie', `session=${token}`)
      .expect(401);

    expect(
      await prisma.session.findUnique({ where: { tokenHash } }),
    ).toBeNull();
  });

  it('deletes a logged-out session and rejects reuse of its cookie', async () => {
    const registration = await request(app.getHttpServer())
      .post('/api/auth/register')
      .set('Origin', webOrigin)
      .send({
        email: 'logout@example.com',
        password: 'correct horse battery staple',
      })
      .expect(201);
    const cookie = cookiePair(registration);

    const logout = await request(app.getHttpServer())
      .post('/api/auth/logout')
      .set('Origin', webOrigin)
      .set('Cookie', cookie)
      .expect(204);

    expect(cookieHeaders(logout)[0]).toContain('session=;');
    await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Cookie', cookie)
      .expect(401);
  });

  it('returns the current user only for a valid session', async () => {
    const registration = await request(app.getHttpServer())
      .post('/api/auth/register')
      .set('Origin', webOrigin)
      .send({
        email: 'current@example.com',
        password: 'correct horse battery staple',
      })
      .expect(201);

    const currentUser = await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Cookie', cookiePair(registration))
      .expect(200);

    expect(currentUser.body.id).toBe(registration.body.id);
    expect(currentUser.body.email).toBe('current@example.com');
    await request(app.getHttpServer()).get('/api/auth/me').expect(401);
  });

  afterEach(async () => {
    await app.close();
  });
});

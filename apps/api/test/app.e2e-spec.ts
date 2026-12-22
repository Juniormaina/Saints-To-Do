import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { PrismaService } from '../src/lib/prisma.service';
import { SESSION_TTL_MS } from '../src/modules/auth/session-cookie';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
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

async function createOwnedList(
  app: INestApplication,
  prisma: PrismaService,
  email: string,
): Promise<{ cookie: string; listId: string; userId: string }> {
  const registration = await request(app.getHttpServer())
    .post('/api/auth/register')
    .set('Origin', webOrigin)
    .send({ email, password: 'correct horse battery staple' })
    .expect(201);
  const list = await prisma.list.create({
    data: { name: 'Item tests', userId: registration.body.id },
  });

  return {
    cookie: cookiePair(registration),
    listId: list.id,
    userId: registration.body.id as string,
  };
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
      response = await request(app.getHttpServer())
        .post(attempt % 2 ? '/api/auth/register' : '/api/auth/login')
        .set('Origin', webOrigin)
        .send({});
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

  it('does not count session checks toward the authentication limit', async () => {
    for (let attempt = 0; attempt < 15; attempt += 1) {
      await request(app.getHttpServer()).get('/api/auth/me').expect(401);
    }

    await request(app.getHttpServer())
      .post('/api/auth/register')
      .set('Origin', webOrigin)
      .send({ email: 'reload@example.com', password: 'a long enough password' })
      .expect(201);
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

  it('creates, lists, and renames lists with open item counts', async () => {
    const registration = await request(app.getHttpServer())
      .post('/api/auth/register')
      .set('Origin', webOrigin)
      .send({
        email: 'lists-crud@example.com',
        password: 'correct horse battery staple',
      })
      .expect(201);
    const cookie = cookiePair(registration);

    const created = await request(app.getHttpServer())
      .post('/api/lists')
      .set('Origin', webOrigin)
      .set('Cookie', cookie)
      .send({ name: '  Home  ' })
      .expect(201);
    expect(created.body.name).toBe('Home');

    const open = await prisma.item.create({
      data: { text: 'Open task', listId: created.body.id },
    });
    await prisma.item.create({
      data: { text: 'Done task', isDone: true, listId: created.body.id },
    });

    const lists = await request(app.getHttpServer())
      .get('/api/lists')
      .set('Cookie', cookie)
      .expect(200);
    expect(lists.body).toHaveLength(1);
    expect(lists.body[0]).toMatchObject({ id: created.body.id, openCount: 1 });
    expect(lists.body[0]).not.toHaveProperty('_count');

    await prisma.item.update({
      where: { id: open.id },
      data: { isDone: true },
    });
    const renamed = await request(app.getHttpServer())
      .patch(`/api/lists/${created.body.id}`)
      .set('Origin', webOrigin)
      .set('Cookie', cookie)
      .send({ name: '  Work  ' })
      .expect(200);
    expect(renamed.body.name).toBe('Work');

    const refreshed = await request(app.getHttpServer())
      .get('/api/lists')
      .set('Cookie', cookie)
      .expect(200);
    expect(refreshed.body[0].openCount).toBe(0);
  });

  it('rejects invalid list input and enforces the 100-list limit', async () => {
    const registration = await request(app.getHttpServer())
      .post('/api/auth/register')
      .set('Origin', webOrigin)
      .send({
        email: 'lists-limit@example.com',
        password: 'correct horse battery staple',
      })
      .expect(201);
    const cookie = cookiePair(registration);

    const invalidName = await request(app.getHttpServer())
      .post('/api/lists')
      .set('Origin', webOrigin)
      .set('Cookie', cookie)
      .send({ name: '   ' })
      .expect(400);
    expect(invalidName.body.error.code).toBe('INVALID_INPUT');

    const unknownField = await request(app.getHttpServer())
      .post('/api/lists')
      .set('Origin', webOrigin)
      .set('Cookie', cookie)
      .send({ name: 'Valid', userId: registration.body.id })
      .expect(400);
    expect(unknownField.body.error.code).toBe('INVALID_INPUT');

    await prisma.list.createMany({
      data: Array.from({ length: 100 }, (_, index) => ({
        name: `List ${index}`,
        userId: registration.body.id,
      })),
    });
    const capped = await request(app.getHttpServer())
      .post('/api/lists')
      .set('Origin', webOrigin)
      .set('Cookie', cookie)
      .send({ name: 'One too many' })
      .expect(409);
    expect(capped.body.error.code).toBe('LIST_LIMIT_REACHED');
  });

  it('deletes a list and its items, then returns 404 when repeated', async () => {
    const { cookie, listId } = await createOwnedList(
      app,
      prisma,
      'lists-delete@example.com',
    );
    const item = await prisma.item.create({
      data: { text: 'Will be cascaded', listId },
    });

    await request(app.getHttpServer())
      .delete(`/api/lists/${listId}`)
      .set('Origin', webOrigin)
      .set('Cookie', cookie)
      .expect(204);
    expect(await prisma.item.findUnique({ where: { id: item.id } })).toBeNull();

    await request(app.getHttpServer())
      .delete(`/api/lists/${listId}`)
      .set('Origin', webOrigin)
      .set('Cookie', cookie)
      .expect(404);
  });

  it('isolates list and item reads and mutations between two users', async () => {
    const userA = await createOwnedList(app, prisma, 'isolation-a@example.com');
    const userB = await createOwnedList(app, prisma, 'isolation-b@example.com');
    const userBList = await prisma.list.update({
      where: { id: userB.listId },
      data: { name: 'B private list' },
    });
    const userBItem = await prisma.item.create({
      data: { text: 'B private item', listId: userB.listId },
    });

    const userALists = await request(app.getHttpServer())
      .get('/api/lists')
      .set('Cookie', userA.cookie)
      .expect(200);
    expect(userALists.body.map((list: { id: string }) => list.id)).toEqual([
      userA.listId,
    ]);

    await request(app.getHttpServer())
      .get(`/api/lists/${userB.listId}/items`)
      .set('Cookie', userA.cookie)
      .expect(404);
    await request(app.getHttpServer())
      .post(`/api/lists/${userB.listId}/items`)
      .set('Origin', webOrigin)
      .set('Cookie', userA.cookie)
      .send({ text: 'Attempted cross-user item' })
      .expect(404);
    await request(app.getHttpServer())
      .patch(`/api/lists/${userB.listId}`)
      .set('Origin', webOrigin)
      .set('Cookie', userA.cookie)
      .send({ name: 'Hijacked list' })
      .expect(404);
    await request(app.getHttpServer())
      .delete(`/api/lists/${userB.listId}`)
      .set('Origin', webOrigin)
      .set('Cookie', userA.cookie)
      .expect(404);
    await request(app.getHttpServer())
      .patch(`/api/items/${userBItem.id}`)
      .set('Origin', webOrigin)
      .set('Cookie', userA.cookie)
      .send({ text: 'Hijacked item' })
      .expect(404);
    await request(app.getHttpServer())
      .delete(`/api/items/${userBItem.id}`)
      .set('Origin', webOrigin)
      .set('Cookie', userA.cookie)
      .expect(404);

    expect(
      await prisma.list.findUnique({ where: { id: userB.listId } }),
    ).toMatchObject({ name: userBList.name, userId: userB.userId });
    expect(
      await prisma.item.findUnique({ where: { id: userBItem.id } }),
    ).toMatchObject({ text: 'B private item', listId: userB.listId });
    expect(await prisma.item.count({ where: { listId: userB.listId } })).toBe(
      1,
    );
  });

  it('requires authentication on every list and item route', async () => {
    const listId = randomUUID();
    const itemId = randomUUID();
    const signedOutRequests = [
      () => request(app.getHttpServer()).get('/api/lists'),
      () =>
        request(app.getHttpServer())
          .post('/api/lists')
          .set('Origin', webOrigin)
          .send({ name: 'Signed out' }),
      () =>
        request(app.getHttpServer())
          .patch(`/api/lists/${listId}`)
          .set('Origin', webOrigin)
          .send({ name: 'Signed out' }),
      () =>
        request(app.getHttpServer())
          .delete(`/api/lists/${listId}`)
          .set('Origin', webOrigin),
      () => request(app.getHttpServer()).get(`/api/lists/${listId}/items`),
      () =>
        request(app.getHttpServer())
          .post(`/api/lists/${listId}/items`)
          .set('Origin', webOrigin)
          .send({ text: 'Signed out' }),
      () =>
        request(app.getHttpServer())
          .patch(`/api/items/${itemId}`)
          .set('Origin', webOrigin)
          .send({ isDone: true }),
      () =>
        request(app.getHttpServer())
          .delete(`/api/items/${itemId}`)
          .set('Origin', webOrigin),
    ];

    for (const sendRequest of signedOutRequests) {
      const response = await sendRequest().expect(401);
      expect(response.body.error.code).toBe('UNAUTHENTICATED');
    }
  });

  it('creates items and returns open items before completed items', async () => {
    const { cookie, listId } = await createOwnedList(
      app,
      prisma,
      'item-order@example.com',
    );
    const openItem = await request(app.getHttpServer())
      .post(`/api/lists/${listId}/items`)
      .set('Origin', webOrigin)
      .set('Cookie', cookie)
      .send({ text: 'Open task' })
      .expect(201);
    const completedItem = await request(app.getHttpServer())
      .post(`/api/lists/${listId}/items`)
      .set('Origin', webOrigin)
      .set('Cookie', cookie)
      .send({ text: 'Completed task' })
      .expect(201);

    expect(openItem.body.isDone).toBe(false);
    await request(app.getHttpServer())
      .patch(`/api/items/${completedItem.body.id}`)
      .set('Origin', webOrigin)
      .set('Cookie', cookie)
      .send({ isDone: true })
      .expect(200);

    const response = await request(app.getHttpServer())
      .get(`/api/lists/${listId}/items`)
      .set('Cookie', cookie)
      .expect(200);
    expect(response.body.map((item: { text: string }) => item.text)).toEqual([
      'Open task',
      'Completed task',
    ]);
  });

  it('trims item text and allows partial item updates', async () => {
    const { cookie, listId } = await createOwnedList(
      app,
      prisma,
      'item-update@example.com',
    );
    const created = await request(app.getHttpServer())
      .post(`/api/lists/${listId}/items`)
      .set('Origin', webOrigin)
      .set('Cookie', cookie)
      .send({ text: 'Original task' })
      .expect(201);

    const renamed = await request(app.getHttpServer())
      .patch(`/api/items/${created.body.id}`)
      .set('Origin', webOrigin)
      .set('Cookie', cookie)
      .send({ text: '  Renamed task  ' })
      .expect(200);
    expect(renamed.body.text).toBe('Renamed task');
    expect(renamed.body.isDone).toBe(false);

    const completed = await request(app.getHttpServer())
      .patch(`/api/items/${created.body.id}`)
      .set('Origin', webOrigin)
      .set('Cookie', cookie)
      .send({ isDone: true })
      .expect(200);
    expect(completed.body.isDone).toBe(true);
  });

  it('rejects empty and unknown item fields with the standard validation shape', async () => {
    const { cookie, listId } = await createOwnedList(
      app,
      prisma,
      'item-validation@example.com',
    );

    const emptyPatch = await request(app.getHttpServer())
      .patch(`/api/items/${randomUUID()}`)
      .set('Origin', webOrigin)
      .set('Cookie', cookie)
      .send({})
      .expect(400);
    expect(emptyPatch.body.error.code).toBe('INVALID_INPUT');

    const unknownField = await request(app.getHttpServer())
      .post(`/api/lists/${listId}/items`)
      .set('Origin', webOrigin)
      .set('Cookie', cookie)
      .send({ text: 'Valid task', extra: true })
      .expect(400);
    expect(unknownField.body.error.code).toBe('INVALID_INPUT');
  });

  it('deletes an item and returns 404 when it is addressed again', async () => {
    const { cookie, listId } = await createOwnedList(
      app,
      prisma,
      'item-delete@example.com',
    );
    const created = await request(app.getHttpServer())
      .post(`/api/lists/${listId}/items`)
      .set('Origin', webOrigin)
      .set('Cookie', cookie)
      .send({ text: 'Temporary task' })
      .expect(201);

    await request(app.getHttpServer())
      .delete(`/api/items/${created.body.id}`)
      .set('Origin', webOrigin)
      .set('Cookie', cookie)
      .expect(204);
    await request(app.getHttpServer())
      .delete(`/api/items/${created.body.id}`)
      .set('Origin', webOrigin)
      .set('Cookie', cookie)
      .expect(404);
  });

  it('enforces the 500-item per-list limit', async () => {
    const { cookie, listId } = await createOwnedList(
      app,
      prisma,
      'item-limit@example.com',
    );
    await prisma.item.createMany({
      data: Array.from({ length: 500 }, (_, index) => ({
        text: `Task ${index}`,
        listId,
      })),
    });

    const response = await request(app.getHttpServer())
      .post(`/api/lists/${listId}/items`)
      .set('Origin', webOrigin)
      .set('Cookie', cookie)
      .send({ text: 'Too many tasks' })
      .expect(409);

    expect(response.body.error.code).toBe('ITEM_LIMIT_REACHED');
  });

  afterEach(async () => {
    await app.close();
  });
});

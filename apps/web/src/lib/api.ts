// Every request sends the session cookie; mutating requests carry JSON.
import type { Item, List, User } from './types';

// In production the API serves this app, so requests stay on the same origin.
const API_URL =
  import.meta.env.VITE_API_URL ??
  (import.meta.env.DEV ? 'http://localhost:3000' : '');

/** Error shape from the API: { error: { code, message, fields } }. */
export class ApiError extends Error {
  status: number;
  code: string;
  fields: Record<string, string[]>;

  constructor(
    status: number,
    code: string,
    message: string,
    fields: Record<string, string[]> = {},
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

async function request<T>(
  path: string,
  options: { method?: string; body?: unknown } = {},
): Promise<T> {
  const hasBody = options.body !== undefined;
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: options.method ?? 'GET',
      credentials: 'include',
      headers: hasBody ? { 'Content-Type': 'application/json' } : undefined,
      body: hasBody ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      'Could not reach the server. Check your connection and try again.',
    );
  }

  if (response.status === 204) return undefined as T;

  const data = (await response.json().catch(() => null)) as {
    error?: {
      code?: string;
      message?: string;
      fields?: Record<string, string[]>;
    };
  } | null;

  if (!response.ok) {
    throw new ApiError(
      response.status,
      data?.error?.code ?? 'UNKNOWN',
      data?.error?.message ?? 'Something went wrong. Please try again.',
      data?.error?.fields ?? {},
    );
  }
  return data as T;
}

export const api = {
  auth: {
    register: (email: string, password: string) =>
      request<User>('/api/auth/register', {
        method: 'POST',
        body: { email, password },
      }),
    login: (email: string, password: string) =>
      request<User>('/api/auth/login', {
        method: 'POST',
        body: { email, password },
      }),
    logout: () => request<void>('/api/auth/logout', { method: 'POST' }),
    /** Throws ApiError with status 401 when nobody is logged in. */
    me: () => request<User>('/api/auth/me'),
  },
  lists: {
    list: () => request<List[]>('/api/lists'),
    create: (name: string) =>
      request<List>('/api/lists', {
        method: 'POST',
        body: { name },
      }),
    rename: (id: string, name: string) =>
      request<List>(`/api/lists/${id}`, {
        method: 'PATCH',
        body: { name },
      }),
    remove: (id: string) =>
      request<void>(`/api/lists/${id}`, { method: 'DELETE' }),
  },
  items: {
    list: (listId: string) => request<Item[]>(`/api/lists/${listId}/items`),
    create: (listId: string, text: string) =>
      request<Item>(`/api/lists/${listId}/items`, {
        method: 'POST',
        body: { text },
      }),
    update: (id: string, changes: { text?: string; isDone?: boolean }) =>
      request<Item>(`/api/items/${id}`, { method: 'PATCH', body: changes }),
    remove: (id: string) =>
      request<void>(`/api/items/${id}`, { method: 'DELETE' }),
  },
};

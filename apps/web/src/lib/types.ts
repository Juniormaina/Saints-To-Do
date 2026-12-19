// Mirrors apps/api/prisma migration 20261217140538_init.
// Dates arrive as ISO strings over JSON. Move to packages/shared once the team agrees.

export interface User {
  id: string;
  email: string;
  createdAt: string;
}

export interface List {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  /** Number of items where isDone === false. Confirm with Sam whether the API returns this. */
  openCount: number;
}

export interface Item {
  id: string;
  text: string;
  isDone: boolean;
  listId: string;
  createdAt: string;
  updatedAt: string;
}

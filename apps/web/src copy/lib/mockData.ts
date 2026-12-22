import type { Item, List } from './types';

const now = new Date().toISOString();

export const mockItems: Item[] = [
  {
    id: 'i1',
    listId: 'l1',
    text: 'Buy milk',
    isDone: false,
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 'i2',
    listId: 'l1',
    text: 'Buy bread',
    isDone: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 'i3',
    listId: 'l1',
    text: 'Buy eggs',
    isDone: false,
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 'i4',
    listId: 'l2',
    text: 'Finish frontend components',
    isDone: false,
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 'i5',
    listId: 'l2',
    text: 'Read CONTRIBUTING.md',
    isDone: true,
    createdAt: now,
    updatedAt: now,
  },
];

const openCount = (listId: string) =>
  mockItems.filter((i) => i.listId === listId && !i.isDone).length;

export const mockLists: List[] = [
  {
    id: 'l1',
    name: 'Groceries',
    createdAt: now,
    updatedAt: now,
    openCount: openCount('l1'),
  },
  {
    id: 'l2',
    name: 'Project work',
    createdAt: now,
    updatedAt: now,
    openCount: openCount('l2'),
  },
];

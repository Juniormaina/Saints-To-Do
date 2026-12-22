export interface User {
  id: string;
  name: string;
  email: string;
}

export interface TodoList {
  id: string;
  name: string;
  createdAt: string;
}

export interface Task {
  id: string;
  listId: string;
  title: string;
  completed: boolean;
  createdAt: string;
}

export type TaskFilter = 'all' | 'open' | 'completed';

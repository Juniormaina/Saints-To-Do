import { useState } from 'react';
import { AuthScreen } from './components/AuthScreen';
import { TodoWorkspace } from './components/TodoWorkspace';
import type { Task, TodoList, User } from './types/todo';

const INITIAL_LISTS: TodoList[] = [
  {
    id: 'list-today',
    name: 'Today',
    createdAt: '2026-12-22T09:00:00.000Z',
  },
  {
    id: 'list-projects',
    name: 'Projects',
    createdAt: '2026-12-22T09:05:00.000Z',
  },
  {
    id: 'list-personal',
    name: 'Personal',
    createdAt: '2026-12-22T09:10:00.000Z',
  },
];

const INITIAL_TASKS: Task[] = [
  {
    id: 'task-1',
    listId: 'list-today',
    title: 'Review presentation notes for tomorrow',
    completed: true,
    createdAt: '2026-12-22T09:15:00.000Z',
  },
  {
    id: 'task-2',
    listId: 'list-today',
    title: 'Send updated UI handoff files to the team',
    completed: false,
    createdAt: '2026-12-22T09:20:00.000Z',
  },
  {
    id: 'task-3',
    listId: 'list-today',
    title: 'Check mobile layout and task filters',
    completed: false,
    createdAt: '2026-12-22T09:25:00.000Z',
  },
  {
    id: 'task-4',
    listId: 'list-projects',
    title: 'Connect frontend UI actions to backend API endpoints',
    completed: false,
    createdAt: '2026-12-22T09:30:00.000Z',
  },
  {
    id: 'task-5',
    listId: 'list-personal',
    title: 'Organize weekly reading notes',
    completed: false,
    createdAt: '2026-12-22T09:35:00.000Z',
  },
];

function createId(prefix: string): string {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [lists, setLists] = useState<TodoList[]>(INITIAL_LISTS);
  const [tasks, setTasks] = useState<Task[]>(INITIAL_TASKS);

  const handleCreateList = (name: string): TodoList => {
    const created: TodoList = {
      id: createId('list'),
      name,
      createdAt: new Date().toISOString(),
    };
    setLists((prev) => [...prev, created]);
    return created;
  };

  const handleRenameList = (listId: string, name: string) => {
    setLists((prev) =>
      prev.map((list) => (list.id === listId ? { ...list, name } : list)),
    );
  };

  const handleDeleteList = (listId: string) => {
    setLists((prev) => prev.filter((list) => list.id !== listId));
    setTasks((prev) => prev.filter((task) => task.listId !== listId));
  };

  const handleCreateTask = (listId: string, title: string) => {
    const created: Task = {
      id: createId('task'),
      listId,
      title,
      completed: false,
      createdAt: new Date().toISOString(),
    };
    setTasks((prev) => [created, ...prev]);
  };

  const handleUpdateTask = (taskId: string, title: string) => {
    setTasks((prev) =>
      prev.map((task) => (task.id === taskId ? { ...task, title } : task)),
    );
  };

  const handleToggleTask = (taskId: string) => {
    setTasks((prev) =>
      prev.map((task) =>
        task.id === taskId ? { ...task, completed: !task.completed } : task,
      ),
    );
  };

  const handleDeleteTask = (taskId: string) => {
    setTasks((prev) => prev.filter((task) => task.id !== taskId));
  };

  if (!user) {
    return <AuthScreen onAuthenticated={setUser} />;
  }

  return (
    <TodoWorkspace
      user={user}
      lists={lists}
      tasks={tasks}
      onCreateList={handleCreateList}
      onRenameList={handleRenameList}
      onDeleteList={handleDeleteList}
      onCreateTask={handleCreateTask}
      onUpdateTask={handleUpdateTask}
      onToggleTask={handleToggleTask}
      onDeleteTask={handleDeleteTask}
      onLogout={() => setUser(null)}
    />
  );
}

export default App;

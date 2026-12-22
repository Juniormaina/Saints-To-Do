import { useEffect, useState } from 'react';
import { AuthScreen } from './components/AuthScreen';
import { Workspace } from './components/Workspace';
import { mockItems, mockLists } from './lib/mockData';
import type { Item, List, User } from './lib/types';

interface SavedWorkspace {
  lists: List[];
  items: Item[];
}

const STORAGE_KEY = 'saints-todo-prototype-v1';

function readWorkspace(): SavedWorkspace {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as Partial<SavedWorkspace>;
      if (Array.isArray(parsed.lists) && Array.isArray(parsed.items)) {
        return { lists: parsed.lists, items: parsed.items };
      }
    }
  } catch {
    // Fall back to sample data when local storage is unavailable or invalid.
  }
  return { lists: mockLists, items: mockItems };
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [workspace, setWorkspace] = useState<SavedWorkspace>(readWorkspace);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace));
    } catch {
      // The prototype remains usable when browser storage is disabled.
    }
  }, [workspace]);

  const handleAuthenticate = (email: string) => {
    setUser({
      id: `prototype-${Date.now()}`,
      email,
      createdAt: new Date().toISOString(),
    });
  };

  if (!user) {
    return <AuthScreen onAuthenticated={handleAuthenticate} />;
  }

  return (
    <Workspace
      user={user}
      lists={workspace.lists}
      items={workspace.items}
      onListsChange={(lists) =>
        setWorkspace((current) => ({ ...current, lists }))
      }
      onItemsChange={(items) =>
        setWorkspace((current) => ({ ...current, items }))
      }
      onLogout={() => setUser(null)}
    />
  );
}

import { useEffect, useState } from 'react';
import { AuthScreen } from './components/AuthScreen';
import { Button } from './components/Button';
import { Spinner } from './components/Spinner';
import { Workspace } from './components/Workspace';
import { ApiError, api } from './lib/api';
import type { User } from './lib/types';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [sessionCheck, setSessionCheck] = useState(0);

  useEffect(() => {
    let active = true;

    api.auth
      .me()
      .then((currentUser) => {
        if (active) setUser(currentUser);
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (error instanceof ApiError && error.status === 401) {
          setUser(null);
          return;
        }
        setSessionError(
          error instanceof Error
            ? error.message
            : 'Could not check your session. Please try again.',
        );
      })
      .finally(() => {
        if (active) setSessionLoading(false);
      });

    return () => {
      active = false;
    };
  }, [sessionCheck]);

  const handleAuthenticated = (authenticatedUser: User) => {
    setSessionError(null);
    setUser(authenticatedUser);
  };

  const retrySessionCheck = () => {
    setSessionLoading(true);
    setSessionError(null);
    setSessionCheck((value) => value + 1);
  };

  const handleLogout = async () => {
    await api.auth.logout();
    setUser(null);
  };

  if (sessionLoading) {
    return (
      <main className="app-loading">
        <div className="app-loading__brand">
          <span className="brand-mark" aria-hidden="true">
            ✓
          </span>
          <span>saints to-do</span>
        </div>
        <Spinner label="Checking your account" />
      </main>
    );
  }

  if (sessionError) {
    return (
      <main className="app-loading app-loading--error">
        <div className="app-loading__brand">
          <span className="brand-mark" aria-hidden="true">
            ✓
          </span>
          <span>saints to-do</span>
        </div>
        <div className="app-loading__message" role="alert">
          <h1>We couldn’t reach your workspace.</h1>
          <p>{sessionError}</p>
          <Button onClick={retrySessionCheck}>
            Try again
          </Button>
        </div>
      </main>
    );
  }

  if (!user) return <AuthScreen onAuthenticated={handleAuthenticated} />;

  return <Workspace key={user.id} user={user} onLogout={handleLogout} />;
}

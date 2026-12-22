import { useState } from 'react';
import type { FormEvent } from 'react';
import type { User } from '../types/todo';
import { BookmarkCheckIcon } from './BookmarkCheckIcon';

interface AuthScreenProps {
  onAuthenticated: (user: User) => void;
}

type AuthMode = 'login' | 'register';

export function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setError(null);
  };

  const fillDemoAccount = () => {
    setMode('login');
    setEmail('demo@example.com');
    setPassword('DemoPass123!');
    setError(null);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    if (mode === 'register' && trimmedName.length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailPattern.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    setIsSubmitting(true);

    window.setTimeout(() => {
      const derivedName =
        mode === 'register'
          ? trimmedName
          : trimmedEmail === 'demo@example.com'
            ? 'Allison Rwamba'
            : trimmedEmail.split('@')[0];

      onAuthenticated({
        id: `user-${Date.now()}`,
        name: derivedName,
        email: trimmedEmail,
      });
      setIsSubmitting(false);
    }, 350);
  };

  return (
    <div className="min-h-screen bg-[#F8F7F4] lg:grid lg:grid-cols-2">
      {/* Left Brand Panel (Desktop) */}
      <aside className="hidden flex-col justify-between bg-[#0F1E36] p-12 text-[#F8F7F4] lg:flex">
        <div className="flex items-center gap-3">
          <BookmarkCheckIcon className="h-11 w-11 rounded-[10px] ring-1 ring-white/15" />
          <span className="font-serif-display text-2xl font-bold tracking-tight">
            Saints To-Do
          </span>
        </div>

        <div className="max-w-md space-y-5">
          <div className="h-1 w-14 bg-[#B91C1C]" />
          <h1 className="font-serif-display text-4xl font-bold leading-tight">
            Calm, structured lists for focused work.
          </h1>
          <p className="text-base leading-relaxed text-slate-300">
            Organize private task lists, track open work at a glance, and clear
            your day without clutter.
          </p>
        </div>

        <p className="text-xs tracking-wide text-slate-400">
          Team Saints · Personal Task Workspace
        </p>
      </aside>

      {/* Mobile Top Banner */}
      <header className="flex items-center gap-3 bg-[#0F1E36] px-6 py-4 text-[#F8F7F4] lg:hidden">
        <BookmarkCheckIcon className="h-9 w-9 rounded-[9px] ring-1 ring-white/15" />
        <div>
          <p className="font-serif-display text-lg font-bold leading-none">
            Saints To-Do
          </p>
          <p className="mt-1 text-xs text-slate-300">
            Structured personal task manager
          </p>
        </div>
      </header>

      {/* Right Auth Form Panel */}
      <main className="flex items-center justify-center px-4 py-10 sm:px-8 lg:px-12">
        <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="mb-6">
            <h2 className="font-serif-display text-2xl font-bold text-[#0F1E36]">
              {mode === 'login' ? 'Welcome back' : 'Create your account'}
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              {mode === 'login'
                ? 'Sign in to access your private lists and tasks.'
                : 'Start organizing your lists in a clean workspace.'}
            </p>
          </div>

          {/* Mode Toggle */}
          <div
            className="mb-6 grid grid-cols-2 rounded-md border border-slate-200 bg-[#F8F7F4] p-1"
            role="tablist"
            aria-label="Authentication mode"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => switchMode('login')}
              className={`rounded-md py-2 text-sm font-medium transition ${
                mode === 'login'
                  ? 'bg-[#0F1E36] text-white shadow-sm'
                  : 'text-slate-600 hover:text-[#0F1E36]'
              }`}
            >
              Log In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => switchMode('register')}
              className={`rounded-md py-2 text-sm font-medium transition ${
                mode === 'register'
                  ? 'bg-[#0F1E36] text-white shadow-sm'
                  : 'text-slate-600 hover:text-[#0F1E36]'
              }`}
            >
              Register
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-5 rounded-md border border-red-200 border-l-4 border-l-[#B91C1C] bg-red-50 px-4 py-3 text-sm text-[#991B1B]"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {mode === 'register' && (
              <div>
                <label
                  htmlFor="auth-name"
                  className="mb-1.5 block text-sm font-medium text-[#0F1E36]"
                >
                  Full name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Allison Rwamba"
                  className="w-full rounded-md border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0F1E36] placeholder:text-slate-400 focus:border-[#0F1E36] focus:outline-none focus:ring-1 focus:ring-[#0F1E36]"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="mb-1.5 block text-sm font-medium text-[#0F1E36]"
              >
                Email address
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-md border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0F1E36] placeholder:text-slate-400 focus:border-[#0F1E36] focus:outline-none focus:ring-1 focus:ring-[#0F1E36]"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="mb-1.5 block text-sm font-medium text-[#0F1E36]"
              >
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                autoComplete={
                  mode === 'login' ? 'current-password' : 'new-password'
                }
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full rounded-md border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0F1E36] placeholder:text-slate-400 focus:border-[#0F1E36] focus:outline-none focus:ring-1 focus:ring-[#0F1E36]"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full rounded-md bg-[#0F1E36] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1A3054] focus:outline-none focus:ring-2 focus:ring-[#0F1E36] focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting
                ? mode === 'login'
                  ? 'Signing in...'
                  : 'Creating account...'
                : mode === 'login'
                  ? 'Sign In'
                  : 'Create Account'}
            </button>
          </form>

          {mode === 'login' && (
            <div className="mt-6 border-t border-slate-200 pt-4 text-center">
              <button
                type="button"
                onClick={fillDemoAccount}
                className="text-xs font-medium text-slate-600 underline decoration-slate-300 underline-offset-4 transition hover:text-[#0F1E36]"
              >
                Try with Demo Account
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

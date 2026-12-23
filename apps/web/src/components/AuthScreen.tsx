import { useState } from 'react';
import { AuthForm } from './AuthForm';
import { Button } from './Button';
import { api } from '../lib/api';
import type { User } from '../lib/types';

interface AuthScreenProps {
  onAuthenticated: (user: User) => void;
}

type AuthMode = 'login' | 'signup';

export function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<AuthMode>('login');

  const switchMode = (nextMode: AuthMode) => (
    <Button
      variant="ghost"
      className="min-h-0 px-1 py-1 text-indigo-700 hover:bg-transparent hover:text-indigo-900"
      onClick={() => setMode(nextMode)}
    >
      {nextMode === 'signup' ? 'Create one' : 'Log in'}
    </Button>
  );

  return (
    <main className="auth-page">
      <section
        className="auth-visual"
        aria-label="Saints The Folio introduction"
      >
        <div className="auth-visual__top">
          <Brand />
          <span className="preview-pill preview-pill--light">
            Private by design
          </span>
        </div>

        <div className="auth-story">
          <p className="eyebrow eyebrow--light">A little more room to think</p>
          <h1>Make space for the work that matters.</h1>
          <p>
            Keep your plans clear, your next step close, and the noise out of
            the way.
          </p>
          {/* <div className="auth-illustration" aria-hidden="true">
            <div className="auth-illustration__paper">
              <span className="auth-illustration__paper-mark" />
              <span className="auth-illustration__line auth-illustration__line--wide" />
              <span className="auth-illustration__line" />
              <span className="auth-illustration__line auth-illustration__line--short" />
            </div>
            <span className="auth-illustration__sun" />
            <span className="auth-illustration__spark">✦</span>
          </div> */}

          <div className="story-board" aria-hidden="true">
            <div className="story-board__heading">
              <span>Today</span>
              <span className="story-dot" />
            </div>
            <div className="story-task story-task--done">
              <span className="story-check">✓</span>
              <span>Review the project brief</span>
            </div>
            <div className="story-task">
              <span className="story-check" />
              <span>Plan the next small step</span>
            </div>
            <div className="story-task story-task--muted">
              <span className="story-check" />
              <span>Take a proper lunch break</span>
            </div>
          </div>
        </div>

        <p className="auth-visual__footer">
          Thoughtful lists for everyday life.
        </p>
      </section>

      <section className="auth-panel">
        <div className="auth-panel__mobile-brand">
          <Brand />
          <span className="preview-pill">Secure account</span>
        </div>
        <div className="auth-card">
          <div className="auth-card__intro">
            <p className="eyebrow">Your personal workspace</p>
            <h2>
              {mode === 'login' ? 'Welcome back' : 'Start with a clear page'}
            </h2>
            <p>
              {mode === 'login'
                ? 'Sign in to pick up right where you left off.'
                : 'Create an account and make a little room for what matters.'}
            </p>
          </div>

          <div className="auth-tabs" role="tablist" aria-label="Account access">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              className={
                mode === 'login' ? 'auth-tabs__tab is-active' : 'auth-tabs__tab'
              }
              onClick={() => setMode('login')}
            >
              Log in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              className={
                mode === 'signup'
                  ? 'auth-tabs__tab is-active'
                  : 'auth-tabs__tab'
              }
              onClick={() => setMode('signup')}
            >
              Sign up
            </button>
          </div>

          <AuthForm
            key={mode}
            mode={mode}
            onSubmit={async (email, password) => {
              const authenticatedUser =
                mode === 'login'
                  ? await api.auth.login(email, password)
                  : await api.auth.register(email, password);
              onAuthenticated(authenticatedUser);
            }}
            footer={
              <p className="auth-switch">
                {mode === 'login' ? (
                  <>New to Saints? {switchMode('signup')}</>
                ) : (
                  <>Already have an account? {switchMode('login')}</>
                )}
              </p>
            }
          />

          <div className="prototype-note">
            <span className="prototype-note__icon" aria-hidden="true">
              ✓
            </span>
            <p>
              Your session uses an HttpOnly cookie. Lists and items are stored
              in your account.
            </p>
          </div>
        </div>
        <p className="auth-panel__legal">Made for calmer, more focused days.</p>
      </section>
    </main>
  );
}

function Brand() {
  return (
    <a className="brand-lockup" href="#home" aria-label="Saints The Folio home">
      <span className="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 32 32" fill="none">
          <path
            d="M8 16.5 13.2 22 24 10"
            stroke="currentColor"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M16 2.8 27.5 9.4v13.2L16 29.2 4.5 22.6V9.4L16 2.8Z"
            stroke="currentColor"
            strokeWidth="1.4"
            opacity=".52"
          />
        </svg>
      </span>
      <span className="brand-lockup__name">
        saints<span>The Folio</span>
      </span>
    </a>
  );
}

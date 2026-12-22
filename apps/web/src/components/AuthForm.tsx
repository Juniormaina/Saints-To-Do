import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { ApiError } from '../lib/api';
import { Button } from './Button';
import { FormError } from './FormError';
import { Input } from './Input';

interface AuthFormProps {
  mode: 'login' | 'signup';
  /** Call the API here. Throw (or let an ApiError escape) to show an error. */
  onSubmit: (email: string, password: string) => Promise<void>;
  /** Optional slot for Allison's "Already have an account? Log in" link. */
  footer?: ReactNode;
}

const MIN_PASSWORD = 12; // matches the API: 12 to 128 characters
const MAX_PASSWORD = 128;

export function AuthForm({ mode, onSubmit, footer }: AuthFormProps) {
  const isSignup = mode === 'signup';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{
    email?: string;
    password?: string;
    form?: string;
  }>({});
  const [loading, setLoading] = useState(false);

  const validate = () => {
    const next: typeof errors = {};
    const trimmed = email.trim();
    const passwordLength = Array.from(password).length;
    if (!trimmed) next.email = 'Enter your email address.';
    else if (!/^\S+@\S+\.\S+$/.test(trimmed))
      next.email = 'Enter a valid email address.';
    if (!password) next.password = 'Enter your password.';
    else if (passwordLength < MIN_PASSWORD)
      next.password = `Use at least ${MIN_PASSWORD} characters.`;
    else if (passwordLength > MAX_PASSWORD)
      next.password = `Use no more than ${MAX_PASSWORD} characters.`;
    return next;
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setLoading(true);
    try {
      await onSubmit(email.trim(), password);
    } catch (err) {
      setErrors(toErrors(err, isSignup));
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">
        {isSignup ? 'Create your account' : 'Log in'}
      </h1>

      <Input
        label="Email"
        type="email"
        autoComplete="email"
        value={email}
        error={errors.email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <div className="flex flex-col gap-1">
        <Input
          label="Password"
          type="password"
          autoComplete={isSignup ? 'new-password' : 'current-password'}
          value={password}
          error={errors.password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {isSignup && !errors.password && (
          <p className="text-sm text-slate-600">
            At least {MIN_PASSWORD} characters.
          </p>
        )}
      </div>

      <FormError message={errors.form} />

      <Button type="submit" loading={loading}>
        {isSignup ? 'Create account' : 'Log in'}
      </Button>

      {footer}
    </form>
  );
}

/** Turns an API error into messages for the right input. */
function toErrors(err: unknown, isSignup: boolean) {
  if (!(err instanceof ApiError))
    return { form: 'Something went wrong. Please try again.' };

  if (err.code === 'EMAIL_ALREADY_REGISTERED')
    return {
      email:
        'An account with this email already exists. Try logging in instead.',
    };

  if (err.code === 'INVALID_CREDENTIALS')
    return { form: 'Email or password is incorrect.' };

  if (err.code === 'INVALID_INPUT') {
    // On login, a validation error means the details cannot match an account.
    if (!isSignup) return { form: 'Email or password is incorrect.' };
    return {
      email: err.fields.email?.[0],
      password: err.fields.password?.[0],
      form: err.fields.email || err.fields.password ? undefined : err.message,
    };
  }

  return { form: err.message };
}

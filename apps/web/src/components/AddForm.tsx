import { useState } from 'react';
import type { FormEvent } from 'react';
import { Button } from './Button';
import { FormError } from './FormError';

interface AddFormProps {
  label: string; // e.g. "New list name" or "New item"
  buttonLabel: string; // e.g. "Add list" or "Add item"
  maxLength?: number;
  onAdd: (text: string) => void | Promise<void>;
}

/** One form for both AddListForm and AddItemForm. */
export function AddForm({
  label,
  buttonLabel,
  maxLength = 200,
  onAdd,
}: AddFormProps) {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const value = text.trim();
    if (!value) {
      setError('Enter some text first.');
      return;
    }
    setError(null);
    try {
      await onAdd(value);
      setText('');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not add this right now.',
      );
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-1" noValidate>
      <div className="flex gap-2">
        <input
          aria-label={label}
          placeholder={label}
          value={text}
          maxLength={maxLength}
          onChange={(e) => setText(e.target.value)}
          className="min-h-11 min-w-0 flex-1 rounded-md border border-slate-300 px-3 text-base focus-visible:outline-2 focus-visible:outline-indigo-600"
        />
        <Button type="submit">{buttonLabel}</Button>
      </div>
      <FormError message={error} />
    </form>
  );
}

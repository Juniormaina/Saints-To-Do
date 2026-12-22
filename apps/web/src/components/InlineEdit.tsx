import { useEffect, useRef, useState } from 'react';
import { FormError } from './FormError';

interface InlineEditProps {
  value: string;
  label: string;
  maxLength?: number;
  onSave: (next: string) => void | Promise<void>;
  onCancel: () => void;
}

/** Enter saves, Escape cancels. Empty or unchanged text just cancels. */
export function InlineEdit({
  value,
  label,
  maxLength = 200,
  onSave,
  onCancel,
}: InlineEditProps) {
  const [draft, setDraft] = useState(value);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  const committing = useRef(false);

  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, []);

  const commit = async () => {
    if (committing.current || saving) return;
    const next = draft.trim();
    if (!next || next === value) {
      onCancel();
      return;
    }

    committing.current = true;
    setSaving(true);
    setError(null);
    try {
      await onSave(next);
      onCancel();
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : 'Could not save this change.',
      );
      committing.current = false;
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="inline-edit">
      <input
        ref={ref}
        aria-label={label}
        aria-invalid={error ? true : undefined}
        value={draft}
        maxLength={maxLength}
        disabled={saving}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => void commit()}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            void commit();
          }
          if (e.key === 'Escape') onCancel();
        }}
        className="min-h-11 w-full rounded-md border border-slate-400 px-3 text-base focus-visible:outline-2 focus-visible:outline-indigo-600"
      />
      <FormError message={error} />
    </div>
  );
}

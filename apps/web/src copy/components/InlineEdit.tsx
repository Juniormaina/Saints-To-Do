import { useEffect, useRef, useState } from 'react';

interface InlineEditProps {
  value: string;
  label: string;
  maxLength?: number;
  onSave: (next: string) => void;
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
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, []);

  const commit = () => {
    const next = draft.trim();
    if (!next || next === value) onCancel();
    else onSave(next);
  };

  return (
    <input
      ref={ref}
      aria-label={label}
      value={draft}
      maxLength={maxLength}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') commit();
        if (e.key === 'Escape') onCancel();
      }}
      className="min-h-11 w-full rounded-md border border-slate-400 px-3 text-base focus-visible:outline-2 focus-visible:outline-indigo-600"
    />
  );
}

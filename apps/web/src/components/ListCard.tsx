import { useState } from 'react';
import type { List } from '../lib/types';
import { Button } from './Button';
import { ConfirmDialog } from './ConfirmDialog';
import { InlineEdit } from './InlineEdit';

interface ListCardProps {
  list: List;
  onOpen: (id: string) => void;
  onRename: (id: string, name: string) => void;
  onDelete: (id: string) => void;
}

export function ListCard({ list, onOpen, onRename, onDelete }: ListCardProps) {
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);

  return (
    <article className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 flex-1">
        {editing ? (
          <InlineEdit
            value={list.name}
            label={`Rename list ${list.name}`}
            maxLength={100}
            onSave={(name) => {
              onRename(list.id, name);
              setEditing(false);
            }}
            onCancel={() => setEditing(false)}
          />
        ) : (
          <button
            type="button"
            onClick={() => onOpen(list.id)}
            className="block min-h-11 w-full truncate text-left text-lg font-semibold hover:underline focus-visible:outline-2 focus-visible:outline-indigo-600"
          >
            {list.name}
          </button>
        )}
        <p className="text-sm text-slate-600">
          {list.openCount} open {list.openCount === 1 ? 'item' : 'items'}
        </p>
      </div>

      <div className="flex gap-2">
        <Button variant="secondary" onClick={() => setEditing(true)}>
          Rename
        </Button>
        <Button variant="ghost" onClick={() => setConfirming(true)}>
          Delete
        </Button>
      </div>

      <ConfirmDialog
        open={confirming}
        title="Delete this list?"
        message={`"${list.name}" and all its items will be permanently deleted.`}
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          onDelete(list.id);
        }}
      />
    </article>
  );
}

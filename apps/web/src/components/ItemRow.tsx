import { useState } from 'react';
import type { Item } from '../lib/types';
import { Button } from './Button';
import { InlineEdit } from './InlineEdit';

interface ItemRowProps {
  item: Item;
  onToggle: (id: string, isDone: boolean) => void | Promise<void>;
  onEdit: (id: string, text: string) => void | Promise<void>;
  onDelete: (id: string) => void;
}

export function ItemRow({ item, onToggle, onEdit, onDelete }: ItemRowProps) {
  const [editing, setEditing] = useState(false);

  return (
    <li className="flex items-center gap-3 border-b border-slate-200 py-1">
      <input
        type="checkbox"
        checked={item.isDone}
        onChange={(e) => void onToggle(item.id, e.target.checked)}
        aria-label={`Mark "${item.text}" as ${item.isDone ? 'not done' : 'done'}`}
        className="size-6 shrink-0 accent-indigo-600"
      />

      <div className="min-w-0 flex-1">
        {editing ? (
          <InlineEdit
            value={item.text}
            label={`Edit item ${item.text}`}
            maxLength={500}
            onSave={async (text) => {
              await onEdit(item.id, text);
              setEditing(false);
            }}
            onCancel={() => setEditing(false)}
          />
        ) : (
          <span
            className={`block break-words py-2 ${
              item.isDone ? 'text-slate-400 line-through' : 'text-slate-900'
            }`}
          >
            {item.text}
          </span>
        )}
      </div>

      {!editing && (
        <div className="flex shrink-0 gap-1">
          <Button
            variant="ghost"
            onClick={() => setEditing(true)}
            aria-label={`Edit "${item.text}"`}
          >
            Edit
          </Button>
          <Button
            variant="ghost"
            onClick={() => onDelete(item.id)}
            aria-label={`Delete "${item.text}"`}
          >
            Delete
          </Button>
        </div>
      )}
    </li>
  );
}

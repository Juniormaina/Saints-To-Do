import { useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { Item, List, User } from '../lib/types';
import { AddForm } from './AddForm';
import { Button } from './Button';
import { ConfirmDialog } from './ConfirmDialog';
import { EmptyState } from './EmptyState';
import { InlineEdit } from './InlineEdit';
import { ItemRow } from './ItemRow';

interface WorkspaceProps {
  user: User;
  lists: List[];
  items: Item[];
  onListsChange: (lists: List[]) => void;
  onItemsChange: (items: Item[]) => void;
  onLogout: () => void;
}

type Filter = 'all' | 'open' | 'done';
type PendingDelete = {
  kind: 'list' | 'item';
  id: string;
  label: string;
} | null;

export function Workspace({
  user,
  lists,
  items,
  onListsChange,
  onItemsChange,
  onLogout,
}: WorkspaceProps) {
  const [activeListId, setActiveListId] = useState(lists[0]?.id ?? null);
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const [addingList, setAddingList] = useState(false);
  const [editingListId, setEditingListId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete>(null);

  const activeList = lists.find((list) => list.id === activeListId) ?? lists[0];
  const activeItems = activeList
    ? items.filter((item) => item.listId === activeList.id)
    : [];
  const openCount = activeItems.filter((item) => !item.isDone).length;
  const doneCount = activeItems.length - openCount;
  const totalOpen = items.filter((item) => !item.isDone).length;
  const totalDone = items.length - totalOpen;

  const normalizedSearch = search.trim().toLowerCase();
  const filteredItems = activeItems
    .filter((item) => {
      const matchesFilter =
        filter === 'all' ||
        (filter === 'open' && !item.isDone) ||
        (filter === 'done' && item.isDone);
      return (
        matchesFilter && item.text.toLowerCase().includes(normalizedSearch)
      );
    })
    .sort(
      (first, second) =>
        Number(first.isDone) - Number(second.isDone) ||
        first.createdAt.localeCompare(second.createdAt) ||
        first.id.localeCompare(second.id),
    );

  const handleCreateList = async (name: string) => {
    if (lists.length >= 100) throw new Error('You can create up to 100 lists.');
    const now = new Date().toISOString();
    const list: List = {
      id: createId(),
      name,
      createdAt: now,
      updatedAt: now,
      openCount: 0,
    };
    onListsChange([...lists, list]);
    setActiveListId(list.id);
    setAddingList(false);
  };

  const handleRenameList = (listId: string, name: string) => {
    onListsChange(
      lists.map((list) =>
        list.id === listId
          ? { ...list, name, updatedAt: new Date().toISOString() }
          : list,
      ),
    );
    setEditingListId(null);
  };

  const handleCreateItem = async (text: string) => {
    if (!activeList) return;
    if (activeItems.length >= 500) {
      throw new Error('This list has reached its 500 item limit.');
    }
    onItemsChange([
      {
        id: createId(),
        text,
        isDone: false,
        listId: activeList.id,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      ...items,
    ]);
  };

  const handleToggleItem = (itemId: string, isDone: boolean) => {
    onItemsChange(
      items.map((item) =>
        item.id === itemId
          ? { ...item, isDone, updatedAt: new Date().toISOString() }
          : item,
      ),
    );
  };

  const handleEditItem = (itemId: string, text: string) => {
    onItemsChange(
      items.map((item) =>
        item.id === itemId
          ? { ...item, text, updatedAt: new Date().toISOString() }
          : item,
      ),
    );
  };

  const handleConfirmDelete = () => {
    if (!pendingDelete) return;
    if (pendingDelete.kind === 'list') {
      const remaining = lists.filter((list) => list.id !== pendingDelete.id);
      onListsChange(remaining);
      onItemsChange(items.filter((item) => item.listId !== pendingDelete.id));
      if (activeList?.id === pendingDelete.id) {
        setActiveListId(remaining[0]?.id ?? null);
      }
    } else {
      onItemsChange(items.filter((item) => item.id !== pendingDelete.id));
    }
    setPendingDelete(null);
  };

  const firstName = user.email.split('@')[0].split(/[._-]/)[0] || 'there';

  const greeting = 'Welcome back';

  return (
    <div className="workspace-shell">
      <aside className="workspace-sidebar">
        <div className="sidebar-brand">
          <BrandMark />
          <div>
            <p className="sidebar-brand__name">saints to-do</p>
            <p className="sidebar-brand__caption">Your quiet workspace</p>
          </div>
          <span className="sidebar-preview">preview</span>
        </div>

        <div className="sidebar-section-heading">
          <span>Your lists</span>
          <button
            className="icon-button icon-button--light"
            type="button"
            aria-label={addingList ? 'Cancel creating a list' : 'Create a list'}
            title={addingList ? 'Cancel' : 'New list'}
            onClick={() => setAddingList((current) => !current)}
          >
            {addingList ? <span className="close-glyph">×</span> : <PlusIcon />}
          </button>
        </div>

        {addingList && (
          <div className="sidebar-add-list">
            <AddForm
              label="New list name"
              buttonLabel="Add list"
              maxLength={100}
              onAdd={handleCreateList}
            />
          </div>
        )}

        <nav className="list-navigation" aria-label="Your lists">
          {lists.length === 0 ? (
            <p className="sidebar-empty">Create your first list to begin.</p>
          ) : (
            lists.map((list) => {
              const listOpenCount = items.filter(
                (item) => item.listId === list.id && !item.isDone,
              ).length;
              const selected = activeList?.id === list.id;
              return (
                <div
                  className={
                    selected ? 'list-nav-item is-selected' : 'list-nav-item'
                  }
                  key={list.id}
                >
                  {editingListId === list.id ? (
                    <InlineEdit
                      value={list.name}
                      label={`Rename ${list.name}`}
                      maxLength={100}
                      onSave={(name) => handleRenameList(list.id, name)}
                      onCancel={() => setEditingListId(null)}
                    />
                  ) : (
                    <>
                      <button
                        type="button"
                        className="list-nav-item__select"
                        onClick={() => setActiveListId(list.id)}
                        aria-current={selected ? 'page' : undefined}
                      >
                        <span
                          className="list-nav-item__marker"
                          aria-hidden="true"
                        />
                        <span className="list-nav-item__name">{list.name}</span>
                        <span className="list-nav-item__count">
                          {listOpenCount}
                        </span>
                      </button>
                      <div className="list-nav-item__actions">
                        <button
                          type="button"
                          aria-label={`Rename ${list.name}`}
                          title={`Rename ${list.name}`}
                          onClick={() => setEditingListId(list.id)}
                        >
                          <PencilIcon />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${list.name}`}
                          title={`Delete ${list.name}`}
                          onClick={() =>
                            setPendingDelete({
                              kind: 'list',
                              id: list.id,
                              label: list.name,
                            })
                          }
                        >
                          <TrashIcon />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })
          )}
        </nav>

        <div className="sidebar-spacer" />
        <div className="sidebar-tip">
          <span className="sidebar-tip__sparkle" aria-hidden="true">
            ✦
          </span>
          <p>Small steps still move you forward.</p>
        </div>
        <div className="sidebar-profile">
          <span className="avatar avatar--sidebar">
            {getInitials(user.email)}
          </span>
          <div className="sidebar-profile__text">
            <span className="sidebar-profile__name">{user.email}</span>
            <span className="sidebar-profile__label">
              Local preview account
            </span>
          </div>
          <button
            className="icon-button icon-button--light"
            type="button"
            aria-label="Log out of preview"
            title="Log out"
            onClick={onLogout}
          >
            <LogoutIcon />
          </button>
        </div>
      </aside>

      <main className="workspace-main">
        <header className="workspace-topbar">
          <div className="mobile-brand">
            <BrandMark />
            <span>saints to-do</span>
          </div>
          <div className="topbar-date">
            <span className="topbar-date__dot" />
            Your workspace
          </div>
          <div className="topbar-user">
            <span className="topbar-user__mode">Local preview</span>
            <span className="avatar">{getInitials(user.email)}</span>
          </div>
        </header>

        <div className="workspace-content">
          <section className="welcome-row">
            <div>
              <p className="eyebrow">A fresh page, a clear mind</p>
              <h1>
                {greeting}, {firstName} <span aria-hidden="true">✦</span>
              </h1>
              <p className="welcome-subtitle">
                Take a breath. Then choose one thing to move forward.
              </p>
            </div>
            <div className="welcome-mark" aria-hidden="true">
              <span className="welcome-mark__sun" />
              <span className="welcome-mark__line" />
              <span className="welcome-mark__line welcome-mark__line--short" />
              <span className="welcome-mark__leaf">✦</span>
            </div>
          </section>

          <section className="summary-grid" aria-label="Task summary">
            <SummaryCard
              label="Open items"
              value={totalOpen}
              detail="Ready for your attention"
              tone="blue"
              icon={<OpenIcon />}
            />
            <SummaryCard
              label="Completed"
              value={totalDone}
              detail="Good work adds up"
              tone="green"
              icon={<DoneIcon />}
            />
            <SummaryCard
              label="Your lists"
              value={lists.length}
              detail="A place for each focus"
              tone="amber"
              icon={<ListIcon />}
            />
          </section>

          <section className="task-panel" aria-labelledby="active-list-heading">
            <div className="task-panel__heading">
              <div>
                <p className="eyebrow">Your focus</p>
                <h2 id="active-list-heading">
                  {activeList?.name ?? 'Choose a list'}
                </h2>
                <p className="task-panel__subtitle">
                  {activeList
                    ? `${openCount} open · ${doneCount} completed`
                    : 'Create a list to start collecting your tasks.'}
                </p>
              </div>
              {activeList && (
                <div
                  className="progress-ring-wrap"
                  aria-label={`${doneCount} of ${activeItems.length} tasks completed`}
                >
                  <div
                    className="progress-ring"
                    style={
                      {
                        '--progress': `${activeItems.length ? (doneCount / activeItems.length) * 100 : 0}%`,
                      } as CSSProperties
                    }
                  >
                    <span>
                      {activeItems.length
                        ? Math.round((doneCount / activeItems.length) * 100)
                        : 0}
                      %
                    </span>
                  </div>
                  <span className="progress-ring-label">complete</span>
                </div>
              )}
            </div>

            {activeList ? (
              <>
                <div className="task-tools">
                  <label className="search-field">
                    <SearchIcon />
                    <input
                      type="search"
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder="Search this list"
                      aria-label="Search this list"
                    />
                    {search && (
                      <button
                        type="button"
                        onClick={() => setSearch('')}
                        aria-label="Clear search"
                      >
                        ×
                      </button>
                    )}
                  </label>
                  <div
                    className="filter-tabs"
                    role="group"
                    aria-label="Filter items"
                  >
                    {(['all', 'open', 'done'] as const).map((value) => (
                      <button
                        key={value}
                        type="button"
                        className={
                          filter === value
                            ? 'filter-tab is-active'
                            : 'filter-tab'
                        }
                        aria-pressed={filter === value}
                        onClick={() => setFilter(value)}
                      >
                        {value === 'all'
                          ? 'All'
                          : value === 'open'
                            ? 'Open'
                            : 'Done'}
                        <span>
                          {value === 'all'
                            ? activeItems.length
                            : value === 'open'
                              ? openCount
                              : doneCount}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="add-item-card">
                  <div className="add-item-card__icon">
                    <PlusIcon />
                  </div>
                  <div className="add-item-card__form">
                    <AddForm
                      label="What would you like to get done?"
                      buttonLabel="Add item"
                      maxLength={500}
                      onAdd={handleCreateItem}
                    />
                  </div>
                </div>

                {filteredItems.length > 0 ? (
                  <ul className="item-list">
                    {filteredItems.map((item) => (
                      <ItemRow
                        key={item.id}
                        item={item}
                        onToggle={handleToggleItem}
                        onEdit={handleEditItem}
                        onDelete={(id) => {
                          const target = items.find((entry) => entry.id === id);
                          if (target) {
                            setPendingDelete({
                              kind: 'item',
                              id,
                              label: target.text,
                            });
                          }
                        }}
                      />
                    ))}
                  </ul>
                ) : (
                  <EmptyState
                    title={
                      search
                        ? 'No matching items'
                        : filter === 'done'
                          ? 'Nothing completed yet'
                          : 'You’re all clear'
                    }
                    hint={
                      search
                        ? 'Try another search or clear the filter.'
                        : filter === 'done'
                          ? 'Completed items will show up here.'
                          : 'Add a task above when something comes to mind.'
                    }
                    action={
                      search ? (
                        <Button variant="ghost" onClick={() => setSearch('')}>
                          Clear search
                        </Button>
                      ) : undefined
                    }
                  />
                )}
                <p className="task-panel__footnote">
                  <span aria-hidden="true">✓</span> Your changes are saved in
                  this browser.
                </p>
              </>
            ) : (
              <EmptyState
                title="Your first list starts here"
                hint="Add a list from the sidebar and give your ideas a home."
                action={
                  <Button onClick={() => setAddingList(true)}>
                    <PlusIcon /> Create a list
                  </Button>
                }
              />
            )}
          </section>

          <footer className="workspace-footer">
            <span>Saints To-Do</span>
            <span>Keep it simple. Keep it moving.</span>
          </footer>
        </div>
      </main>

      <ConfirmDialog
        open={pendingDelete !== null}
        title={
          pendingDelete?.kind === 'list'
            ? 'Delete this list?'
            : 'Delete this item?'
        }
        message={
          pendingDelete?.kind === 'list'
            ? `“${pendingDelete.label}” and its items will be removed from this browser.`
            : `“${pendingDelete?.label ?? ''}” will be removed from this browser.`
        }
        confirmLabel="Delete"
        onCancel={() => setPendingDelete(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}

function SummaryCard({
  label,
  value,
  detail,
  tone,
  icon,
}: {
  label: string;
  value: number;
  detail: string;
  tone: 'blue' | 'green' | 'amber';
  icon: ReactNode;
}) {
  return (
    <article className={`summary-card summary-card--${tone}`}>
      <div className="summary-card__top">
        <span>{label}</span>
        <span className="summary-card__icon">{icon}</span>
      </div>
      <strong>{value.toString().padStart(2, '0')}</strong>
      <p>{detail}</p>
    </article>
  );
}

function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <svg viewBox="0 0 32 32" fill="none">
        <path
          d="m8 16.5 5.2 5.2L24 10"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M16 2.8 27.5 9.4v13.2L16 29.2 4.5 22.6V9.4L16 2.8Z"
          stroke="currentColor"
          strokeWidth="1.2"
          opacity=".5"
        />
      </svg>
    </span>
  );
}

function PlusIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M10 4v12M4 10h12" />
    </svg>
  );
}

function PencilIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="m4 13.8-.8 3 3-.8L16 8.2 11.8 4 4 11.8v2Z" />
      <path d="m10.8 5 4.2 4.2" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M4.5 6h11M8 6V4h4v2m2.5 0-.6 10h-7L6.5 6m2.2 3v4m2.6-4v4" />
    </svg>
  );
}

function LogoutIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M8 4H4.5v12H8m3-3 3-3-3-3m3 3H7" />
    </svg>
  );
}

function OpenIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="8" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

function DoneIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="m5 12.5 4.4 4.2L19 7" />
    </svg>
  );
}

function ListIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M9 6h10M9 12h10M9 18h10M5 6h.01M5 12h.01M5 18h.01" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="8.8" cy="8.8" r="5.6" />
      <path d="m13 13 4 4" />
    </svg>
  );
}

function createId(): string {
  return typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `local-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function getInitials(email: string): string {
  return email.slice(0, 1).toUpperCase();
}

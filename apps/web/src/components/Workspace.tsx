import { useEffect, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { Item, List, User } from '../lib/types';
import { api } from '../lib/api';
import { AddForm } from './AddForm';
import { Button } from './Button';
import { ConfirmDialog } from './ConfirmDialog';
import { EmptyState } from './EmptyState';
import { InlineEdit } from './InlineEdit';
import { ItemRow } from './ItemRow';
import { Spinner } from './Spinner';

interface WorkspaceProps {
  user: User;
  onLogout: () => Promise<void>;
}

type Filter = 'all' | 'open' | 'done';
type PendingDelete = {
  kind: 'list' | 'item';
  id: string;
  label: string;
} | null;

export function Workspace({ user, onLogout }: WorkspaceProps) {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return window.localStorage.getItem('saints-todo-theme') === 'dark'
        ? 'dark'
        : 'light';
    } catch {
      return 'light';
    }
  });
  const [lists, setLists] = useState<List[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [activeListId, setActiveListId] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const [addingList, setAddingList] = useState(false);
  const [editingListId, setEditingListId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete>(null);
  const [listsReload, setListsReload] = useState(0);
  const [listsLoading, setListsLoading] = useState(true);
  const [listsError, setListsError] = useState<string | null>(null);
  const [itemsLoading, setItemsLoading] = useState(false);
  const [itemsError, setItemsError] = useState<string | null>(null);
  const [itemsReload, setItemsReload] = useState(0);
  const [actionError, setActionError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    let active = true;
    api.lists
      .list()
      .then((remoteLists) => {
        if (!active) return;
        setLists(remoteLists);
        setActiveListId(remoteLists[0]?.id ?? null);
        setItems([]);
        setItemsLoading(remoteLists.length > 0);
        setItemsError(null);
        if (remoteLists.length > 0) {
          setItemsReload((version) => version + 1);
        } else {
          setItemsLoading(false);
        }
      })
      .catch((error: unknown) => {
        if (active) setListsError(getErrorMessage(error));
      })
      .finally(() => {
        if (active) setListsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [listsReload]);

  const activeList = lists.find((list) => list.id === activeListId) ?? lists[0];
  const activeItems = items;
  const openCount = activeList?.openCount ?? 0;
  const doneCount = activeItems.filter((item) => item.isDone).length;
  const totalOpen = lists.reduce(
    (total, list) => total + (list.openCount ?? 0),
    0,
  );
  const totalDone = doneCount;

  useEffect(() => {
    if (!activeListId) return;

    let active = true;
    api.items
      .list(activeListId)
      .then((remoteItems) => {
        if (active) setItems(remoteItems);
      })
      .catch((error: unknown) => {
        if (active) setItemsError(getErrorMessage(error));
      })
      .finally(() => {
        if (active) setItemsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activeListId, itemsReload]);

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
    setActionError(null);
    const list = await api.lists.create(name);
    setItems([]);
    setItemsLoading(true);
    setItemsError(null);
    setLists((current) => [...current, list]);
    setActiveListId(list.id);
    setAddingList(false);
  };

  const handleRenameList = async (listId: string, name: string) => {
    setActionError(null);
    const updated = await api.lists.rename(listId, name);
    setLists((current) =>
      current.map((list) =>
        list.id === listId ? { ...updated, openCount: list.openCount } : list,
      ),
    );
    setEditingListId(null);
  };

  const handleCreateItem = async (text: string) => {
    if (!activeList) return;
    setActionError(null);
    const created = await api.items.create(activeList.id, text);
    setItems((current) => [...current, created]);
    adjustOpenCount(activeList.id, 1);
  };

  const adjustOpenCount = (listId: string, amount: number) => {
    setLists((current) =>
      current.map((list) =>
        list.id === listId
          ? { ...list, openCount: Math.max(0, (list.openCount ?? 0) + amount) }
          : list,
      ),
    );
  };

  const handleToggleItem = async (itemId: string, isDone: boolean) => {
    setActionError(null);
    const existing = items.find((item) => item.id === itemId);
    if (!existing || existing.isDone === isDone) return;
    try {
      const updated = await api.items.update(itemId, { isDone });
      setItems((current) =>
        current.map((item) => (item.id === itemId ? updated : item)),
      );
      adjustOpenCount(existing.listId, isDone ? -1 : 1);
    } catch (error) {
      setActionError(getErrorMessage(error));
    }
  };

  const handleEditItem = async (itemId: string, text: string) => {
    setActionError(null);
    const updated = await api.items.update(itemId, { text });
    setItems((current) =>
      current.map((item) => (item.id === itemId ? updated : item)),
    );
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    setActionError(null);
    try {
      if (pendingDelete.kind === 'list') {
        await api.lists.remove(pendingDelete.id);
        const remaining = lists.filter((list) => list.id !== pendingDelete.id);
        setLists(remaining);
        if (activeList?.id === pendingDelete.id) {
          setItems([]);
          setItemsLoading(remaining.length > 0);
          setItemsError(null);
          setActiveListId(remaining[0]?.id ?? null);
        }
      } else {
        const existing = items.find((item) => item.id === pendingDelete.id);
        await api.items.remove(pendingDelete.id);
        setItems((current) =>
          current.filter((item) => item.id !== pendingDelete.id),
        );
        if (existing && !existing.isDone) adjustOpenCount(existing.listId, -1);
      }
      setPendingDelete(null);
    } catch (error) {
      setActionError(getErrorMessage(error));
    } finally {
      setDeleting(false);
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    setActionError(null);
    try {
      await onLogout();
    } catch (error) {
      setActionError(getErrorMessage(error));
    } finally {
      setLoggingOut(false);
    }
  };

  const retryLists = () => {
    setListsLoading(true);
    setListsError(null);
    setListsReload((version) => version + 1);
  };

  const retryItems = () => {
    setItemsLoading(true);
    setItemsError(null);
    setItemsReload((version) => version + 1);
  };

  const toggleTheme = () => {
    setTheme((current) => {
      const next = current === 'dark' ? 'light' : 'dark';
      try {
        window.localStorage.setItem('saints-todo-theme', next);
      } catch {
        // The toggle still works for this session when storage is unavailable.
      }
      return next;
    });
  };

  const firstName = user.email.split('@')[0].split(/[._-]/)[0] || 'there';

  const greeting = 'Welcome back';

  return (
    <div className="workspace-shell" data-theme={theme}>
      <aside className="workspace-sidebar">
        <div className="sidebar-brand">
          <BrandMark />
          <div>
            <p className="sidebar-brand__name">saints the folio</p>
            <p className="sidebar-brand__caption">Your quiet workspace</p>
          </div>
          <span className="sidebar-preview">connected</span>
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
          {listsLoading ? (
            <Spinner label="Loading lists" />
          ) : listsError ? (
            <div className="sidebar-load-error" role="alert">
              <span>{listsError}</span>
              <button type="button" onClick={retryLists}>
                Retry
              </button>
            </div>
          ) : lists.length === 0 ? (
            <p className="sidebar-empty">Create your first list to begin.</p>
          ) : (
            lists.map((list) => {
              const listOpenCount = list.openCount ?? 0;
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
                        onClick={() => {
                          if (activeListId === list.id) return;
                          setItems([]);
                          setItemsLoading(true);
                          setItemsError(null);
                          setActiveListId(list.id);
                        }}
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
          <button
            className="account-trigger account-trigger--sidebar"
            type="button"
            popoverTarget="account-menu-sidebar"
          >
            <span className="avatar avatar--sidebar">
              {getInitials(user.email)}
            </span>
            <span className="sidebar-profile__text">
              <span className="sidebar-profile__name">{user.email}</span>
              <span className="sidebar-profile__label">Signed in</span>
            </span>
          </button>
          <button
            className="icon-button icon-button--light"
            type="button"
            aria-label="Log out"
            title="Log out"
            disabled={loggingOut}
            onClick={() => void handleLogout()}
          >
            <LogoutIcon />
          </button>
        </div>
      </aside>

      {(['top', 'sidebar'] as const).map((place) => (
        <div
          key={place}
          id={`account-menu-${place}`}
          className={`account-menu account-menu--${place}`}
          popover="auto"
        >
          <p className="account-menu__label">Signed in as</p>
          <p className="account-menu__email">{user.email}</p>
          <button
            type="button"
            disabled={loggingOut}
            onClick={() => void handleLogout()}
          >
            <LogoutIcon />
            Log out
          </button>
        </div>
      ))}

      <main className="workspace-main">
        <header className="workspace-topbar">
          <div className="topbar-date">
            <span className="topbar-date__dot" />
            Your workspace
          </div>
          <button
            className="theme-toggle"
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            aria-pressed={theme === 'dark'}
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          >
            {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
            <span>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
          </button>
          <div className="topbar-user">
            <button
              className="account-trigger"
              type="button"
              popoverTarget="account-menu-top"
            >
              <span className="topbar-user__mode">Your account</span>
              <span className="avatar">{getInitials(user.email)}</span>
            </button>
            {/* The sidebar log out button is hidden on small screens. */}
            <button
              className="topbar-logout"
              type="button"
              disabled={loggingOut}
              onClick={() => void handleLogout()}
            >
              <LogoutIcon />
              Log out
            </button>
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
              detail="In the selected list"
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

            {listsLoading ? (
              <Spinner label="Loading your lists" />
            ) : listsError ? (
              <div className="load-error" role="alert">
                <p>{listsError}</p>
                <Button variant="secondary" onClick={retryLists}>
                  Try again
                </Button>
              </div>
            ) : activeList ? (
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

                {actionError && (
                  <p className="workspace-action-error" role="alert">
                    {actionError}
                  </p>
                )}

                {itemsLoading ? (
                  <Spinner label="Loading items" />
                ) : itemsError ? (
                  <div className="load-error" role="alert">
                    <p>{itemsError}</p>
                    <Button variant="secondary" onClick={retryItems}>
                      Try again
                    </Button>
                  </div>
                ) : filteredItems.length > 0 ? (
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
                  <span aria-hidden="true">✓</span> Your changes are saved to
                  your account.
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

          {actionError && !activeList && (
            <p className="workspace-action-error" role="alert">
              {actionError}
            </p>
          )}

          <footer className="workspace-footer">
            <span>Saints The Folio</span>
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
            ? `“${pendingDelete.label}” and its items will be deleted from your account.`
            : `“${pendingDelete?.label ?? ''}” will be deleted from your account.`
        }
        confirmLabel="Delete"
        loading={deleting}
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

function MoonIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M16.5 12.2A7 7 0 0 1 7.8 3.5 7 7 0 1 0 16.5 12.2Z" />
    </svg>
  );
}

function SunIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r="3.2" />
      <path d="M10 1.8v2m0 12.4v2M1.8 10h2m12.4 0h2M4.2 4.2l1.4 1.4m8.8 8.8 1.4 1.4m0-11.6-1.4 1.4m-8.8 8.8-1.4 1.4" />
    </svg>
  );
}

function getInitials(email: string): string {
  return email.slice(0, 1).toUpperCase();
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'Something went wrong. Please try again.';
}

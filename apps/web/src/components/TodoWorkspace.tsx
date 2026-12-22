import { useState } from 'react';
import type { FormEvent } from 'react';
import type { Task, TaskFilter, TodoList, User } from '../types/todo';
import { BookmarkCheckIcon } from './BookmarkCheckIcon';

interface TodoWorkspaceProps {
  user: User;
  lists: TodoList[];
  tasks: Task[];
  onCreateList: (name: string) => TodoList;
  onRenameList: (listId: string, name: string) => void;
  onDeleteList: (listId: string) => void;
  onCreateTask: (listId: string, title: string) => void;
  onUpdateTask: (taskId: string, title: string) => void;
  onToggleTask: (taskId: string) => void;
  onDeleteTask: (taskId: string) => void;
  onLogout: () => void;
}

export function TodoWorkspace({
  user,
  lists,
  tasks,
  onCreateList,
  onRenameList,
  onDeleteList,
  onCreateTask,
  onUpdateTask,
  onToggleTask,
  onDeleteTask,
  onLogout,
}: TodoWorkspaceProps) {
  const [selectedListId, setSelectedListId] = useState<string | null>(
    lists[0]?.id ?? null,
  );
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [isAddingList, setIsAddingList] = useState(false);
  const [newListName, setNewListName] = useState('');
  const [editingListId, setEditingListId] = useState<string | null>(null);
  const [editingListName, setEditingListName] = useState('');
  const [listPendingDelete, setListPendingDelete] = useState<TodoList | null>(
    null,
  );

  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editingTaskTitle, setEditingTaskTitle] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<TaskFilter>('all');

  const activeList =
    lists.find((list) => list.id === selectedListId) ?? lists[0] ?? null;

  const getOpenCount = (listId: string) =>
    tasks.filter((task) => task.listId === listId && !task.completed).length;

  const activeListTasks = activeList
    ? tasks.filter((task) => task.listId === activeList.id)
    : [];

  const filteredTasks = activeListTasks.filter((task) => {
    const matchesFilter =
      filter === 'all' ||
      (filter === 'open' && !task.completed) ||
      (filter === 'completed' && task.completed);

    const matchesSearch = task.title
      .toLowerCase()
      .includes(searchQuery.trim().toLowerCase());

    return matchesFilter && matchesSearch;
  });

  const openTaskCount = activeListTasks.filter((t) => !t.completed).length;
  const completedTaskCount = activeListTasks.filter((t) => t.completed).length;

  const handleAddList = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = newListName.trim();
    if (!trimmed) return;

    const created = onCreateList(trimmed);
    setSelectedListId(created.id);
    setNewListName('');
    setIsAddingList(false);
    setMobileNavOpen(false);
  };

  const handleSaveListRename = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingListId) return;
    const trimmed = editingListName.trim();
    if (!trimmed) return;

    onRenameList(editingListId, trimmed);
    setEditingListId(null);
    setEditingListName('');
  };

  const confirmDeleteList = () => {
    if (!listPendingDelete) return;
    const deletedId = listPendingDelete.id;
    onDeleteList(deletedId);

    if (activeList?.id === deletedId) {
      const remaining = lists.filter((list) => list.id !== deletedId);
      setSelectedListId(remaining[0]?.id ?? null);
    }

    setListPendingDelete(null);
  };

  const handleAddTask = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!activeList) return;
    const trimmed = newTaskTitle.trim();
    if (!trimmed) return;

    onCreateTask(activeList.id, trimmed);
    setNewTaskTitle('');
  };

  const handleSaveTaskEdit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingTaskId) return;
    const trimmed = editingTaskTitle.trim();
    if (!trimmed) return;

    onUpdateTask(editingTaskId, trimmed);
    setEditingTaskId(null);
    setEditingTaskTitle('');
  };

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col bg-[#0F1E36] text-[#F8F7F4]">
      {/* Brand Header */}
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-5">
        <div className="flex items-center gap-3">
          <BookmarkCheckIcon className="h-9 w-9 shrink-0 rounded-[9px] ring-1 ring-white/15" />
          <div>
            <h1 className="font-serif-display text-lg font-bold leading-none tracking-tight">
              Saints To-Do
            </h1>
            <p className="mt-1 text-[11px] uppercase tracking-wider text-slate-400">
              Private Lists
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="rounded-md p-1.5 text-slate-300 hover:bg-white/10 hover:text-white lg:hidden"
          aria-label="Close navigation menu"
        >
          ✕
        </button>
      </div>

      {/* Lists Section */}
      <div className="flex-1 overflow-y-auto px-3 py-4">
        <div className="mb-2 flex items-center justify-between px-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            My Lists ({lists.length})
          </span>
          <button
            type="button"
            onClick={() => setIsAddingList((prev) => !prev)}
            className="rounded px-2 py-0.5 text-xs font-medium text-slate-200 transition hover:bg-white/10 hover:text-white"
          >
            {isAddingList ? 'Cancel' : '+ New List'}
          </button>
        </div>

        {isAddingList && (
          <form onSubmit={handleAddList} className="mb-3 px-1">
            <label htmlFor="new-list-name" className="sr-only">
              New list name
            </label>
            <input
              id="new-list-name"
              type="text"
              autoFocus
              value={newListName}
              onChange={(e) => setNewListName(e.target.value)}
              placeholder="e.g. Exam Prep"
              className="w-full rounded-md border border-white/20 bg-white/10 px-3 py-2 text-sm text-white placeholder:text-slate-400 focus:border-[#F8F7F4] focus:outline-none"
            />
            <button
              type="submit"
              className="mt-2 w-full rounded-md bg-[#F8F7F4] py-1.5 text-xs font-semibold text-[#0F1E36] transition hover:bg-white"
            >
              Create List
            </button>
          </form>
        )}

        {lists.length === 0 ? (
          <p className="px-2 py-4 text-xs text-slate-400">
            No lists yet. Create one above to get started.
          </p>
        ) : (
          <ul className="space-y-1">
            {lists.map((list) => {
              const isActive = activeList?.id === list.id;
              const openCount = getOpenCount(list.id);
              const isEditing = editingListId === list.id;

              if (isEditing) {
                return (
                  <li key={list.id} className="rounded-md bg-white/10 p-2">
                    <form onSubmit={handleSaveListRename} className="space-y-2">
                      <label htmlFor={`rename-${list.id}`} className="sr-only">
                        Rename list
                      </label>
                      <input
                        id={`rename-${list.id}`}
                        type="text"
                        autoFocus
                        value={editingListName}
                        onChange={(e) => setEditingListName(e.target.value)}
                        className="w-full rounded border border-white/25 bg-[#0F1E36] px-2.5 py-1.5 text-sm text-white focus:border-[#F8F7F4] focus:outline-none"
                      />
                      <div className="flex gap-2">
                        <button
                          type="submit"
                          className="flex-1 rounded bg-[#F8F7F4] py-1 text-xs font-semibold text-[#0F1E36]"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingListId(null)}
                          className="flex-1 rounded border border-white/20 py-1 text-xs text-slate-200"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  </li>
                );
              }

              return (
                <li key={list.id}>
                  <div
                    className={`group flex items-center justify-between rounded-md px-2.5 py-2 text-sm transition ${
                      isActive
                        ? 'border-l-2 border-[#B91C1C] bg-white/15 font-medium text-white'
                        : 'text-slate-300 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedListId(list.id);
                        setMobileNavOpen(false);
                      }}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      <span className="truncate">{list.name}</span>
                    </button>

                    <div className="ml-2 flex items-center gap-1">
                      <span
                        title={`${openCount} open tasks`}
                        className={`min-w-[1.5rem] rounded-full px-1.5 py-0.5 text-center text-xs font-semibold ${
                          isActive
                            ? 'bg-[#F8F7F4] text-[#0F1E36]'
                            : 'bg-white/10 text-slate-300'
                        }`}
                      >
                        {openCount}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingListId(list.id);
                          setEditingListName(list.name);
                        }}
                        className="rounded px-1.5 py-0.5 text-xs text-slate-400 opacity-100 transition hover:bg-white/10 hover:text-white sm:opacity-0 sm:group-hover:opacity-100"
                        aria-label={`Rename ${list.name}`}
                        title="Rename list"
                      >
                        ✎
                      </button>
                      <button
                        type="button"
                        onClick={() => setListPendingDelete(list)}
                        className="rounded px-1.5 py-0.5 text-xs text-slate-400 opacity-100 transition hover:bg-[#B91C1C] hover:text-white sm:opacity-0 sm:group-hover:opacity-100"
                        aria-label={`Delete ${list.name}`}
                        title="Delete list"
                      >
                        ×
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* User Footer */}
      <div className="border-t border-white/10 px-5 py-4">
        <div className="mb-3">
          <p className="truncate text-sm font-medium text-white">{user.name}</p>
          <p className="truncate text-xs text-slate-400">{user.email}</p>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="w-full rounded-md border border-white/20 px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-white/10 hover:text-white"
        >
          Log Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-[#0F1E36] lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden w-72 shrink-0 lg:block">
        <div className="sticky top-0 h-screen">{renderSidebarContent()}</div>
      </aside>

      {/* Mobile Top Bar */}
      <header className="sticky top-0 z-20 flex items-center justify-between bg-[#0F1E36] px-4 py-3 text-[#F8F7F4] shadow-sm lg:hidden">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            className="rounded-md border border-white/20 px-2.5 py-1.5 text-sm font-medium text-white hover:bg-white/10"
            aria-label="Open lists menu"
          >
            ☰ Lists
          </button>
          <div className="flex items-center gap-2">
            <BookmarkCheckIcon className="h-7 w-7 rounded-[7px] ring-1 ring-white/15" />
            <span className="font-serif-display text-base font-bold">
              Saints To-Do
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="text-xs font-medium text-slate-300 hover:text-white"
        >
          Log out
        </button>
      </header>

      {/* Mobile Slide-Over Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="w-72 max-w-[85vw] shadow-xl">
            {renderSidebarContent()}
          </div>
          <button
            type="button"
            aria-label="Close menu backdrop"
            onClick={() => setMobileNavOpen(false)}
            className="flex-1 bg-black/50"
          />
        </div>
      )}

      {/* Main Docket Area */}
      <main className="flex-1 px-4 py-6 sm:px-8 lg:px-12 lg:py-10">
        <div className="mx-auto max-w-3xl">
          {!activeList ? (
            <div className="rounded-lg border border-slate-200 bg-white p-10 text-center shadow-sm">
              <BookmarkCheckIcon className="mx-auto mb-4 h-12 w-12" />
              <h2 className="font-serif-display text-xl font-bold text-[#0F1E36]">
                Create your first list
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Use the Lists menu to add a private list and start tracking your
                tasks.
              </p>
              <button
                type="button"
                onClick={() => {
                  setIsAddingList(true);
                  setMobileNavOpen(true);
                }}
                className="mt-5 rounded-md bg-[#0F1E36] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#1A3054]"
              >
                + New List
              </button>
            </div>
          ) : (
            <>
              {/* Active List Header */}
              <div className="mb-6 flex flex-col gap-3 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Active List
                  </p>
                  <h2 className="font-serif-display mt-1 text-2xl font-bold text-[#0F1E36] sm:text-3xl">
                    {activeList.name}
                  </h2>
                </div>
                <div className="flex items-center gap-4 text-xs font-medium text-slate-600">
                  <span>
                    <strong className="text-[#0F1E36]">{openTaskCount}</strong>{' '}
                    open
                  </span>
                  <span className="text-slate-300">|</span>
                  <span>
                    <strong className="text-emerald-700">
                      {completedTaskCount}
                    </strong>{' '}
                    completed
                  </span>
                </div>
              </div>

              {/* Add Task Form */}
              <form
                onSubmit={handleAddTask}
                className="mb-6 flex flex-col gap-2.5 sm:flex-row"
              >
                <label htmlFor="new-task-input" className="sr-only">
                  Add a new task
                </label>
                <input
                  id="new-task-input"
                  type="text"
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  placeholder={`Add a task to "${activeList.name}"...`}
                  className="flex-1 rounded-md border border-slate-300 bg-white px-4 py-2.5 text-sm text-[#0F1E36] placeholder:text-slate-400 focus:border-[#0F1E36] focus:outline-none focus:ring-1 focus:ring-[#0F1E36]"
                />
                <button
                  type="submit"
                  className="rounded-md bg-[#0F1E36] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1A3054] focus:outline-none focus:ring-2 focus:ring-[#0F1E36] focus:ring-offset-2"
                >
                  + Add Task
                </button>
              </form>

              {/* Search & Filter Toolbar */}
              <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative flex-1 sm:max-w-xs">
                  <label htmlFor="task-search" className="sr-only">
                    Search tasks
                  </label>
                  <input
                    id="task-search"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter tasks..."
                    className="w-full rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#0F1E36] placeholder:text-slate-400 focus:border-[#0F1E36] focus:outline-none focus:ring-1 focus:ring-[#0F1E36]"
                  />
                </div>

                <div
                  className="inline-flex rounded-md border border-slate-200 bg-white p-1"
                  role="group"
                  aria-label="Filter tasks by status"
                >
                  {(['all', 'open', 'completed'] as const).map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setFilter(option)}
                      className={`rounded px-3 py-1 text-xs font-medium capitalize transition ${
                        filter === option
                          ? 'bg-[#0F1E36] text-white'
                          : 'text-slate-600 hover:text-[#0F1E36]'
                      }`}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              </div>

              {/* Tasks Docket */}
              {filteredTasks.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
                  <p className="font-serif-display text-base font-bold text-[#0F1E36]">
                    {activeListTasks.length === 0
                      ? 'This list is clear'
                      : 'No matching tasks'}
                  </p>
                  <p className="mt-1.5 text-sm text-slate-500">
                    {activeListTasks.length === 0
                      ? 'Add your first task above to start tracking work.'
                      : 'Try clearing your search or switching the status filter.'}
                  </p>
                </div>
              ) : (
                <ul className="space-y-2.5">
                  {filteredTasks.map((task) => {
                    const isEditing = editingTaskId === task.id;

                    return (
                      <li
                        key={task.id}
                        className={`rounded-lg border border-slate-200 border-l-4 bg-white px-4 py-3.5 shadow-sm transition ${
                          task.completed
                            ? 'border-l-emerald-700 bg-slate-50/70'
                            : 'border-l-[#0F1E36]'
                        }`}
                      >
                        {isEditing ? (
                          <form
                            onSubmit={handleSaveTaskEdit}
                            className="flex flex-col gap-2 sm:flex-row"
                          >
                            <label
                              htmlFor={`edit-task-${task.id}`}
                              className="sr-only"
                            >
                              Edit task title
                            </label>
                            <input
                              id={`edit-task-${task.id}`}
                              type="text"
                              autoFocus
                              value={editingTaskTitle}
                              onChange={(e) =>
                                setEditingTaskTitle(e.target.value)
                              }
                              className="flex-1 rounded-md border border-slate-300 px-3 py-1.5 text-sm text-[#0F1E36] focus:border-[#0F1E36] focus:outline-none"
                            />
                            <div className="flex gap-2">
                              <button
                                type="submit"
                                className="rounded-md bg-[#0F1E36] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1A3054]"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingTaskId(null)}
                                className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                              >
                                Cancel
                              </button>
                            </div>
                          </form>
                        ) : (
                          <div className="flex items-start justify-between gap-3">
                            <label className="flex flex-1 cursor-pointer items-start gap-3">
                              <input
                                type="checkbox"
                                checked={task.completed}
                                onChange={() => onToggleTask(task.id)}
                                className="mt-0.5 h-4 w-4 cursor-pointer rounded border-slate-300 accent-[#0F1E36]"
                              />
                              <span
                                className={`text-sm leading-relaxed ${
                                  task.completed
                                    ? 'text-slate-400 line-through'
                                    : 'font-medium text-[#0F1E36]'
                                }`}
                              >
                                {task.title}
                              </span>
                            </label>

                            <div className="flex shrink-0 items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingTaskId(task.id);
                                  setEditingTaskTitle(task.title);
                                }}
                                className="rounded px-2 py-1 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-[#0F1E36]"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteTask(task.id)}
                                className="rounded px-2 py-1 text-xs font-medium text-[#B91C1C] transition hover:bg-red-50"
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          )}
        </div>
      </main>

      {/* Delete List Confirmation Modal */}
      {listPendingDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-list-title"
        >
          <div className="w-full max-w-sm rounded-lg border border-slate-200 bg-white p-6 shadow-lg">
            <h3
              id="delete-list-title"
              className="font-serif-display text-lg font-bold text-[#0F1E36]"
            >
              Delete "{listPendingDelete.name}"?
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              This will permanently remove this list and all tasks inside it.
            </p>
            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setListPendingDelete(null)}
                className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeleteList}
                className="rounded-md bg-[#B91C1C] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#991B1B]"
              >
                Delete List
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

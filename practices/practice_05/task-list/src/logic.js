import { DEFAULT_TASKS, STORAGE_KEY } from "./tasks.js";

export const TASK_FILTERS = Object.freeze({
  ALL: "all",
  COMPLETED: "completed",
  INCOMPLETE: "incomplete",
});

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isKnownFilter(filter) {
  return Object.values(TASK_FILTERS).includes(filter);
}

export function filterTasks(tasks, filter) {
  const normalized = isKnownFilter(filter) ? filter : TASK_FILTERS.ALL;

  if (normalized === TASK_FILTERS.COMPLETED) {
    return tasks.filter((task) => task.completed === true);
  }

  if (normalized === TASK_FILTERS.INCOMPLETE) {
    return tasks.filter((task) => task.completed !== true);
  }

  return tasks.slice();
}

export function readStatuses(storage) {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) {
      return {};
    }

    const parsed = JSON.parse(raw);
    return isPlainObject(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export function loadTasks(storage) {
  const statuses = readStatuses(storage);

  return DEFAULT_TASKS.map((task) => ({
    ...task,
    completed: statuses[task.id] === true,
  }));
}

export function toggleTaskStatus(tasks, taskId) {
  return tasks.map((task) =>
    task.id === taskId ? { ...task, completed: !task.completed } : task,
  );
}

export function saveTasks(storage, tasks) {
  const statuses = {};
  for (const task of tasks) {
    statuses[task.id] = Boolean(task.completed);
  }

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(statuses));
    return true;
  } catch {
    return false;
  }
}

import {
  TASK_FILTERS,
  filterTasks,
  loadTasks,
  saveTasks,
  toggleTaskStatus,
} from "./logic.js";

const EMPTY_STATE_MESSAGES = Object.freeze({
  [TASK_FILTERS.ALL]: "Задач пока нет",
  [TASK_FILTERS.COMPLETED]: "Нет выполненных задач",
  [TASK_FILTERS.INCOMPLETE]: "Нет невыполненных задач",
});

function createTaskItem(task, onToggle) {
  const item = document.createElement("li");
  item.className = task.completed ? "task task--completed" : "task";
  item.dataset.taskId = task.id;

  const label = document.createElement("label");
  label.className = "task__label";

  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.className = "task__checkbox";
  checkbox.checked = task.completed;
  checkbox.setAttribute(
    "aria-label",
    `Отметить задачу «${task.title}» как выполненную`,
  );
  checkbox.addEventListener("change", () => onToggle(task.id));

  const title = document.createElement("span");
  title.className = "task__title";
  title.textContent = task.title;

  const status = document.createElement("span");
  status.className = "task__status";
  status.textContent = task.completed ? "Выполнено" : "В работе";

  label.append(checkbox, title, status);
  item.append(label);
  return item;
}

export function initApp() {
  const listElement = document.querySelector("#task-list");
  if (!listElement) {
    return;
  }

  const filterButtons = document.querySelectorAll(".task-filter");
  const emptyElement = document.querySelector("#task-empty");
  const storage = window.localStorage;
  let tasks = loadTasks(storage);
  let activeFilter = TASK_FILTERS.ALL;

  function updateFilterButtons() {
    for (const button of filterButtons) {
      button.setAttribute(
        "aria-pressed",
        String(button.dataset.filter === activeFilter),
      );
    }
  }

  function renderEmptyState(visibleTasks) {
    if (!emptyElement) {
      return;
    }

    const message =
      visibleTasks.length === 0
        ? (EMPTY_STATE_MESSAGES[activeFilter] ??
          EMPTY_STATE_MESSAGES[TASK_FILTERS.ALL])
        : "";

    emptyElement.textContent = message;
    emptyElement.hidden = message === "";
  }

  function render() {
    const visibleTasks = filterTasks(tasks, activeFilter);

    listElement.replaceChildren(
      ...visibleTasks.map((task) =>
        createTaskItem(task, (taskId) => {
          tasks = toggleTaskStatus(tasks, taskId);
          saveTasks(storage, tasks);
          render();
        }),
      ),
    );

    renderEmptyState(visibleTasks);
  }

  for (const button of filterButtons) {
    button.addEventListener("click", () => {
      activeFilter = button.dataset.filter;
      updateFilterButtons();
      render();
    });
  }

  updateFilterButtons();
  render();
}

if (typeof document !== "undefined") {
  initApp();
}

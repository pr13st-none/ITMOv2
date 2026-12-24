import { loadTasks, saveTasks, toggleTaskStatus } from "./logic.js";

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

  const storage = window.localStorage;
  let tasks = loadTasks(storage);

  function render() {
    listElement.replaceChildren(
      ...tasks.map((task) =>
        createTaskItem(task, (taskId) => {
          tasks = toggleTaskStatus(tasks, taskId);
          saveTasks(storage, tasks);
          render();
        }),
      ),
    );
  }

  render();
}

if (typeof document !== "undefined") {
  initApp();
}

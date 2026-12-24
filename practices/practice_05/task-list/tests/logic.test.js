import test from "node:test";
import assert from "node:assert/strict";

import {
  TASK_FILTERS,
  filterTasks,
  loadTasks,
  readStatuses,
  saveTasks,
  toggleTaskStatus,
} from "../src/logic.js";
import { DEFAULT_TASKS, STORAGE_KEY } from "../src/tasks.js";

function createStorage(initial = {}) {
  const data = new Map(Object.entries(initial));

  return {
    getItem(key) {
      return data.has(key) ? data.get(key) : null;
    },
    setItem(key, value) {
      data.set(key, String(value));
    },
    removeItem(key) {
      data.delete(key);
    },
    clear() {
      data.clear();
    },
  };
}

test("без сохранённых данных все задачи не выполнены", () => {
  const tasks = loadTasks(createStorage());

  assert.equal(tasks.length, DEFAULT_TASKS.length);
  assert.ok(tasks.every((task) => task.completed === false));
});

test("loadTasks восстанавливает статусы из localStorage", () => {
  const storage = createStorage({
    [STORAGE_KEY]: JSON.stringify({
      "task-1": true,
      "task-3": true,
    }),
  });

  const completedIds = loadTasks(storage)
    .filter((task) => task.completed)
    .map((task) => task.id);

  assert.deepEqual(completedIds, ["task-1", "task-3"]);
});

test("loadTasks игнорирует неизвестные id и небулевы значения", () => {
  const storage = createStorage({
    [STORAGE_KEY]: JSON.stringify({
      "task-1": true,
      "task-2": "true",
      "task-3": 1,
      "unknown-task": true,
    }),
  });

  const tasks = loadTasks(storage);

  assert.deepEqual(
    tasks.map((task) => task.completed),
    [true, false, false, false],
  );
});

test("loadTasks возвращает задачи по умолчанию при повреждённых данных", () => {
  const brokenJson = createStorage({ [STORAGE_KEY]: "{not-json" });
  const notAnObject = createStorage({ [STORAGE_KEY]: "[]" });

  assert.ok(loadTasks(brokenJson).every((task) => task.completed === false));
  assert.ok(loadTasks(notAnObject).every((task) => task.completed === false));
});

test("loadTasks переживает ошибку чтения localStorage", () => {
  const storage = {
    getItem() {
      throw new Error("storage disabled");
    },
  };

  assert.deepEqual(readStatuses(storage), {});
  assert.ok(loadTasks(storage).every((task) => task.completed === false));
});

test("toggleTaskStatus переключает статус только выбранной задачи", () => {
  const initial = DEFAULT_TASKS.map((task) => ({ ...task, completed: false }));

  const toggled = toggleTaskStatus(initial, "task-3");

  assert.equal(initial.every((task) => task.completed === false), true);
  assert.deepEqual(
    toggled.map((task) => task.completed),
    [false, false, true, false],
  );
});

test("toggleTaskStatus переключает выполненную задачу обратно", () => {
  const initial = DEFAULT_TASKS.map((task) => ({
    ...task,
    completed: task.id === "task-3",
  }));

  const toggled = toggleTaskStatus(initial, "task-3");

  assert.equal(toggled.find((task) => task.id === "task-3").completed, false);
});

test("saveTasks сохраняет статусы и они восстанавливаются после перезагрузки", () => {
  const storage = createStorage();
  const tasks = toggleTaskStatus(loadTasks(storage), "task-2");

  assert.equal(saveTasks(storage, tasks), true);
  assert.equal(
    storage.getItem(STORAGE_KEY),
    JSON.stringify({
      "task-1": false,
      "task-2": true,
      "task-3": false,
      "task-4": false,
    }),
  );

  const restored = loadTasks(storage);
  assert.equal(restored.find((task) => task.id === "task-2").completed, true);
  assert.equal(restored.filter((task) => task.completed).length, 1);
});

test("saveTasks возвращает false при ошибке записи", () => {
  const storage = {
    setItem() {
      throw new Error("quota exceeded");
    },
  };

  assert.equal(saveTasks(storage, loadTasks(createStorage())), false);
});

function createMixedTasks() {
  return [
    { id: "task-1", title: "Первая", completed: true },
    { id: "task-2", title: "Вторая", completed: false },
    { id: "task-3", title: "Третья", completed: true },
    { id: "task-4", title: "Четвёртая", completed: false },
  ];
}

test("filterTasks возвращает все задачи для фильтра all", () => {
  const tasks = createMixedTasks();

  const result = filterTasks(tasks, TASK_FILTERS.ALL);

  assert.deepEqual(result, tasks);
  assert.notEqual(result, tasks);
});

test("filterTasks возвращает только выполненные задачи", () => {
  const result = filterTasks(createMixedTasks(), TASK_FILTERS.COMPLETED);

  assert.deepEqual(
    result.map((task) => task.id),
    ["task-1", "task-3"],
  );
});

test("filterTasks возвращает только невыполненные задачи", () => {
  const result = filterTasks(createMixedTasks(), TASK_FILTERS.INCOMPLETE);

  assert.deepEqual(
    result.map((task) => task.id),
    ["task-2", "task-4"],
  );
});

test("filterTasks возвращает пустой массив для пустого списка", () => {
  assert.deepEqual(filterTasks([], TASK_FILTERS.ALL), []);
  assert.deepEqual(filterTasks([], TASK_FILTERS.COMPLETED), []);
  assert.deepEqual(filterTasks([], TASK_FILTERS.INCOMPLETE), []);
});

test("filterTasks при всех выполненных задачах оставляет список пустым для incomplete", () => {
  const tasks = createMixedTasks().map((task) => ({ ...task, completed: true }));

  assert.equal(filterTasks(tasks, TASK_FILTERS.COMPLETED).length, tasks.length);
  assert.deepEqual(filterTasks(tasks, TASK_FILTERS.INCOMPLETE), []);
});

test("filterTasks при всех невыполненных задачах оставляет список пустым для completed", () => {
  const tasks = createMixedTasks().map((task) => ({ ...task, completed: false }));

  assert.equal(
    filterTasks(tasks, TASK_FILTERS.INCOMPLETE).length,
    tasks.length,
  );
  assert.deepEqual(filterTasks(tasks, TASK_FILTERS.COMPLETED), []);
});

test("filterTasks трактует неизвестный или пустой фильтр как all", () => {
  const tasks = createMixedTasks();

  for (const filter of [undefined, null, "", "unknown", "done"]) {
    assert.deepEqual(filterTasks(tasks, filter), tasks);
  }
});

test("filterTasks не мутирует исходный массив и сохраняет порядок", () => {
  const tasks = createMixedTasks();
  const snapshot = tasks.map((task) => ({ ...task }));

  const result = filterTasks(tasks, TASK_FILTERS.COMPLETED);

  assert.deepEqual(tasks, snapshot);
  assert.deepEqual(
    result.map((task) => task.id),
    ["task-1", "task-3"],
  );
});

import test from "node:test";
import assert from "node:assert/strict";

import {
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

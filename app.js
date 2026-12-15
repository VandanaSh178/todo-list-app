// Interactive to-do list with persistent tasks, filters, priorities and focus timers.

const taskForm = document.getElementById("taskForm");
const taskInput = document.getElementById("taskInput");
const prioritySelect = document.getElementById("prioritySelect");
const taskList = document.querySelector(".task-list");
const progressBar = document.querySelector(".progress");
const statsNumber = document.getElementById("numbers");
const toggleThemeBtn = document.getElementById("toggleTheme");
const filterButtons = document.querySelectorAll(".filter-btn");

const STORAGE_KEY = "todoTasks";
const THEME_KEY = "theme";
const DEFAULT_DURATION = 25 * 60;
let filter = "all";
const timerIntervals = new Map();

function createId() {
  return globalThis.crypto?.randomUUID?.() ??
    `task-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function loadTasks() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    if (!Array.isArray(saved)) return [];

    return saved
      .filter(task => task && typeof task.text === "string")
      .map(task => ({
        id: task.id || createId(),
        text: task.text,
        completed: Boolean(task.completed),
        priority: ["low", "medium", "high"].includes(task.priority)
          ? task.priority
          : "medium",
        duration: Number.isFinite(task.duration) && task.duration > 0
          ? task.duration
          : DEFAULT_DURATION,
        timeLeft: Number.isFinite(task.timeLeft)
          ? Math.max(0, task.timeLeft)
          : DEFAULT_DURATION,
        timerRunning: false,
      }));
  } catch (error) {
    console.warn("Could not load saved tasks:", error);
    return [];
  }
}

let tasks = loadTasks();

function saveTasks() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

function stopTimer(task) {
  const interval = timerIntervals.get(task.id);
  if (interval) clearInterval(interval);
  timerIntervals.delete(task.id);
  task.timerRunning = false;
}

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60).toString().padStart(2, "0");
  const remainingSeconds = (seconds % 60).toString().padStart(2, "0");
  return `${minutes}:${remainingSeconds}`;
}

function createTaskElement(task) {
  const item = document.createElement("li");
  item.dataset.taskId = task.id;
  if (task.completed) item.classList.add("completed");

  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.checked = task.completed;
  checkbox.setAttribute("aria-label", `Mark ${task.text} as completed`);

  const title = document.createElement("span");
  title.textContent = task.text;

  const priority = document.createElement("span");
  priority.className = `priority-badge ${task.priority}`;
  priority.textContent = task.priority;

  const timer = document.createElement("span");
  timer.className = "timer";
  timer.textContent = formatTime(task.timeLeft);

  const timerButton = document.createElement("button");
  timerButton.type = "button";
  timerButton.className = "start-timer";
  timerButton.textContent = task.timerRunning ? "⏸️" : "▶️";
  timerButton.setAttribute("aria-label", task.timerRunning ? "Pause timer" : "Start timer");

  const deleteButton = document.createElement("button");
  deleteButton.type = "button";
  deleteButton.className = "delete-btn";
  deleteButton.textContent = "×";
  deleteButton.setAttribute("aria-label", `Delete ${task.text}`);

  item.append(checkbox, title, priority, timer, timerButton, deleteButton);
  return item;
}

function renderTasks() {
  const visibleTasks = tasks.filter(task => {
    if (filter === "completed") return task.completed;
    if (filter === "pending") return !task.completed;
    return true;
  });

  const fragment = document.createDocumentFragment();
  visibleTasks.forEach(task => fragment.append(createTaskElement(task)));
  taskList.replaceChildren(fragment);
  updateStats();
  saveTasks();
}

function updateStats() {
  const completed = tasks.filter(task => task.completed).length;
  const total = tasks.length;
  const percentage = total === 0 ? 0 : (completed / total) * 100;

  statsNumber.textContent = `${completed} / ${total}`;
  progressBar.style.width = `${percentage}%`;
  progressBar.setAttribute("role", "progressbar");
  progressBar.setAttribute("aria-valuemin", "0");
  progressBar.setAttribute("aria-valuemax", "100");
  progressBar.setAttribute("aria-valuenow", String(Math.round(percentage)));
}

function toggleTimer(task) {
  if (task.completed || task.timeLeft <= 0) return;

  if (task.timerRunning) {
    stopTimer(task);
    renderTasks();
    return;
  }

  task.timerRunning = true;
  const interval = setInterval(() => {
    task.timeLeft = Math.max(0, task.timeLeft - 1);

    const item = [...taskList.children].find(
      element => element.dataset.taskId === task.id
    );
    const timerDisplay = item?.querySelector(".timer");
    if (timerDisplay) timerDisplay.textContent = formatTime(task.timeLeft);

    if (task.timeLeft === 0) {
      stopTimer(task);
      renderTasks();
      alert(`⏰ Time's up for: "${task.text}"`);
    } else {
      saveTasks();
    }
  }, 1000);

  timerIntervals.set(task.id, interval);
  renderTasks();
}

taskForm.addEventListener("submit", event => {
  event.preventDefault();
  const text = taskInput.value.trim();
  if (!text) {
    taskInput.focus();
    return;
  }

  tasks.push({
    id: createId(),
    text,
    completed: false,
    priority: prioritySelect.value,
    duration: DEFAULT_DURATION,
    timeLeft: DEFAULT_DURATION,
    timerRunning: false,
  });

  taskInput.value = "";
  prioritySelect.value = "medium";
  renderTasks();
  taskInput.focus();
});

taskList.addEventListener("change", event => {
  if (event.target.type !== "checkbox") return;
  const item = event.target.closest("li[data-task-id]");
  const task = tasks.find(entry => entry.id === item?.dataset.taskId);
  if (!task) return;

  task.completed = event.target.checked;
  if (task.completed) stopTimer(task);
  renderTasks();
});

taskList.addEventListener("click", event => {
  const item = event.target.closest("li[data-task-id]");
  if (!item) return;

  const task = tasks.find(entry => entry.id === item.dataset.taskId);
  if (!task) return;

  if (event.target.closest(".delete-btn")) {
    stopTimer(task);
    tasks = tasks.filter(entry => entry.id !== task.id);
    renderTasks();
  } else if (event.target.closest(".start-timer")) {
    toggleTimer(task);
  }
});

filterButtons.forEach(button => {
  button.addEventListener("click", () => {
    filter = button.dataset.filter;
    filterButtons.forEach(item => {
      item.setAttribute("aria-pressed", String(item === button));
    });
    renderTasks();
  });
});

toggleThemeBtn.addEventListener("click", () => {
  document.body.classList.toggle("light-theme");
  const theme = document.body.classList.contains("light-theme") ? "light" : "dark";
  localStorage.setItem(THEME_KEY, theme);
});

if (localStorage.getItem(THEME_KEY) === "light") {
  document.body.classList.add("light-theme");
}

renderTasks();

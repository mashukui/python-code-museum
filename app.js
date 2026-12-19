const state = {
  levels: [],
  current: 0,
  completed: new Set(JSON.parse(localStorage.getItem("museum-completed") || "[]")),
  best: Number(localStorage.getItem("museum-best") || 0),
  worker: null,
  engineReady: false,
  pendingRun: null,
  requestId: 0,
  timeoutId: null,
  hintShown: false,
};

const els = {
  levelList: document.querySelector("#level-list"),
  scoreLabel: document.querySelector("#score-label"),
  collectionCount: document.querySelector("#collection-count"),
  progressBar: document.querySelector("#progress-bar"),
  progressCopy: document.querySelector("#progress-copy"),
  levelNumber: document.querySelector("#level-number"),
  levelDifficulty: document.querySelector("#level-difficulty"),
  levelTitle: document.querySelector("#level-title"),
  levelSubtitle: document.querySelector("#level-subtitle"),
  sourceLink: document.querySelector("#source-link"),
  fileLabel: document.querySelector("#file-label"),
  levelPrompt: document.querySelector("#level-prompt"),
  codeEditor: document.querySelector("#code-editor"),
  lineNumbers: document.querySelector("#line-numbers"),
  editorStatus: document.querySelector("#editor-status"),
  charCount: document.querySelector("#char-count"),
  resultPanel: document.querySelector("#result-panel"),
  resultIcon: document.querySelector("#result-icon"),
  resultTitle: document.querySelector("#result-title"),
  resultMessage: document.querySelector("#result-message"),
  resultOutput: document.querySelector("#result-output"),
  resultScore: document.querySelector("#result-score"),
  insightPanel: document.querySelector("#insight-panel"),
  insightCopy: document.querySelector("#insight-copy"),
  runButton: document.querySelector("#run-button"),
  engineStatus: document.querySelector("#engine-status"),
  engineStatusText: document.querySelector("#engine-status span:last-child"),
  toast: document.querySelector("#toast"),
  startButton: document.querySelector("#start-button"),
  resetButton: document.querySelector("#reset-button"),
  hintButton: document.querySelector("#hint-button"),
  floor: document.querySelector("#museum-floor"),
};

function saveProgress() {
  localStorage.setItem("museum-completed", JSON.stringify([...state.completed]));
  localStorage.setItem("museum-best", String(state.best));
}

function currentLevel() {
  return state.levels[state.current];
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => els.toast.classList.remove("show"), 2600);
}

function setEngineStatus(kind, label) {
  els.engineStatus.dataset.state = kind;
  els.engineStatusText.textContent = label;
}

function updateProgress() {
  const total = state.levels.length;
  const completed = state.completed.size;
  els.scoreLabel.textContent = `已解锁 ${Math.min(completed + 1, total)} / ${total}`;
  els.collectionCount.textContent = String(total).padStart(2, "0");
  els.progressBar.style.width = `${total ? (completed / total) * 100 : 0}%`;
  els.progressCopy.textContent = completed ? `已复原 ${completed} 件标本，继续寻找下一条线索。` : "从一件空白标本开始。";
}

function renderLevelList() {
  els.levelList.replaceChildren();
  state.levels.forEach((level, index) => {
    const locked = index > 0 && !state.completed.has(state.levels[index - 1].id);
    const item = document.createElement("button");
    item.type = "button";
    item.className = `level-item${index === state.current ? " active" : ""}`;
    item.disabled = locked;
    item.innerHTML = `<span class="level-num">${level.number}</span><span><span class="level-name">${level.title}</span><span class="level-topic">${level.topic}</span></span><span class="level-check">${state.completed.has(level.id) ? "✓" : locked ? "·" : "↗"}</span>`;
    item.addEventListener("click", () => {
      state.current = index;
      state.hintShown = false;
      renderLevel();
      els.floor.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    els.levelList.append(item);
  });
  updateProgress();
}

function updateLineNumbers() {
  const count = Math.max(1, els.codeEditor.value.split("\n").length);
  els.lineNumbers.textContent = Array.from({ length: count }, (_, i) => i + 1).join("\n");
  els.charCount.textContent = `${els.codeEditor.value.length} chars`;
}

function resetResult() {
  els.resultPanel.dataset.state = "idle";
  els.resultIcon.textContent = "◎";
  els.resultTitle.textContent = "实验结果会出现在这里";
  els.resultMessage.textContent = "先观察代码，再按下运行。每次失败也会留下线索。";
  els.resultOutput.hidden = true;
  els.resultOutput.textContent = "";
  els.resultScore.textContent = "";
  els.insightPanel.hidden = true;
}

function renderLevel() {
  const level = currentLevel();
  if (!level) return;
  els.levelNumber.textContent = `SPECIMEN ${level.number}`;
  els.levelDifficulty.textContent = level.difficulty;
  els.levelTitle.textContent = level.title;
  els.levelSubtitle.textContent = level.subtitle;
  els.sourceLink.href = level.source;
  els.fileLabel.textContent = level.file;
  els.levelPrompt.textContent = level.prompt;
  els.codeEditor.value = level.starter;
  els.editorStatus.textContent = "可以动手了";
  els.hintButton.textContent = "?";
  updateLineNumbers();
  resetResult();
  renderLevelList();
}

function createWorker() {
  if (state.worker) state.worker.terminate();
  state.engineReady = false;
  state.worker = new Worker("./worker.js", { type: "module" });
  state.worker.addEventListener("message", handleWorkerMessage);
  state.worker.addEventListener("error", () => {
    setEngineStatus("error", "引擎加载失败");
    showToast("实验引擎没有加载成功，请检查网络后重试。");
    els.runButton.disabled = false;
  });
  setEngineStatus("loading", "引擎加载中");
  state.worker.postMessage({ type: "init" });
}

function restartWorker() {
  clearTimeout(state.timeoutId);
  createWorker();
}

function handleWorkerMessage(event) {
  const message = event.data || {};
  if (message.type === "ready") {
    state.engineReady = true;
    setEngineStatus("ready", "引擎已就绪");
    if (state.pendingRun) {
      const pending = state.pendingRun;
      state.pendingRun = null;
      sendRun(pending);
    }
    return;
  }
  if (message.type === "engine-error") {
    state.engineReady = false;
    state.worker = null;
    setEngineStatus("error", "引擎错误");
    els.runButton.disabled = false;
    showToast("引擎启动失败，可以点击运行按钮重试。");
    return;
  }
  if (message.type === "result") {
    if (message.requestId !== state.requestId) return;
    clearTimeout(state.timeoutId);
    els.runButton.disabled = false;
    setEngineStatus("ready", "引擎已就绪");
    showResult(message);
  }
}

function showResult(message) {
  if (message.passed) {
    const level = currentLevel();
    const wasCompleted = state.completed.has(level.id);
    state.completed.add(level.id);
    state.best = Math.max(state.best, level.points);
    saveProgress();
    els.resultPanel.dataset.state = "pass";
    els.resultIcon.textContent = "✓";
    els.resultTitle.textContent = wasCompleted ? "标本再次通过" : "测试全部通过，标本复原";
    els.resultMessage.textContent = wasCompleted ? "你已经掌握了这件标本。" : "展厅灯亮了，下一件标本已经解锁。";
    els.resultScore.textContent = `+${level.points} pts`;
    els.insightCopy.textContent = level.explanation;
    els.insightPanel.hidden = false;
    els.editorStatus.textContent = "已通过 · 可以继续观察";
    renderLevelList();
    if (!wasCompleted) {
      setTimeout(() => {
        const nextIndex = state.current + 1;
        if (state.levels[nextIndex]) {
          state.current = nextIndex;
          state.hintShown = false;
          renderLevel();
          showToast(`展品 ${state.levels[nextIndex].number} 已解锁`);
        } else {
          showToast("你完成了全部展品，馆长向你致意。");
        }
      }, 1050);
    }
    return;
  }
  els.resultPanel.dataset.state = "fail";
  els.resultIcon.textContent = "×";
  els.resultTitle.textContent = message.timedOut ? "实验超时" : "测试还没通过";
  els.resultMessage.textContent = message.timedOut ? message.error : "错误本身也是一条线索，回到代码里看看。";
  els.resultScore.textContent = "再试一次";
  els.resultOutput.hidden = !message.error;
  els.resultOutput.textContent = message.error || message.output || "没有额外输出";
  els.editorStatus.textContent = message.timedOut ? "超时 · 引擎已重启" : "未通过 · 继续观察";
}

function runLevel() {
  const level = currentLevel();
  if (!level || els.runButton.disabled) return;
  els.runButton.disabled = true;
  const pending = { code: els.codeEditor.value, test: level.test };
  if (!state.worker || !state.engineReady) {
    state.pendingRun = pending;
    if (!state.worker) createWorker();
    setEngineStatus("loading", "首次加载引擎");
    els.editorStatus.textContent = "正在加载实验引擎…";
    return;
  }
  sendRun(pending);
}

function sendRun(pending) {
  state.requestId += 1;
  const requestId = state.requestId;
  setEngineStatus("loading", "正在运行");
  els.editorStatus.textContent = "实验进行中…";
  state.worker.postMessage({ type: "run", requestId, code: pending.code, test: pending.test });
  clearTimeout(state.timeoutId);
  state.timeoutId = setTimeout(() => {
    if (!els.runButton.disabled) return;
    els.runButton.disabled = false;
    els.resultPanel.dataset.state = "fail";
    els.resultIcon.textContent = "×";
    els.resultTitle.textContent = "实验超时";
    els.resultMessage.textContent = "运行超过 2 秒。可能有一个循环还没有停下来。";
    els.resultScore.textContent = "引擎已重启";
    els.editorStatus.textContent = "超时 · 引擎已重启";
    restartWorker();
  }, 3200);
}

function showHint() {
  const level = currentLevel();
  if (!level) return;
  if (state.hintShown) {
    showToast(level.hint);
    return;
  }
  state.hintShown = true;
  els.hintButton.textContent = "!";
  showToast(level.hint);
}

async function loadLevels() {
  try {
    const response = await fetch("./data/levels.json");
    if (!response.ok) throw new Error("level data unavailable");
    state.levels = await response.json();
    const firstLockedIndex = state.levels.findIndex((level, index) => index > 0 && !state.completed.has(state.levels[index - 1].id));
    state.current = state.completed.size === 0 ? 0 : firstLockedIndex === -1 ? Math.max(0, state.levels.length - 1) : Math.max(0, firstLockedIndex);
    renderLevel();
  } catch (error) {
    els.levelTitle.textContent = "展厅暂时关闭";
    els.levelPrompt.textContent = "题库没有加载成功，请通过本地服务器或 GitHub Pages 打开。";
    showToast("题库加载失败");
  }
}

els.codeEditor.addEventListener("input", updateLineNumbers);
els.codeEditor.addEventListener("scroll", () => { els.lineNumbers.scrollTop = els.codeEditor.scrollTop; });
els.runButton.addEventListener("click", runLevel);
els.hintButton.addEventListener("click", showHint);
els.startButton.addEventListener("click", () => els.floor.scrollIntoView({ behavior: "smooth", block: "start" }));
els.resetButton.addEventListener("click", () => {
  if (!confirm("要清除已解锁的展品吗？")) return;
  state.completed.clear();
  state.best = 0;
  saveProgress();
  state.current = 0;
  renderLevel();
  showToast("进度已清除，从第一件标本重新开始。");
});
els.codeEditor.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
    event.preventDefault();
    runLevel();
  }
});

loadLevels();

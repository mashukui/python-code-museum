const state = {
  levels: [],
  current: 0,
  completed: new Set(JSON.parse(localStorage.getItem("museum-completed") || "[]")),
  best: Number(localStorage.getItem("museum-best") || 0),
  worker: null,
  engineReady: false,
  isRunning: false,
  activeRun: null,
  pendingRun: null,
  requestId: 0,
  timeoutId: null,
  loadTimeoutId: null,
  hintShown: false,
};

function releaseUrl(path) {
  const url = new URL(path, import.meta.url);
  url.search = new URL(import.meta.url).search;
  return url;
}

const els = {
  levelList: document.querySelector("#level-list"),
  scoreLabel: document.querySelector("#score-label"),
  artCount: document.querySelector("#art-count"),
  collectionCount: document.querySelector("#collection-count"),
  progressBar: document.querySelector("#progress-bar"),
  progressCopy: document.querySelector("#progress-copy"),
  levelNumber: document.querySelector("#level-number"),
  chapterLabel: document.querySelector("#chapter-label"),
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
  hintCopy: document.querySelector("#hint-copy"),
  nextButton: document.querySelector("#next-button"),
  wechatMenu: document.querySelector("#wechat-menu"),
  wechatToggle: document.querySelector("#wechat-toggle"),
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
  els.artCount.textContent = `01 / ${String(total).padStart(2, "0")}`;
  els.startButton.firstChild.textContent = completed ? "继续参观 " : "进入第一间展厅 ";
  els.progressBar.style.width = `${total ? (completed / total) * 100 : 0}%`;
  els.progressCopy.textContent = completed === total
    ? `全部 ${total} 件标本已复原。`
    : completed ? `已复原 ${completed} 件标本。` : "从一件空白标本开始。";
}

function renderLevelList() {
  const openChapters = new Set([...els.levelList.querySelectorAll("details[open]")].map((item) => item.dataset.chapter));
  els.levelList.replaceChildren();
  const groups = new Map();
  state.levels.forEach((level, index) => {
    const chapter = level.chapter || "自由探索";
    if (!groups.has(chapter)) groups.set(chapter, []);
    groups.get(chapter).push({ level, index });
  });

  [...groups.entries()].forEach(([chapter, entries], chapterIndex) => {
    const section = document.createElement("details");
    section.className = "chapter-group";
    section.dataset.chapter = chapter;
    section.open = openChapters.has(chapter) || entries.some(({ index }) => index === state.current);
    const summary = document.createElement("summary");
    const completedInChapter = entries.filter(({ level }) => state.completed.has(level.id)).length;
    summary.innerHTML = `<span class="chapter-name"><span class="chapter-index">${String(chapterIndex + 1).padStart(2, "0")}</span>${chapter.replace(/^\d+\s+/, "")}</span><span class="chapter-progress" aria-label="已完成 ${completedInChapter} / ${entries.length} 关">${completedInChapter}/${entries.length}</span>`;
    section.append(summary);

    const chapterLevels = document.createElement("div");
    chapterLevels.className = "chapter-levels";
    entries.forEach(({ level, index }) => {
      const locked = index > 0 && !state.completed.has(state.levels[index - 1].id);
      const item = document.createElement("button");
      item.type = "button";
      item.className = `level-item${index === state.current ? " active" : ""}`;
      item.disabled = locked || state.isRunning;
      if (index === state.current) item.setAttribute("aria-current", "step");
      item.innerHTML = `<span class="level-num">${level.number}</span><span><span class="level-name">${level.title}</span><span class="level-topic">${level.topic}</span></span><span class="level-check">${state.completed.has(level.id) ? "✓" : locked ? "·" : "↗"}</span>`;
      item.addEventListener("click", () => selectLevel(index));
      chapterLevels.append(item);
    });
    section.append(chapterLevels);
    els.levelList.append(section);
  });
  updateProgress();
}

function focusWorkbench() {
  els.levelTitle.focus({ preventScroll: true });
  els.levelTitle.closest(".workbench").scrollIntoView({
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    block: "start",
  });
}

function selectLevel(index) {
  if (state.isRunning || !state.levels[index]) return;
  if (index !== state.current) {
    state.current = index;
    renderLevel();
  }
  focusWorkbench();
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
  els.nextButton.hidden = true;
}

function renderLevel() {
  const level = currentLevel();
  if (!level) return;
  const chapters = [...new Set(state.levels.map((item) => item.chapter))];
  const chapterIndex = chapters.indexOf(level.chapter) + 1;
  els.chapterLabel.textContent = `第 ${chapterIndex} 展厅 · ${level.chapter.replace(/^\d+\s+/, "")}`;
  els.levelNumber.textContent = `SPECIMEN ${level.number}`;
  els.levelDifficulty.textContent = level.difficulty;
  els.levelTitle.textContent = level.title;
  els.levelSubtitle.textContent = level.subtitle;
  els.sourceLink.href = level.source;
  els.fileLabel.textContent = level.file;
  els.levelPrompt.textContent = level.prompt;
  els.codeEditor.value = level.starter;
  els.editorStatus.textContent = "可以动手了";
  state.hintShown = false;
  els.hintButton.setAttribute("aria-expanded", "false");
  els.hintCopy.textContent = level.hint;
  els.hintCopy.hidden = true;
  updateLineNumbers();
  resetResult();
  renderLevelList();
}

function createWorker() {
  if (state.worker) state.worker.terminate();
  clearTimeout(state.loadTimeoutId);
  state.engineReady = false;
  const worker = new Worker(releaseUrl("./worker.js"), { type: "module" });
  state.worker = worker;
  worker.addEventListener("message", (event) => {
    if (state.worker === worker) handleWorkerMessage(event);
  });
  worker.addEventListener("error", () => {
    if (state.worker === worker) failEngine("实验引擎没有加载成功，请检查网络后重试。");
  });
  setEngineStatus("loading", "引擎加载中");
  state.worker.postMessage({ type: "init" });
  state.loadTimeoutId = setTimeout(() => {
    if (!state.engineReady) failEngine("实验引擎加载时间过长，请检查网络后重试。");
  }, 30000);
}

function failEngine(message) {
  clearTimeout(state.loadTimeoutId);
  clearTimeout(state.timeoutId);
  if (state.worker) state.worker.terminate();
  state.worker = null;
  state.engineReady = false;
  state.isRunning = false;
  state.activeRun = null;
  state.pendingRun = null;
  setEngineStatus("error", "引擎加载失败");
  els.editorStatus.textContent = "引擎加载失败 · 可重试";
  els.runButton.disabled = false;
  els.resetButton.disabled = false;
  renderLevelList();
  showToast(message);
}

function restartWorker() {
  clearTimeout(state.timeoutId);
  createWorker();
}

function handleWorkerMessage(event) {
  const message = event.data || {};
  if (message.type === "ready") {
    clearTimeout(state.loadTimeoutId);
    state.engineReady = true;
    setEngineStatus("ready", "引擎已就绪");
    if (state.pendingRun) {
      const pending = state.pendingRun;
      state.pendingRun = null;
      sendRun(pending);
    } else if (els.resultPanel.dataset.state === "timeout") {
      els.resultScore.textContent = "可以重试";
      els.editorStatus.textContent = "超时 · 引擎已重启";
    }
    return;
  }
  if (message.type === "engine-error") {
    if (message.requestId && message.requestId !== state.requestId) return;
    failEngine("引擎启动失败，可以点击运行按钮重试。");
    return;
  }
  if (message.type === "result") {
    if (message.requestId !== state.requestId || !state.activeRun) return;
    clearTimeout(state.timeoutId);
    const activeRun = state.activeRun;
    state.isRunning = false;
    state.activeRun = null;
    els.runButton.disabled = false;
    els.resetButton.disabled = false;
    setEngineStatus("ready", "引擎已就绪");
    showResult(message, activeRun);
    renderLevelList();
  }
}

function showResult(message, run) {
  if (message.passed) {
    const level = state.levels[run.levelIndex];
    const wasCompleted = state.completed.has(level.id);
    const next = state.levels[run.levelIndex + 1];
    state.completed.add(level.id);
    state.best = Math.max(state.best, level.points);
    saveProgress();
    els.resultPanel.dataset.state = "pass";
    els.resultIcon.textContent = "✓";
    els.resultTitle.textContent = wasCompleted ? "标本再次通过" : "测试全部通过，标本复原";
    els.resultMessage.textContent = !next
      ? "所有标本都已复原。你可以从目录回看任何一关。"
      : wasCompleted ? "你已经掌握了这件标本。" : "下一件标本已解锁，读完馆长笔记就可以继续。";
    els.resultScore.textContent = `+${level.points} pts`;
    els.resultOutput.hidden = !message.output;
    els.resultOutput.textContent = message.output;
    els.insightCopy.textContent = level.explanation;
    els.insightPanel.hidden = false;
    els.nextButton.hidden = !next;
    els.editorStatus.textContent = "已通过 · 可以继续观察";
    return;
  }
  els.resultPanel.dataset.state = "fail";
  els.resultIcon.textContent = "×";
  els.resultTitle.textContent = {
    assertion: "测试还没通过",
    syntax: "代码有语法错误",
    runtime: "代码运行出错",
  }[message.errorKind] || "实验未通过";
  els.resultMessage.textContent = message.errorKind === "assertion"
    ? "查看下方这条断言，试着比较预期结果和实际结果。"
    : "查看下方报错和位置，修改代码后再试一次。";
  els.resultScore.textContent = "再试一次";
  els.resultOutput.hidden = !(message.error || message.output);
  els.resultOutput.textContent = [message.error, message.output].filter(Boolean).join("\n\n");
  els.editorStatus.textContent = "未通过 · 继续观察";
}

function runLevel() {
  const level = currentLevel();
  if (!level || els.runButton.disabled) return;
  resetResult();
  els.runButton.disabled = true;
  els.resetButton.disabled = true;
  state.isRunning = true;
  const pending = { code: els.codeEditor.value, test: level.test, levelIndex: state.current };
  renderLevelList();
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
  state.pendingRun = null;
  state.activeRun = pending;
  state.isRunning = true;
  state.requestId += 1;
  const requestId = state.requestId;
  setEngineStatus("loading", "正在运行");
  els.editorStatus.textContent = "实验进行中…";
  state.worker.postMessage({ type: "run", requestId, code: pending.code, test: pending.test });
  clearTimeout(state.timeoutId);
  state.timeoutId = setTimeout(() => {
    if (state.requestId !== requestId || !state.isRunning) return;
    state.isRunning = false;
    state.activeRun = null;
    state.pendingRun = null;
    els.runButton.disabled = false;
    els.resetButton.disabled = false;
    els.resultPanel.dataset.state = "timeout";
    els.resultIcon.textContent = "×";
    els.resultTitle.textContent = "实验超时";
    els.resultMessage.textContent = "运行超过 2 秒。可能有一个循环还没有停下来。";
    els.resultScore.textContent = "引擎正在重启";
    els.editorStatus.textContent = "超时 · 正在重启引擎";
    restartWorker();
    renderLevelList();
  }, 2000);
}

function showHint() {
  if (!currentLevel()) return;
  state.hintShown = !state.hintShown;
  els.hintButton.setAttribute("aria-expanded", String(state.hintShown));
  els.hintCopy.hidden = !state.hintShown;
}

async function loadLevels() {
  try {
    const response = await fetch(releaseUrl("./data/levels.json"));
    if (!response.ok) throw new Error("level data unavailable");
    state.levels = await response.json();
    const validIds = new Set(state.levels.map((level) => level.id));
    state.completed = new Set([...state.completed].filter((id) => validIds.has(id)));
    const firstIncompleteIndex = state.levels.findIndex((level) => !state.completed.has(level.id));
    state.current = firstIncompleteIndex === -1 ? Math.max(0, state.levels.length - 1) : firstIncompleteIndex;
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
els.startButton.addEventListener("click", focusWorkbench);
els.nextButton.addEventListener("click", () => selectLevel(state.current + 1));
els.wechatToggle.addEventListener("click", () => {
  els.wechatMenu.classList.toggle("open");
  updateWechatExpanded();
});
function updateWechatExpanded() {
  const canHover = matchMedia("(hover: hover)").matches;
  const isOpen = els.wechatMenu.classList.contains("open")
    || (canHover && (els.wechatMenu.matches(":hover") || els.wechatMenu.contains(document.activeElement)));
  els.wechatToggle.setAttribute("aria-expanded", String(isOpen));
}
els.wechatMenu.addEventListener("pointerenter", updateWechatExpanded);
els.wechatMenu.addEventListener("pointerleave", updateWechatExpanded);
els.wechatMenu.addEventListener("focusin", updateWechatExpanded);
els.wechatMenu.addEventListener("focusout", () => setTimeout(updateWechatExpanded, 0));
document.addEventListener("pointerdown", (event) => {
  if (!els.wechatMenu.contains(event.target)) {
    els.wechatMenu.classList.remove("open");
    if (els.wechatMenu.contains(document.activeElement)) els.wechatToggle.blur();
    setTimeout(updateWechatExpanded, 0);
  }
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && els.wechatMenu.classList.contains("open")) {
    els.wechatMenu.classList.remove("open");
    els.wechatToggle.blur();
    updateWechatExpanded();
  }
});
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

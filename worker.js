import { loadPyodide } from "https://cdn.jsdelivr.net/pyodide/v314.0.8/full/pyodide.mjs";

const INDEX_URL = "https://cdn.jsdelivr.net/pyodide/v314.0.8/full/";
let pyodide = null;
let loading = null;

async function getRuntime() {
  if (pyodide) return pyodide;
  if (!loading) {
    loading = loadPyodide({ indexURL: INDEX_URL }).then((runtime) => {
      pyodide = runtime;
      return runtime;
    });
  }
  return loading;
}

async function runWithLimit(code, test, requestId) {
  const runtime = await getRuntime();
  const output = [];
  runtime.setStdout({ batched: (message) => output.push(message) });
  const source = `${code}\n\n# Museum test suite\n${test}\nprint("__MUSEUM_PASS__")`;
  const timeout = new Promise((_, reject) => {
    setTimeout(() => reject(new Error("TIMEOUT")), 2000);
  });

  try {
    await Promise.race([runtime.runPythonAsync(source), timeout]);
    self.postMessage({ type: "result", requestId, passed: true, output: output.join("\n") });
  } catch (error) {
    const isTimeout = error?.message === "TIMEOUT";
    self.postMessage({
      type: "result",
      requestId,
      passed: false,
      timedOut: isTimeout,
      output: output.join("\n"),
      error: isTimeout ? "运行超过 2 秒。可能有一个循环还没有停下来。" : String(error?.message || error)
    });
  }
}

self.addEventListener("message", async (event) => {
  const message = event.data || {};
  if (message.type === "init") {
    try {
      await getRuntime();
      self.postMessage({ type: "ready" });
    } catch (error) {
      self.postMessage({ type: "engine-error", error: String(error?.message || error) });
    }
    return;
  }
  if (message.type === "run") {
    try {
      await runWithLimit(message.code || "", message.test || "", message.requestId);
    } catch (error) {
      self.postMessage({ type: "engine-error", requestId: message.requestId, error: String(error?.message || error) });
    }
  }
});

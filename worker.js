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

async function runExperiment(code, test, requestId) {
  const runtime = await getRuntime();
  const output = [];
  let remaining = 6000;
  const capture = (message) => {
    if (remaining <= 0) return;
    output.push(message.slice(0, remaining));
    remaining -= message.length + 1;
    if (remaining <= 0) output.push("…");
  };
  runtime.setStdout({ batched: capture });
  runtime.setStderr({ batched: capture });
  const globals = runtime.toPy(new Map());
  let testing = false;

  try {
    await runtime.runPythonAsync(`${code}\npass`, { globals, filename: "specimen.py" });
    testing = true;
    await runtime.runPythonAsync(`${test}\npass`, { globals, filename: "museum_tests.py" });
    self.postMessage({ type: "result", requestId, passed: true, output: output.join("\n") });
  } catch (error) {
    const trace = String(error?.message || error).trimEnd();
    const reportStart = trace.search(/  File "(?:specimen|museum_tests)\.py"/);
    const kind = error?.type || trace.split("\n").at(-1).split(":")[0];
    const assertion = testing && kind === "AssertionError";
    const testLine = assertion ? Number(/File "museum_tests\.py", line (\d+)/.exec(trace)?.[1]) : 0;
    const failedCheck = testLine ? test.split("\n")[testLine - 1]?.trim() : "";
    self.postMessage({
      type: "result",
      requestId,
      passed: false,
      output: output.join("\n"),
      errorKind: assertion ? "assertion" : ["SyntaxError", "IndentationError", "TabError"].includes(kind) ? "syntax" : "runtime",
      error: (failedCheck ? failedCheck + "\n" : "") + trace.slice(Math.max(0, reportStart)).slice(-6000),
    });
  } finally {
    globals.destroy();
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
      await runExperiment(message.code || "", message.test || "", message.requestId);
    } catch (error) {
      self.postMessage({ type: "engine-error", requestId: message.requestId, error: String(error?.message || error) });
    }
  }
});

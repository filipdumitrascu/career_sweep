// Runs user Python in Pyodide off the main thread; the page terminates this worker on timeout.
importScripts("https://cdn.jsdelivr.net/pyodide/v0.27.2/full/pyodide.js");

const ready = (async () => {
  const py = await loadPyodide();
  py.runPython(await (await fetch("/tracer.py")).text());
  postMessage({ ready: true });
  return py;
})();

// { code } -> { trace }
onmessage = async ({ data }) => {
  try {
    const py = await ready;
    postMessage({ trace: JSON.parse(py.globals.get("run")(data.code)) });
  } catch (err) {
    postMessage({ trace: { steps: [], out: "", error: { msg: String(err), line: null } } });
  }
};

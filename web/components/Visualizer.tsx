"use client";

import Editor, { type OnMount } from "@monaco-editor/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Viz, { RecursionTree } from "@/components/Viz";
import { buildView, callId, context, focus, recursion, type Step, type Trace } from "@/lib/structures";

const RUN_TIMEOUT_MS = 15000;
const NO_STEPS: Step[] = [];
const SPEEDS = [0.25, 0.5, 1, 1.5, 2, 2.5, 3]; // steps per second; faster is hard to follow

type Ed = Parameters<OnMount>[0];

/** A drag handle (mouse, touch or arrow keys) that resizes the panel whose size `get` reads; `invert` when dragging toward the panel shrinks it. */
function Splitter({ axis, get, set, min, max, invert, label }: {
  axis: "x" | "y"; get: () => number; set: (px: number) => void; min: number; max: () => number; invert?: boolean; label: string;
}) {
  const start = useRef<{ pos: number; size: number } | null>(null);
  const sign = invert ? -1 : 1;
  const pos = (e: React.PointerEvent) => (axis === "x" ? e.clientX : e.clientY);
  const resize = (px: number) => set(Math.round(Math.max(min, Math.min(max(), px))));
  return (
    <div
      className={`splitter ${axis}`}
      role="separator"
      aria-orientation={axis === "x" ? "vertical" : "horizontal"}
      aria-label={label}
      tabIndex={0}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); start.current = { pos: pos(e), size: get() }; }}
      onPointerMove={(e) => { if (start.current) resize(start.current.size + sign * (pos(e) - start.current.pos)); }}
      onPointerUp={() => { start.current = null; }}
      onKeyDown={(e) => {
        const d = { ArrowLeft: -20, ArrowUp: -20, ArrowRight: 20, ArrowDown: 20 }[e.key];
        if (d) { e.preventDefault(); resize(get() + sign * d); }
      }}
    />
  );
}

/** Editor + step-through visualizer. */
export default function Visualizer() {
  const [code, setCode] = useState("");
  const [trace, setTrace] = useState<Trace | null>(null);
  const [idx, setIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(2); // index into SPEEDS
  const [status, setStatus] = useState<"loading" | "ready" | "running">("loading");
  const worker = useRef<Worker | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const editor = useRef<Ed | null>(null);
  const deco = useRef<ReturnType<Ed["createDecorationsCollection"]> | null>(null);
  const left = useRef<HTMLDivElement>(null);
  const out = useRef<HTMLPreElement>(null);
  const [leftW, setLeftW] = useState<number>(); // px, once dragged
  const [consoleH, setConsoleH] = useState<number>();

  const spawn = useCallback(() => {
    worker.current?.terminate();
    const w = new Worker("/py-worker.js");
    w.onmessage = (e) => {
      if (e.data.ready) return setStatus("ready");
      clearTimeout(timer.current);
      setTrace(e.data.trace);
      setIdx(0);
      setStatus("ready");
    };
    worker.current = w;
  }, []); // callers set status "loading" (it already is on the first spawn)

  // Next.js hides (doesn't unmount) a page you leave, and this cleanup runs then. Monaco can't come back from that,
  // so the next show gets a new editor (code kept), a fresh worker and a fresh run.
  const [editorKey, setEditorKey] = useState(0);
  useEffect(() => {
    spawn();
    return () => {
      worker.current?.terminate();
      clearTimeout(timer.current);
      setStatus("loading");
      setPlaying(false);
      setTrace(null);
      setEditorKey((k) => k + 1);
    };
  }, [spawn]);

  const send = (msg: object, onTimeout: (msg: string) => void) => {
    setPlaying(false);
    setStatus("running");
    worker.current!.postMessage(msg);
    timer.current = window.setTimeout(() => {
      spawn(); // the only way to stop a runaway builtin call is to kill the worker
      setStatus("loading");
      onTimeout(`Timed out after ${RUN_TIMEOUT_MS / 1000}s`);
    }, RUN_TIMEOUT_MS);
  };

  const run = () => send({ code }, (msg) => setTrace({ steps: [], out: "", error: { msg, line: null } }));

  const reset = () => {
    setPlaying(false);
    if (status === "running") {
      clearTimeout(timer.current);
      spawn(); // kill the busy worker; Python reloads in the background
      setStatus("loading");
    }
    setTrace(null);
    setIdx(0);
  };

  const steps = trace?.steps ?? NO_STEPS;
  const last = steps.length - 1;
  const step = steps[idx];
  const ctx = useMemo(() => (trace ? context(trace) : null), [trace]);
  const rt = useMemo(() => (trace ? recursion(trace) : null), [trace]);
  // recursive functions: only their newest call gets a box; the recursion tree shows the others
  const frames = useMemo(() => {
    if (!step || !ctx || !rt) return [];
    const prev = steps[idx - 1];
    return buildView(focus(step, rt.rec), prev && focus(prev, rt.rec), ctx).map((f) => {
      const level = step.stack.filter((g) => g.name === f.name).length;
      return rt.rec.has(f.name) && level > 1 ? { ...f, level } : f;
    });
  }, [step, steps, idx, ctx, rt]);
  const openCalls = rt && step ? step.stack.filter((f) => rt.rec.has(f.name)).map(callId) : [];
  const go = useCallback((i: number) => setIdx(Math.max(0, Math.min(last, i))), [last]);

  useEffect(() => {
    if (!playing || idx >= last) return;
    const t = setTimeout(() => { setIdx(idx + 1); if (idx + 1 >= last) setPlaying(false); }, 1000 / SPEEDS[speed]);
    return () => clearTimeout(t);
  }, [playing, idx, last, speed]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest?.(".monaco-editor, select, input, .splitter")) return;
      if (e.key === "ArrowRight") go(idx + 1);
      if (e.key === "ArrowLeft") go(idx - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, idx]);

  useEffect(() => {
    const lines = editor.current?.getModel()?.getLineCount() ?? Infinity;
    const line = (n: number, className: string) => ({
      range: { startLineNumber: n, startColumn: 1, endLineNumber: n, endColumn: 1 },
      options: { isWholeLine: true, className },
    });
    const d = [];
    const prevLine = steps[idx - 1]?.line;
    if (prevLine && prevLine !== step?.line && prevLine <= lines) d.push(line(prevLine, "line-prev"));
    if (step && step.line <= lines) d.push(line(step.line, "line-cur"));
    if (trace?.error?.line && trace.error.line <= lines && (idx === last || !step)) d.push(line(trace.error.line, "line-err"));
    deco.current?.set(d);
    if (step && step.line <= lines) editor.current?.revealLineInCenterIfOutsideViewport(step.line);
  }, [trace, step, steps, idx, last]);

  const printed = step ? step.out : trace?.out ?? "";
  const atEnd = !step || idx === last;
  const busy = status !== "ready";

  return (
    <main
      className="app"
      style={{ "--left": leftW && `${leftW}px`, "--console": consoleH && `${consoleH}px` } as React.CSSProperties}
    >
      <div className="left" ref={left}>
        <Splitter axis="x" label="Resize code and visualization" get={() => left.current!.offsetWidth} set={setLeftW} min={340} max={() => window.innerWidth - 320} />
        <header>
          <select aria-label="Language" defaultValue="python"><option value="python">Python</option></select>
          {trace && <span className="mode" title="Type in the editor or press Edit to change the code">● Visualizing</span>}
          <button onClick={() => { setCode(""); setTrace(null); }} disabled={!code} title="Empty the editor (Ctrl+Z undoes it)">Clear</button>
          <button className="primary visualize" onClick={run} disabled={busy}>
            {status === "loading" ? "Loading Python…" : status === "running" ? "Running…" : "Visualize ▶"}
          </button>
        </header>
        <div className={trace ? "editor visualizing" : "editor"}>
          <Editor
            key={editorKey}
            language="python"
            theme="vs-dark"
            value={code}
            onChange={(v) => { setCode(v ?? ""); setTrace(null); }}
            onMount={(ed) => { editor.current = ed; deco.current = ed.createDecorationsCollection(); }}
            options={{ minimap: { enabled: false }, fontSize: 14, scrollBeyondLastLine: false, glyphMargin: false }}
          />
        </div>
        <Splitter axis="y" invert label="Resize code and console" get={() => out.current!.offsetHeight} set={setConsoleH} min={60} max={() => left.current!.clientHeight - 360} />
        <div className="controls">
          <button onClick={() => go(0)} disabled={!idx} aria-label="First step">⏮</button>
          <button onClick={() => go(idx - 1)} disabled={!idx} aria-label="Previous step">◀ Prev</button>
          <button className="play" onClick={() => setPlaying(!playing && idx < last)} disabled={!steps.length} aria-label={playing ? "Pause" : "Play"}>{playing ? "⏸ Pause" : "▶ Play"}</button>
          <button onClick={() => go(idx + 1)} disabled={idx >= last} aria-label="Next step">Next ▶</button>
          <button onClick={() => go(last)} disabled={idx >= last} aria-label="Last step">⏭</button>
          <button onClick={reset} disabled={!trace && status !== "running"} title="Stop visualizing and go back to editing">✎ Edit</button>
          <label className="speed muted">
            Speed
            <input type="range" min={0} max={SPEEDS.length - 1} value={speed} onChange={(e) => setSpeed(+e.target.value)} aria-label="Play speed (steps per second)" />
            <span className="speed-val">{SPEEDS[speed]}×</span>
          </label>
        </div>
        <div className="scrub">
          <input type="range" min={0} max={Math.max(0, last)} value={idx} onChange={(e) => go(+e.target.value)} disabled={!steps.length} aria-label="Step" />
          <span className="muted step-n">{step ? `Step ${idx + 1} / ${steps.length}` : "—"}</span>
        </div>
        <h2 className="console-title">Console</h2>
        <pre className="out" aria-label="Console" ref={out}>
          {printed}
          {trace?.error && atEnd && <span className="err">{trace.error.msg}</span>}
        </pre>
      </div>
      <div className="right">
        {trace?.error && (
          <div className="run-error" role="alert">
            <strong>{trace.error.line ? `This run stops on line ${trace.error.line}` : "This run stops with an error"}</strong>
            <span>{trace.error.msg}</span>
            {idx < last && <button onClick={() => go(last)}>Jump to that step ⏭</button>}
          </div>
        )}
        {rt && step && <RecursionTree calls={rt.calls} step={idx} open={openCalls} />}
        {frames.length ? <Viz frames={frames} /> : (
          <p className="muted hint">Paste your Python code on the left and press Visualize. Use ← / → to step.</p>
        )}
      </div>
    </main>
  );
}

// Turns a raw trace step (frames + heap) into drawable structures. Pure: no React here.
// Detection uses the data's shape plus hints read from the code's syntax (analyze() in public/tracer.py),
// never variable, field or class names — except as a last resort for a lone node with no links yet.

export type Val = null | boolean | number | string | { r: number } | { fn: string } | { p: string };
export type HeapObj =
  | { t: "list"; v: Val[]; h?: 1 } // h: the list was passed to heapq
  | { t: "tuple" | "deque" | "set"; v: Val[] }
  | { t: "dict"; c: string; v: [Val, Val][] }
  | { t: "obj"; c: string; v: Record<string, Val> }
  | { t: "other"; v: string };
type Obj = Extract<HeapObj, { t: "obj" }>;
export type Heap = Record<string, HeapObj>;
export type Frame = {
  name: string; n: number; locals: Record<string, Val>; ret?: Val;
  args?: string[]; // parameter names, on call steps
  iters?: [number, number, string][]; // loop iterators: [list/tuple ref, index of the current item, pointer label]
};
export type Step = { line: number; event: string; stack: Frame[]; heap: Heap; out: string };
export type Hints = {
  ptr: [string, string, string][]; // [scope (frame name), container, index var]
  cell: [string, string, string, string][]; // [scope, container, row var, col var]
  adj: string[];
  dsu: string[];
  idx: string[];
  itree: Record<string, number>;
  heap: string[];
};
export type Trace = { steps: Step[]; error: { msg: string; line: number | null } | null; out: string; hints?: Hints | null };

export type TNode = { id: string; label: string; kids: (TNode | null)[]; fill?: boolean };
type Edge = [string, string, string?]; // from, to, weight
export type Viz =
  | { kind: "prim"; text: string }
  | { kind: "array"; items: string[]; tag: string }
  | { kind: "matrix"; rows: string[][] }
  | { kind: "heap"; items: string[]; root: number; tag: string } // array + implicit binary tree view
  | { kind: "dsu"; items: string[]; parent: number[] }
  | { kind: "map"; entries: [string, string][]; tag: string }
  | { kind: "linked"; nodes: { id: string; label: string }[]; cycleTo: number | null; both: boolean }
  | { kind: "tree"; root: TNode; binary: boolean }
  | { kind: "graph"; nodes: { id: string; label: string }[]; edges: Edge[]; byRef: boolean }
  | { kind: "obj"; cls: string; fields: Entry[] };

// A variable either gets drawn, or (if it points into something already drawn) becomes an alias.
export type Entry = {
  name: string;
  changed: boolean;
  viz?: Viz;
  ids?: Set<number>; // heap ids this drawing covers
  alias?: string;
  marks?: Record<string, string[]>; // cell/node key -> pointer names shown on it
  filled?: string[]; // node / cell keys to fill (visited sets)
};
export type FrameView = { name: string; level?: number; entries: Entry[]; ret?: string }; // level: 1-based, only for recursive calls

// Which fields of a class link to the same class: single refs (next, left/right) or collections (children, neighbors).
// graph: at some step a node had two incoming links, so it is drawn as a graph even while still tree-shaped.
type Shape = { single: string[]; coll: string[]; dbl: boolean; graph?: boolean };
export type Ctx = {
  shapes: Record<string, Shape>;
  ptr: Map<string, Set<string>>; // "scope\0container" -> index vars
  cell: [string, string, string, string][];
  adj: Set<string>;
  dsu: Set<string>;
  idx: Set<string>;
  itree: Record<string, number>;
  heap: Set<string>;
};

const MAX_NODES = 120;

export const isRef = (v: Val): v is { r: number } => typeof v === "object" && v !== null && "r" in v;
const isPrim = (v: Val) => !isRef(v);

export function fmt(v: Val, heap: Heap = {}, depth = 2): string {
  if (v === null) return "None";
  if (typeof v === "boolean") return v ? "True" : "False";
  if (typeof v === "string") return JSON.stringify(v);
  if (typeof v === "number") return String(v);
  if ("fn" in v) return `ƒ ${v.fn}`;
  if ("p" in v) return v.p;
  const o = heap[v.r];
  if (!o || depth === 0) return "…";
  const f = (x: Val) => fmt(x, heap, depth - 1);
  switch (o.t) {
    case "list": return `[${o.v.map(f).join(", ")}]`;
    case "tuple": return `(${o.v.map(f).join(", ")})`;
    case "deque": return `deque([${o.v.map(f).join(", ")}])`;
    case "set": return o.v.length ? `{${o.v.map(f).join(", ")}}` : "set()";
    case "dict": return `{${o.v.map(([k, x]) => `${f(k)}: ${f(x)}`).join(", ")}}`;
    case "obj": return `${o.c}(${Object.entries(o.v).map(([k, x]) => `${k}=${f(x)}`).join(", ")})`;
    default: return o.v;
  }
}

const seq = (o?: HeapObj): Val[] | null =>
  o && (o.t === "list" || o.t === "tuple" || o.t === "deque" || o.t === "set") ? o.v : null;
const obj = (heap: Heap, v: Val) => {
  const o = isRef(v) ? heap[v.r] : undefined;
  return o?.t === "obj" ? o : undefined;
};
const values = (o?: HeapObj): Val[] => (o?.t === "dict" ? o.v.map(([, y]) => y) : seq(o) ?? []);
const bare = (s: string) => s.replace(/^"(.*)"$/, "$1");

// Learn every class's link fields from all steps, so a node class can be called anything.
export function context(trace: Trace): Ctx {
  const h: Hints = trace.hints ?? { ptr: [], cell: [], adj: [], dsu: [], idx: [], itree: {}, heap: [] };
  const ptr = new Map<string, Set<string>>();
  for (const [sc, k, x] of h.ptr) (ptr.get(`${sc}\0${k}`) ?? ptr.set(`${sc}\0${k}`, new Set()).get(`${sc}\0${k}`)!).add(x);
  const shapes: Record<string, Shape> = {}, order: Record<string, string[]> = {};
  for (const { heap } of trace.steps) {
    const incoming = new Map<number, number>();
    for (const [id, o] of Object.entries(heap)) {
      if (o.t !== "obj") continue;
      for (const x of Object.values(o.v).flatMap((x) => [x, ...(isRef(x) && heap[x.r]?.t !== "obj" ? values(heap[x.r]) : [])])) {
        if (isRef(x) && obj(heap, x)?.c === o.c && x.r !== +id) incoming.set(x.r, (incoming.get(x.r) ?? 0) + 1);
      }
    }
    for (const [r, n] of incoming) if (n > 1 && heap[r].t === "obj") (shapes[(heap[r] as Obj).c] ??= { single: [], coll: [], dbl: false }).graph = true;
    for (const [id, o] of Object.entries(heap)) {
      if (o.t !== "obj") continue;
      const s = (shapes[o.c] ??= { single: [], coll: [], dbl: false });
      if (Object.keys(o.v).length > (order[o.c]?.length ?? 0)) order[o.c] = Object.keys(o.v);
      for (const [f, x] of Object.entries(o.v)) {
        const t = isRef(x) ? heap[x.r] : undefined;
        if (t?.t === "obj" && t.c === o.c) {
          if (!s.single.includes(f)) s.single.push(f);
          // x.f.g is x again -> doubly linked (prev/next), not a tree
          if (Object.entries(t.v).some(([g, y]) => g !== f && isRef(y) && y.r === +id)) s.dbl = true;
        } else if (t && t.t !== "obj" && values(t).some((y) => obj(heap, y)?.c === o.c) && !s.coll.includes(f)) {
          s.coll.push(f);
        }
      }
    }
  }
  for (const [c, s] of Object.entries(shapes)) s.single.sort((a, b) => order[c].indexOf(a) - order[c].indexOf(b));
  return { shapes, ptr, cell: h.cell, adj: new Set(h.adj), dsu: new Set(h.dsu), idx: new Set(h.idx), itree: h.itree, heap: new Set(h.heap) };
}

function shapeOf(o: Obj, ctx: Ctx): Shape | null {
  const s = ctx.shapes[o.c];
  if (s && (s.single.length || s.coll.length)) return s;
  // shortcut: a lone node has no links to learn from yet, so fall back to the usual field names
  const single = ["left", "right"].filter((f) => f in o.v);
  if (!single.length && "next" in o.v) single.push("next");
  const coll = ["children", "neighbors"].filter((f) => f in o.v);
  return single.length || coll.length ? { single, coll, dbl: false } : null;
}

// Node label: its first non-bool primitive field (val, key, data...), whatever it is called.
const nodeLabel = (o: Obj, heap: Heap) => {
  const x = Object.values(o.v).find((y) => y !== null && typeof y !== "boolean" && isPrim(y) && !(typeof y === "object" && "fn" in y));
  return x === undefined ? "" : bare(fmt(x, heap, 1));
};

// Linked neighbors of a node, with an edge label for dict children (trie letters).
function linksOf(o: Obj, heap: Heap, s: Shape, ids: Set<number>): [Val, string][] {
  const out: [Val, string][] = s.single.map((f) => [o.v[f], ""]);
  for (const f of s.coll) {
    const x = o.v[f], c = isRef(x) ? heap[x.r] : undefined;
    if (!c || !isRef(x)) continue;
    ids.add(x.r);
    if (c.t === "dict") c.v.forEach(([k, y]) => out.push([y, bare(fmt(k, heap, 0))]));
    else values(c).forEach((y) => out.push([y, ""]));
  }
  return out;
}

function reachesTwice(v: Val, heap: Heap, s: Shape): boolean {
  const seen = new Set<number>(), queue = [v];
  while (queue.length && seen.size < MAX_NODES) {
    const x = queue.shift()!, o = obj(heap, x);
    if (!o || !isRef(x)) continue;
    if (seen.has(x.r)) return true;
    seen.add(x.r);
    linksOf(o, heap, s, new Set()).forEach(([y]) => queue.push(y));
  }
  return false;
}

function tree(v: Val, heap: Heap, s: Shape, ids: Set<number>, binary: boolean, edge = ""): TNode | null {
  const o = obj(heap, v);
  if (!o || !isRef(v) || ids.has(v.r) || ids.size >= MAX_NODES) return null;
  ids.add(v.r);
  const kids = linksOf(o, heap, s, ids).map(([y, e]) => tree(y, heap, s, ids, binary, e));
  return {
    id: String(v.r),
    label: nodeLabel(o, heap) || edge || "•",
    kids: binary ? kids : kids.filter((k) => k),
    fill: Object.values(o.v).includes(true), // e.g. a trie node marking the end of a word
  };
}

function nodeViz(v: { r: number }, o: Obj, heap: Heap, s: Shape, ids: Set<number>): Viz {
  ids.clear();
  if (!s.dbl && (s.coll.length || s.single.length >= 2)) {
    if (!s.graph && !reachesTwice(v, heap, s)) {
      const binary = !s.coll.length && s.single.length === 2;
      return { kind: "tree", root: tree(v, heap, s, ids, binary)!, binary };
    }
    const nodes: { id: string; label: string }[] = [], edges: Edge[] = [], queue: Val[] = [v];
    while (queue.length && nodes.length < MAX_NODES) {
      const x = queue.shift()!, n = obj(heap, x);
      if (!n || !isRef(x) || nodes.some((m) => m.id === String(x.r))) continue;
      ids.add(x.r);
      nodes.push({ id: String(x.r), label: nodeLabel(n, heap) });
      for (const [y] of linksOf(n, heap, s, ids)) if (isRef(y) && obj(heap, y)) { edges.push([String(x.r), String(y.r)]); queue.push(y); }
    }
    return { kind: "graph", nodes, edges, byRef: true };
  }
  // linked list; for prev/next follow whichever field runs longest from here
  const chain = (f: string) => {
    const nodes: { id: string; label: string }[] = [];
    let cur: Val = v, cycleTo: number | null = null;
    for (let n = obj(heap, cur); n && isRef(cur) && nodes.length < MAX_NODES; cur = n.v[f], n = obj(heap, cur)) {
      const at = nodes.findIndex((x) => x.id === String((cur as { r: number }).r));
      if (at >= 0) { cycleTo = at; break; }
      nodes.push({ id: String(cur.r), label: nodeLabel(n, heap) });
    }
    return { nodes, cycleTo };
  };
  const best = s.single.map(chain).sort((a, b) => b.nodes.length - a.nodes.length)[0] ?? chain("");
  best.nodes.forEach((n) => ids.add(+n.id));
  return { kind: "linked", ...best, both: s.dbl };
}

// A neighbor entry: a node id, or a (node, weight...) tuple.
function edgeTo(x: Val, heap: Heap): [string, string?] | null {
  if (!isRef(x)) return [fmt(x)];
  const t = heap[x.r];
  if (t?.t === "tuple" && t.v.length >= 2 && isPrim(t.v[0])) return [fmt(t.v[0]), t.v.slice(1).map((y) => fmt(y, heap, 1)).join(", ")];
  return null;
}

// Returns the drawing plus every heap id it covers (used to dedupe aliases).
// `name` is the container's name in the code (variable or field), used to look up syntax hints.
export function describe(name: string, v: Val, heap: Heap, ctx: Ctx, depth = 0): { viz: Viz; ids: Set<number> } {
  const ids = new Set<number>();
  const prim = (): { viz: Viz; ids: Set<number> } => ({ viz: { kind: "prim", text: fmt(v, heap) }, ids });
  if (typeof v === "string" && v.length > 1 && v.length <= MAX_NODES && ctx.idx.has(name))
    return { viz: { kind: "array", items: [...v], tag: "str" }, ids }; // the code indexes it: draw the characters
  if (!isRef(v) || !heap[v.r]) return prim();
  ids.add(v.r);
  const o = heap[v.r];
  const label = (x: Val) => fmt(x, heap, 1);

  if (o.t === "list" && (o.h || ctx.heap.has(name))) return { viz: { kind: "heap", items: o.v.map(label), root: 0, tag: "heap" }, ids };

  const items = seq(o);
  if (items) {
    const rows = items.map((x) => (isRef(x) ? seq(heap[x.r]) : null));
    if (o.t === "list" && items.length && rows.every((r) => r)) {
      const ids2 = items.map((x) => (x as { r: number }).r);
      if (ctx.adj.has(name)) {
        const edges = rows.flatMap((r, i) => r!.map((x) => edgeTo(x, heap)).map((e) => (e ? [String(i), e[0], e[1]] as Edge : null)));
        if (edges.every((e) => e && +e[1] >= 0 && +e[1] < items.length)) {
          ids2.forEach((r) => ids.add(r));
          const nodes = items.map((_, i) => ({ id: String(i), label: String(i) }));
          return { viz: { kind: "graph", nodes, edges: edges as Edge[], byRef: false }, ids };
        }
      }
      if (rows.every((r) => r!.every(isPrim))) {
        ids2.forEach((r) => ids.add(r));
        return { viz: { kind: "matrix", rows: rows.map((r) => r!.map(label)) }, ids };
      }
    }
    if (o.t === "list" && items.every((x) => Number.isInteger(x))) {
      const nums = items as number[];
      if (ctx.dsu.has(name) && nums.every((x) => x >= 0 && x < nums.length))
        return { viz: { kind: "dsu", items: nums.map(String), parent: nums }, ids };
      if (name in ctx.itree) return { viz: { kind: "heap", items: nums.map(String), root: ctx.itree[name], tag: "tree" }, ids };
    }
    return { viz: { kind: "array", items: items.map(label), tag: o.t === "list" ? "" : o.t }, ids };
  }

  if (o.t === "dict") {
    // graph: every value is a neighbor collection, and most neighbors are keys too
    const keys = new Set(o.v.map(([k]) => fmt(k)));
    const adj = o.v.map(([k, x]) => [fmt(k), isRef(x) ? seq(heap[x.r])?.map((y) => edgeTo(y, heap)) : null] as const);
    const nbrs = adj.flatMap(([, n]) => n ?? []);
    const looksGraph = o.v.length > 0 && adj.every(([, n]) => n && n.every((e) => e)) &&
      (nbrs.length === 0 || nbrs.filter((e) => keys.has(e![0])).length * 2 >= nbrs.length);
    if (looksGraph) {
      o.v.forEach(([, x]) => ids.add((x as { r: number }).r));
      const all = new Map<string, string>();
      o.v.forEach(([k]) => all.set(fmt(k), bare(fmt(k))));
      nbrs.forEach((e) => all.has(e![0]) || all.set(e![0], bare(e![0])));
      const edges = adj.flatMap(([k, n]) => n!.map((e) => [k, e![0], e![1]] as Edge));
      return { viz: { kind: "graph", nodes: [...all].map(([id, label]) => ({ id, label })), edges, byRef: false }, ids };
    }
    return { viz: { kind: "map", entries: o.v.map(([k, x]) => [label(k), label(x)]), tag: o.c }, ids };
  }

  if (o.t === "obj") {
    const s = shapeOf(o, ctx);
    if (s) return { viz: nodeViz(v, o, heap, s, ids), ids };
    // any other object: a card whose fields are drawn by the same rules (one level deep)
    const fields: Entry[] = Object.entries(o.v).filter(([f]) => !f.startsWith("__")).map(([f, x]) => {
      const d = depth < 1 ? describe(f, x, heap, ctx, depth + 1) : { viz: { kind: "prim", text: fmt(x, heap) } as Viz, ids: new Set<number>() };
      d.ids.forEach((r) => ids.add(r));
      return { name: f, changed: false, viz: d.viz, ids: d.ids };
    });
    return { viz: { kind: "obj", cls: o.c, fields }, ids };
  }
  return prim();
}

// Deep-ish signature for "did this variable change since the previous step".
function sig(v: Val, heap: Heap, seen = new Set<number>()): string {
  if (!isRef(v)) return JSON.stringify(v);
  if (seen.has(v.r)) return `#${v.r}`;
  seen.add(v.r);
  const o = heap[v.r];
  if (!o) return "?";
  if (o.t === "obj") return `${v.r}{${Object.entries(o.v).map(([k, x]) => k + ":" + sig(x, heap, seen))}}`;
  if (o.t === "dict") return `${v.r}{${o.v.map(([k, x]) => sig(k, heap, seen) + ":" + sig(x, heap, seen))}}`;
  if (o.t === "other") return o.v;
  return `${v.r}[${o.v.map((x) => sig(x, heap, seen))}]`;
}

// Pointer labels: ints the code (in that frame's own function) uses to index this container, and variables referencing its nodes.
// keys(f) = the names this container goes by in frame f (a parameter can rename it).
function marksFor(viz: Viz, ids: Set<number>, frames: Frame[], keys: (f: Frame) => string[], ctx: Ctx, owner?: [Frame, string]) {
  const marks: Record<string, string[]> = {};
  const add = (k: string, n: string) => (marks[k] ??= []).includes(n) || marks[k].push(n);
  const len = viz.kind === "array" || viz.kind === "heap" || viz.kind === "dsu" ? viz.items.length : -1;
  for (const f of frames) {
    const L = f.locals, ks = keys(f);
    const ptrs = new Set(ks.flatMap((k) => [...(ctx.ptr.get(`${f.name}\0${k}`) ?? [])]));
    for (const p of ptrs) {
      const x = L[p];
      if (len >= 0 && !(viz.kind === "array" && viz.tag === "set") && typeof x === "number" && x >= 0 && x <= len) add(String(x), p);
      if (viz.kind === "graph" && !viz.byRef && x !== undefined && isPrim(x)) add(fmt(x), p);
    }
    for (const [r, i, label] of f.iters ?? []) if ((viz.kind === "array" || viz.kind === "heap") && ids.has(r) && i < len) add(String(i), label);
    if (viz.kind === "matrix") {
      for (const [sc, k, r, c] of ctx.cell) if (sc === f.name && ks.includes(k) && typeof L[r] === "number" && typeof L[c] === "number") add(`${L[r]},${L[c]}`, `${r},${c}`);
    }
    if (viz.kind === "linked" || viz.kind === "tree" || (viz.kind === "graph" && viz.byRef)) {
      for (const [n, x] of Object.entries(L)) if (isRef(x) && ids.has(x.r) && !(owner && f === owner[0] && n === owner[1])) add(String(x.r), n);
    }
  }
  return marks;
}

// Visited sets, found by content: a set whose elements are all nodes of a drawn graph, or all cells of a drawn grid.
function filledFor(viz: Viz, sets: Val[][], heap: Heap): string[] | undefined {
  if (viz.kind === "graph") {
    const nodes = new Set(viz.nodes.map((n) => n.id));
    const keys = sets.map((s) => s.map((x) => (isRef(x) && obj(heap, x) ? String(x.r) : fmt(x)))).filter((s) => s.every((k) => nodes.has(k)));
    return keys.flat();
  }
  if (viz.kind === "matrix") {
    const cells = sets.map((s) => s.map((x) => (isRef(x) ? seq(heap[x.r]) : null)))
      .filter((s) => s.every((t) => t?.length === 2 && t.every((n) => Number.isInteger(n))))
      .flatMap((s) => s.map((t) => t!.join(",")));
    return cells.filter((k) => { const [r, c] = k.split(",").map(Number); return r >= 0 && c >= 0 && r < viz.rows.length && c < (viz.rows[r]?.length ?? 0); });
  }
}

// Draw each structure once, in the oldest frame that references it; later references become aliases
// whose names are shown as pointer labels on the drawing (from the owning frame and the top frame).
export function buildView(step: Step, prev: Step | undefined, ctx: Ctx): FrameView[] {
  const owned = new Map<number, string>();
  const top = step.stack[step.stack.length - 1];
  const sets = step.stack.flatMap((f) => Object.values(f.locals))
    .map((x) => (isRef(x) && step.heap[x.r]?.t === "set" ? seq(step.heap[x.r])! : null))
    .filter((s): s is Val[] => !!s && s.length > 0);

  return step.stack.map((f, fi) => {
    const pf = prev?.stack[fi]?.name === f.name && prev.stack[fi].n === f.n ? prev.stack[fi] : undefined;
    const described = Object.entries(f.locals).map(([name, v]) => ({ name, v, ...describe(name, v, step.heap, ctx) }))
      .filter((d) => !(d.viz.kind === "obj" && !d.viz.fields.length)); // no fields (e.g. LeetCode's Solution as self): no state to draw
    const order = [...described].sort((a, b) => b.ids.size - a.ids.size);
    const entries = new Map<string, Entry>();
    for (const d of order) {
      const changed = !!prev && (!pf || !(d.name in pf.locals) || sig(pf.locals[d.name], prev.heap) !== sig(d.v, step.heap));
      const root = isRef(d.v) ? d.v.r : -1;
      if (owned.has(root)) {
        entries.set(d.name, { name: d.name, changed, alias: owned.get(root) });
        continue;
      }
      d.ids.forEach((id) => owned.has(id) || owned.set(id, `${d.name} (${f.name})`));
      const frames = f === top ? [f] : [f, top];
      const keys = (g: Frame) => (root < 0 ? (g === f ? [d.name] : []) : Object.keys(g.locals).filter((n) => isRef(g.locals[n]) && (g.locals[n] as { r: number }).r === root));
      let viz = d.viz;
      if (viz.kind === "obj") {
        viz = {
          ...viz,
          fields: viz.fields.map((e) => ({ ...e, marks: marksFor(e.viz!, e.ids!, frames, () => [e.name], ctx), filled: filledFor(e.viz!, sets, step.heap) })),
        };
      }
      entries.set(d.name, {
        name: d.name,
        changed,
        viz,
        marks: marksFor(viz, d.ids, frames, keys, ctx, [f, d.name]),
        filled: filledFor(viz, sets, step.heap),
      });
    }
    return {
      name: f.name,
      level: step.stack.filter((g) => g.name === f.name).length > 1 ? step.stack.slice(0, fi + 1).filter((g) => g.name === f.name).length : undefined,
      entries: described.map((d) => entries.get(d.name)!),
      ret: "ret" in f ? fmt(f.ret!, step.heap) : undefined,
    };
  });
}

// ---- Recursion tree ----

export type Call = { id: string; label: string; parent: string | null; start: number; end?: number; ret?: string };
export type Recursion = { rec: Set<string>; calls: Call[] };

export const callId = (f: Frame) => `${f.name}#${f.n}`;
const clip = (s: string, n = 14) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
// Argument in a call label: a node object shows its label (TreeNode -> 3), anything else a short repr.
const argLabel = (v: Val, heap: Heap) => {
  const o = obj(heap, v);
  return clip(o ? nodeLabel(o, heap) || o.c : fmt(v, heap, 1));
};

/** Recursive functions are the ones ever open twice in one stack (so it's about behavior, not names).
 *  Every call of one is a tree node whose parent is the nearest recursive call below it on the stack. */
export function recursion(trace: Trace): Recursion {
  const rec = new Set<string>();
  for (const s of trace.steps) {
    const seen = new Set<string>();
    for (const f of s.stack) (seen.has(f.name) ? rec : seen).add(f.name);
  }
  const calls: Call[] = [], byId = new Map<string, Call>();
  if (!rec.size) return { rec, calls };
  trace.steps.forEach((s, i) => {
    const top = s.stack[s.stack.length - 1];
    if (!top || !rec.has(top.name)) return;
    if (s.event === "call") {
      const parent = s.stack.slice(0, -1).findLast((f) => rec.has(f.name));
      const args = (top.args ?? Object.keys(top.locals)).map((k) => top.locals[k])
        .filter((v) => !(obj(s.heap, v) && !Object.keys(obj(s.heap, v)!.v).length)); // skip an empty self
      const c: Call = { id: callId(top), label: `${top.name.split(".").pop()}(${args.map((v) => argLabel(v, s.heap)).join(", ")})`, parent: parent ? callId(parent) : null, start: i };
      calls.push(c);
      byId.set(c.id, c);
    } else if (s.event === "return") {
      const c = byId.get(callId(top));
      if (c) Object.assign(c, { end: i, ret: clip(fmt(top.ret ?? null, s.heap, 1), 10) });
    }
  });
  return { rec, calls };
}

/** The stack with only the newest call of each recursive function: the tree shows the rest. */
export function focus(step: Step, rec: Set<string>): Step {
  if (!rec.size) return step;
  const last = new Map(step.stack.map((f, i) => [f.name, i]));
  return { ...step, stack: step.stack.filter((f, i) => !rec.has(f.name) || last.get(f.name) === i) };
}

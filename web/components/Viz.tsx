import { useEffect, useRef } from "react";
import { type Call, type Entry, type FrameView, type TNode, type Viz as VizT } from "@/lib/structures";

type Marks = Record<string, string[]> | undefined;
const R = 18; // node radius

const Ptr = ({ names }: { names?: string[] }) => (names ? <div className="ptr">{names.join(" ")}</div> : null);

function ArrayViz({ items, marks, tag }: { items: string[]; marks: Marks; tag?: string }) {
  return (
    <div className="array">
      {tag && <span className="tag">{tag}</span>}
      {items.map((x, i) => (
        <div key={i} className={`cell-col ${marks?.[i] ? "hit" : ""}`}>
          <div className="cell">{x}</div>
          <div className="idx">{i}</div>
          <Ptr names={marks?.[i]} />
        </div>
      ))}
      {items.length === 0 && <div className="cell empty">empty</div>}
      {marks?.[items.length] && <div className="cell-col"><div className="cell ghost" /><div className="idx">{items.length}</div><Ptr names={marks[items.length]} /></div>}
    </div>
  );
}

function MatrixViz({ rows, marks, filled }: { rows: string[][]; marks: Marks; filled?: string[] }) {
  return (
    <table className="matrix">
      <tbody>
        {rows.map((row, r) => (
          <tr key={r}>
            <th>{r}</th>
            {row.map((x, c) => (
              <td key={c} className={`${marks?.[`${r},${c}`] ? "hit" : ""} ${filled?.includes(`${r},${c}`) ? "filled" : ""}`} title={marks?.[`${r},${c}`]?.join(" ")}>{x}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function TreeViz({ root, binary, marks }: { root: TNode; binary: boolean; marks: Marks }) {
  const pos = new Map<string, { x: number; y: number }>();
  const nodes: TNode[] = [], edges: [string, string][] = [];
  let next = 0;
  const walk = (n: TNode, d: number) => {
    nodes.push(n);
    n.kids.forEach((k) => k && edges.push([n.id, k.id]));
    if (binary) {
      const [l, r] = n.kids;
      if (l) walk(l, d + 1);
      pos.set(n.id, { x: next++, y: d });
      if (r) walk(r, d + 1);
    } else if (!n.kids.length) pos.set(n.id, { x: next++, y: d });
    else {
      n.kids.forEach((k) => walk(k!, d + 1));
      const xs = n.kids.map((k) => pos.get(k!.id)!.x);
      pos.set(n.id, { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: d });
    }
  };
  walk(root, 0);
  const X = (id: string) => pos.get(id)!.x * 46 + 30, Y = (id: string) => pos.get(id)!.y * 64 + 30;
  const depth = Math.max(...[...pos.values()].map((p) => p.y));
  return (
    <svg width={next * 46 + 60} height={depth * 64 + 60}>
      {edges.map(([a, b]) => <line key={b} x1={X(a)} y1={Y(a)} x2={X(b)} y2={Y(b)} className="edge" />)}
      {nodes.map((n) => (
        <g key={n.id} className={`${marks?.[n.id] ? "hit" : ""} ${n.fill ? "filled" : ""}`}>
          <circle cx={X(n.id)} cy={Y(n.id)} r={R} className="node" />
          <text x={X(n.id)} y={Y(n.id)} className="label">{n.label}</text>
          {marks?.[n.id] && <text x={X(n.id) + R + 3} y={Y(n.id) - R} className="ptr-svg">{marks[n.id].join(" ")}</text>}
        </g>
      ))}
    </svg>
  );
}

// Implicit binary tree in an array: root 0 -> kids 2i+1, 2i+2 (heap); root 1 -> kids 2i, 2i+1 (segment tree).
const heapTree = (items: string[], root: number, i = root): TNode | null =>
  i < items.length ? { id: String(i), label: items[i], kids: [heapTree(items, root, 2 * i + 1 - root), heapTree(items, root, 2 * i + 2 - root)] } : null;

// Union-find forest: every index hangs under parent[index].
function dsuForest(parent: number[]): TNode[] {
  const kids = parent.map(() => [] as number[]);
  parent.forEach((p, i) => p !== i && kids[p].push(i));
  const seen = new Set<number>();
  const node = (i: number): TNode => (seen.add(i), { id: String(i), label: String(i), kids: kids[i].filter((k) => !seen.has(k)).map(node) });
  return parent.flatMap((p, i) => (p === i ? [node(i)] : []));
}

function GraphViz({ nodes, edges, marks, filled }: { nodes: { id: string; label: string }[]; edges: [string, string, string?][]; marks: Marks; filled?: string[] }) {
  const n = nodes.length, rad = Math.max(60, n * 13), size = 2 * rad + 2 * R + 30;
  const p = new Map(nodes.map((v, i) => [v.id, { x: size / 2 + rad * Math.sin((2 * Math.PI * i) / n), y: size / 2 - rad * Math.cos((2 * Math.PI * i) / n) }]));
  const has = new Set(edges.map(([a, b]) => `${a}>${b}`));
  return (
    <svg width={size + 50} height={size}>
      <defs>
        <marker id="arrow" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" className="arrowhead" />
        </marker>
      </defs>
      {edges.map(([a, b, w], i) => {
        const both = has.has(`${b}>${a}`);
        if (both && a > b) return null; // undirected pair: draw once
        const s = p.get(a), t = p.get(b);
        if (!s || !t) return null;
        const d = Math.hypot(t.x - s.x, t.y - s.y) || 1;
        const ux = (t.x - s.x) / d, uy = (t.y - s.y) / d;
        return (
          <g key={i}>
            <line x1={s.x + ux * R} y1={s.y + uy * R} x2={t.x - ux * R} y2={t.y - uy * R} className="edge" markerEnd={both ? undefined : "url(#arrow)"} />
            {w && <text x={(s.x + t.x) / 2 - uy * 9} y={(s.y + t.y) / 2 + ux * 9} className="weight">{w}</text>}
          </g>
        );
      })}
      {nodes.map((v) => (
        <g key={v.id} className={`${marks?.[v.id] ? "hit" : ""} ${filled?.includes(v.id) ? "filled" : ""}`}>
          <circle cx={p.get(v.id)!.x} cy={p.get(v.id)!.y} r={R} className="node" />
          <text x={p.get(v.id)!.x} y={p.get(v.id)!.y} className="label">{v.label}</text>
          {marks?.[v.id] && <text x={p.get(v.id)!.x + R + 3} y={p.get(v.id)!.y - R} className="ptr-svg">{marks[v.id].join(" ")}</text>}
        </g>
      ))}
    </svg>
  );
}

function LinkedViz({ nodes, cycleTo, both, marks }: { nodes: { id: string; label: string }[]; cycleTo: number | null; both: boolean; marks: Marks }) {
  return (
    <div className="linked">
      {nodes.map((n) => (
        <div key={n.id} className={`ll-node ${marks?.[n.id] ? "hit" : ""}`}>
          <div className="cell">{n.label}</div>
          <Ptr names={marks?.[n.id]} />
          <span className="ll-arrow">{both ? "⇄" : "→"}</span>
        </div>
      ))}
      <span className="muted">{cycleTo === null ? "None" : `↺ ${nodes[cycleTo].label}`}</span>
    </div>
  );
}

function EntryViz({ e }: { e: Entry }) {
  const v: VizT = e.viz!;
  switch (v.kind) {
    case "prim": return <code>{v.text}</code>;
    case "array": return <ArrayViz items={v.items} marks={e.marks} tag={v.tag} />;
    case "matrix": return <MatrixViz rows={v.rows} marks={e.marks} filled={e.filled} />;
    case "heap": return (
      <div>
        <ArrayViz items={v.items} marks={e.marks} tag={v.tag} />
        {v.items.length > v.root && <TreeViz root={heapTree(v.items, v.root)!} binary marks={e.marks} />}
      </div>
    );
    case "dsu": return (
      <div>
        <ArrayViz items={v.items} marks={e.marks} tag="union-find" />
        <div className="forest">{dsuForest(v.parent).map((t) => <TreeViz key={t.id} root={t} binary={false} marks={e.marks} />)}</div>
      </div>
    );
    case "map": return (
      <table className="map"><caption>{v.tag}</caption><tbody>
        {v.entries.map(([k, x], i) => <tr key={i}><td>{k}</td><td>{x}</td></tr>)}
        {v.entries.length === 0 && <tr><td className="muted">{"{}"}</td></tr>}
      </tbody></table>
    );
    case "linked": return <LinkedViz nodes={v.nodes} cycleTo={v.cycleTo} both={v.both} marks={e.marks} />;
    case "tree": return <TreeViz root={v.root} binary={v.binary} marks={e.marks} />;
    case "graph": return <GraphViz nodes={v.nodes} edges={v.edges} marks={e.marks} filled={e.filled} />;
    case "obj": return (
      <div className="card">
        <span className="tag">{v.cls}</span>
        {v.fields.map((f) => <VarRow key={f.name} e={f} />)}
      </div>
    );
  }
}

const VarRow = ({ e }: { e: Entry }) => (
  <div className={`var ${e.changed ? "changed" : ""} ${e.viz && e.viz.kind !== "prim" ? "big" : ""}`}>
    <span className="name">{e.name}</span>
    {e.alias ? <span className="muted">→ {e.alias}</span> : <EntryViz e={e} />}
  </div>
);

export default function Viz({ frames }: { frames: FrameView[] }) {
  return (
    <div className="frames">
      {/* Global stays on top (it usually owns the drawings); calls below it newest-first */}
      {frames.map((f, i) => [f, i] as const).sort(([, a], [, b]) => (!a || !b ? a - b : b - a)).map(([f, i]) => (
        <section key={i} className={`frame ${i === frames.length - 1 ? "active" : ""}`}>
          <h3>
            {i ? `${f.name}()` : "Global frame"}
            {i === frames.length - 1 && <span className="badge now">current</span>}
            {f.level && <span className="badge" title="How many calls of this function are open, counting this one">recursion level {f.level}</span>}{f.ret !== undefined && <span className="ret"> returns {f.ret}</span>}</h3>
          {f.entries.map((e) => <VarRow key={e.name} e={e} />)}
          {f.entries.length === 0 && <div className="muted">no variables</div>}
        </section>
      ))}
    </div>
  );
}

/** Every call of the recursive functions so far, under the call that made it. `open`: calls on the stack, newest last. */
export function RecursionTree({ calls, step, open }: { calls: Call[]; step: number; open: string[] }) {
  const cur = useRef<SVGGElement>(null);
  const now = open.at(-1);
  useEffect(() => {
    cur.current?.scrollIntoView({ block: "nearest", inline: "nearest" }); // braces: newer browsers return a Promise, which React would take for a cleanup
  }, [now, step]);

  const shown = calls.filter((c) => c.start <= step);
  if (!shown.length) return null;
  const done = (c: Call) => c.end !== undefined && c.end <= step;
  // a call with the same arguments as an earlier one: the work memoization would save
  const firsts = new Set<string>(), repeated = new Set<string>();
  for (const c of shown) {
    if (firsts.has(c.label)) repeated.add(c.id);
    else firsts.add(c.label);
  }
  const text = (c: Call) => (done(c) ? `${c.label} → ${c.ret}` : c.label);
  const kids = new Map<string | null, Call[]>();
  for (const c of shown) {
    const k = kids.get(c.parent);
    if (k) k.push(c);
    else kids.set(c.parent, [c]);
  }
  // leaves take the next free column in call order; a parent sits centered over its children
  const pos = new Map<string, { x: number; y: number }>();
  let next = 0, depth = 0;
  const place = (c: Call, d: number) => {
    depth = Math.max(depth, d);
    const ks = kids.get(c.id) ?? [];
    ks.forEach((k) => place(k, d + 1));
    pos.set(c.id, { x: ks.length ? (pos.get(ks[0].id)!.x + pos.get(ks[ks.length - 1].id)!.x) / 2 : next++, y: d });
  };
  (kids.get(null) ?? []).forEach((c) => place(c, 0));
  const w = Math.max(48, ...shown.map((c) => text(c).length * 7.3 + 16)), H = 26;
  const X = (id: string) => pos.get(id)!.x * (w + 12) + w / 2 + 8, Y = (id: string) => pos.get(id)!.y * 58 + 20;

  return (
    <section className="frame active rtree-frame">
      <h3>Recursion tree <span className="badge">{shown.length} calls</span>{repeated.size > 0 && <span className="badge dup">{repeated.size} repeated</span>}</h3>
      <p className="muted legend"><span className="key now" /> running now <span className="key open" /> waiting for a call it made <span className="key done" /> returned (→ value) <span className="key dup" /> same arguments as an earlier call</p>
      <div className="rtree">
        <svg width={next * (w + 12) + 16} height={(depth + 1) * 58 + 8}>
          {shown.map((c) => c.parent && <line key={`e${c.id}`} x1={X(c.parent)} y1={Y(c.parent) + H / 2} x2={X(c.id)} y2={Y(c.id) - H / 2} className="edge" />)}
          {shown.map((c) => (
            <g key={c.id} ref={c.id === now ? cur : undefined} className={`rnode ${c.id === now ? "now" : open.includes(c.id) ? "open" : done(c) ? "done" : ""} ${repeated.has(c.id) ? "dup" : ""}`}>
              <title>{text(c)}</title>
              <rect x={X(c.id) - w / 2} y={Y(c.id) - H / 2} width={w} height={H} rx={6} />
              <text x={X(c.id)} y={Y(c.id)} className="label">{text(c)}</text>
            </g>
          ))}
        </svg>
      </div>
    </section>
  );
}

// Runs every example through the real tracer (CPython) and the structure detector.
// npm test  (needs python3)
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { EXAMPLES } from "../lib/examples.ts";
import { buildView as build, context, focus, recursion } from "../lib/structures.ts";

const trace = (code) => {
  const t = JSON.parse(execFileSync("python3", ["-c", "import sys; sys.path.insert(0, 'public'); from tracer import run; print(run(sys.stdin.read()))"], { input: code }));
  t.ctx = context(t);
  return t;
};
const buildView = (s, prev, t) => build(s, prev, t.ctx);

const kinds = (t) => {
  const seen = new Set();
  t.steps.forEach((s, i) => buildView(s, t.steps[i - 1], t).forEach((f) => f.entries.forEach((e) => e.viz && seen.add(e.viz.kind))));
  return seen;
};

const expected = {
  "Two Sum (hash map)": ["array", "map"],
  "Binary Search (two pointers)": ["array"],
  "Reverse Linked List": ["linked"],
  "Max Depth of Binary Tree (recursion)": ["tree"],
  "Number of Islands (grid DFS)": ["matrix"],
  "Course Schedule (graph DFS)": ["graph"],
  "Kth Largest (heap)": ["heap"],
  "Trie (insert)": ["tree"],
};

for (const [name, code] of Object.entries(EXAMPLES)) {
  test(name, () => {
    const t = trace(code);
    assert.equal(t.error, null);
    const k = kinds(t);
    for (const want of expected[name]) assert.ok(k.has(want), `${name}: missing ${want}, got ${[...k]}`);
  });
}

test("binary search marks l/mid/r on the array", () => {
  const t = trace(EXAMPLES["Binary Search (two pointers)"]);
  const s = t.steps.find((s) => s.stack.at(-1).locals.mid === 2);
  const nums = buildView(s, undefined, t).at(-1).entries.find((e) => e.name === "nums");
  assert.deepEqual(nums.marks, { 0: ["l"], 5: ["r"], 2: ["mid"] });
});

test("tree drawn once in Global; recursive frames become pointers", () => {
  const t = trace(EXAMPLES["Max Depth of Binary Tree (recursion)"]);
  const s = t.steps.find((s) => s.stack.length === 3);
  const [g, , inner] = buildView(s, undefined, t);
  const root = g.entries.find((e) => e.name === "root");
  assert.equal(root.viz.kind, "tree");
  assert.ok(inner.entries.find((e) => e.name === "root").alias);
  assert.equal(inner.level, 2, "second open call of the recursive function");
  assert.ok(Object.values(root.marks).flat().includes("root"));
});

test("visiting set fills graph nodes", () => {
  const t = trace(EXAMPLES["Course Schedule (graph DFS)"]);
  const s = t.steps.find((s) => s.stack.length >= 4);
  const graph = buildView(s, undefined, t)[1].entries.find((e) => e.name === "graph");
  assert.ok(graph.filled.length > 0);
});

// Detection must come from the code's logic, not from names: every name below is deliberately unusual.
const lastView = (code) => {
  const t = trace(code);
  assert.equal(t.error, null);
  return { t, view: buildView(t.steps.at(-1), undefined, t) };
};
const entry = (view, name) => view.flatMap((f) => f.entries).find((e) => e.name === name);
const kindsOf = (code) => kinds(trace(code));

test("node classes are recognized by their links, not their names", () => {
  const code = `class CarComponents:
    def __init__(self, label):
        self.label = label
        self.parts = []
a, b, c = CarComponents("a"), CarComponents("b"), CarComponents("c")
a.parts += [b, c]; b.parts += [a]; c.parts += [a]
class Wagon:
    def __init__(self, cargo, hitch=None):
        self.cargo = cargo
        self.hitch = hitch
train = Wagon(1, Wagon(2, Wagon(3)))
class Branch:
    def __init__(self, n, west=None, east=None):
        self.n, self.west, self.east = n, west, east
oak = Branch(2, Branch(1), Branch(3))
`;
  const { view } = lastView(code);
  assert.equal(entry(view, "a").viz.kind, "graph");
  assert.equal(entry(view, "train").viz.kind, "linked");
  assert.deepEqual(entry(view, "train").viz.nodes.map((n) => n.label), ["1", "2", "3"]);
  const oak = entry(view, "oak").viz;
  assert.equal(oak.kind, "tree");
  assert.ok(oak.binary);
  assert.deepEqual(oak.root.kids.map((k) => k.label), ["1", "3"]);
});

test("heap comes from heapq calls (any name, tuples too); a list named heap is just an array", () => {
  const code = `import heapq
todo = []
heapq.heappush(todo, (5, "e"))
heapq.heappush(todo, (1, "a"))
heap = [3, 1, 2]
`;
  const { view } = lastView(code);
  assert.equal(entry(view, "todo").viz.kind, "heap");
  assert.equal(entry(view, "todo").viz.items[0], '(1, "a")');
  assert.equal(entry(view, "heap").viz.kind, "array");
});

test("pointers come from indexing, whatever they are called", () => {
  const t = trace(`def find(arr, goal):
    a, z = 0, len(arr) - 1
    while a <= z:
        m = (a + z) // 2
        if arr[m] == goal:
            return m
        if arr[m] < goal:
            a = m + 1
        else:
            z = m - 1
print(find([1, 3, 5, 7, 9], 7))
`);
  const s = t.steps.find((s) => s.stack.at(-1).locals.m === 2);
  const arr = entry(buildView(s, undefined, t), "arr");
  assert.deepEqual(arr.marks, { 0: ["a"], 4: ["z"], 2: ["m"] });
});

test("DSU parent array is drawn as a forest", () => {
  const code = `boss = list(range(4))
def top(x):
    while boss[x] != x:
        x = boss[x]
    return x
boss[top(1)] = top(0)
boss[top(3)] = top(2)
`;
  const { view } = lastView(code);
  assert.equal(entry(view, "boss").viz.kind, "dsu");
  assert.deepEqual(entry(view, "boss").viz.parent, [0, 0, 2, 2]);
});

test("strings the code indexes are drawn as characters with pointers", () => {
  const t = trace(`def pal(word):
    i, j = 0, len(word) - 1
    while i < j:
        if word[i] != word[j]:
            return False
        i, j = i + 1, j - 1
    return True
pal("level")
`);
  const s = t.steps.find((s) => s.stack.at(-1).locals.i === 1);
  const w = entry(buildView(s, undefined, t), "word");
  assert.deepEqual(w.viz, { kind: "array", items: ["l", "e", "v", "e", "l"], tag: "str" });
  assert.deepEqual(w.marks, { 1: ["i"], 3: ["j"] });
});

test("fields inside a class are drawn, incl. a segment tree view", () => {
  const code = `class Ranges:
    def __init__(self, nums):
        self.n = len(nums)
        self.seg = [0] * (2 * self.n)
        for i, v in enumerate(nums):
            self.seg[self.n + i] = v
        for i in range(self.n - 1, 0, -1):
            self.seg[i] = self.seg[2 * i] + self.seg[2 * i + 1]
box = Ranges([1, 2, 3, 4])
`;
  const { view } = lastView(code);
  const card = entry(view, "box").viz;
  assert.equal(card.kind, "obj");
  const seg = card.fields.find((f) => f.name === "seg").viz;
  assert.deepEqual([seg.kind, seg.root, seg.items[1]], ["heap", 1, "10"]);
});

test("weighted dict graph, adjacency list from neighbor walks, visited cells on a grid", () => {
  const ks = kindsOf(`roads = {"a": [("b", 4)], "b": [("a", 4)]}
links = [[1, 2], [0], [0]]
seen = set()
def go(u):
    seen.add(u)
    for w in links[u]:
        if w not in seen:
            go(w)
go(0)
`);
  assert.ok(ks.has("graph"));
  const { view } = lastView(`roads = {"a": [("b", 4)], "b": [("a", 4)]}\nlinks = [[1, 2], [0], [0]]\nfor w in links[0]:\n    print(links[w])\n`);
  assert.deepEqual(entry(view, "roads").viz.edges[0], ['"a"', '"b"', "4"]);
  assert.equal(entry(view, "links").viz.kind, "graph");
  const grid = lastView(`land = [[1, 1], [0, 1]]\nbeen = {(0, 0), (0, 1)}\n`).view;
  assert.deepEqual(entry(grid, "land").filled.sort(), ["0,0", "0,1"]);
});

test("a list of lists that is only read row by row stays a matrix (buckets are not a graph)", () => {
  const { view } = lastView(`buckets = [[], [2], [1]]\nout = []\nfor b in buckets[1]:\n    out.append(b)\n`);
  assert.equal(entry(view, "buckets").viz.kind, "matrix");
});

test("each function is read on its own: an index in one function doesn't change drawings in another", () => {
  const code = `def two_sum(nums, target):
    seen = {}
    for i, n in enumerate(nums):
        if target - n in seen:
            return [seen[target - n], i]
        seen[n] = i

def top_k(nums, k):
    buckets = [[] for _ in range(len(nums) + 1)]
    for n in nums:
        buckets[nums.count(n)].append(n)
    res = []
    for i in range(len(buckets) - 1, 0, -1):
        for n in buckets[i]:
            res.append(n)
            if len(res) == k:
                return res

two_sum([2, 7, 11, 15], 9)
top_k([1, 1, 2], 1)
`;
  const t = trace(code);
  assert.ok(!t.hints.adj.includes("buckets"));
  const s = t.steps.find((s) => s.stack.at(-1).name === "top_k" && s.stack.at(-1).locals.res);
  assert.equal(entry(buildView(s, undefined, t), "buckets").viz.kind, "matrix");
});

test("recursion tree: every call of a recursive function, under the call that made it", () => {
  const t = trace("def fib(n):\n    if n < 2:\n        return n\n    return fib(n - 1) + fib(n - 2)\n\ndef show(x):\n    print(x)\n\nshow(fib(3))\n");
  const { rec, calls } = recursion(t);
  assert.deepEqual([...rec], ["fib"], "show() is called once, so it is not recursive");
  assert.deepEqual(calls.map((c) => c.label), ["fib(3)", "fib(2)", "fib(1)", "fib(0)", "fib(1)"]);
  const [root, two, one] = calls;
  assert.equal(root.parent, null);
  assert.equal(two.parent, root.id);
  assert.equal(one.parent, two.id);
  assert.equal(calls[4].parent, root.id);
  assert.deepEqual(calls.map((c) => c.ret), ["2", "1", "1", "0", "1"]);
  // the box list keeps only the newest fib frame
  const deep = t.steps.find((s) => s.stack.length === 4);
  assert.deepEqual(focus(deep, rec).stack.map((f) => f.name), ["Global", "fib"]);
});

test("recursion tree: node and self arguments get short labels; no recursion, no tree", () => {
  const t = trace("class T:\n    def __init__(self, v, l=None, r=None):\n        self.v, self.l, self.r = v, l, r\n\nclass S:\n    def depth(self, n):\n        return 0 if not n else 1 + max(self.depth(n.l), self.depth(n.r))\n\nS().depth(T(7, T(8)))\n");
  assert.equal(recursion(t).calls[0].label, "depth(7)");
  assert.equal(recursion(trace("x = 1\n")).calls.length, 0);
  const nested = trace("def count(n):\n    seen = []\n    def go(i):\n        seen.append(i)\n        if i < n:\n            go(i + 1)\n    go(0)\n    return seen\n\ncount(2)\n");
  assert.deepEqual(recursion(nested).calls.map((c) => c.label), ["go(0)", "go(1)", "go(2)"], "outer variables are not arguments");
});

test("a loop's iterator is a pointer on the list it walks, named after the loop variable", () => {
  const t = trace("box = [0, 0, 3]\nok = all(v == 0 for v in box)\nit = iter(box)\nnext(it)\n");
  const views = t.steps.map((s, i) => buildView(s, t.steps[i - 1], t));
  const marks = views.map((v) => v[0].entries.find((e) => e.name === "box")?.marks).filter((m) => m && Object.keys(m).length);
  assert.deepEqual([...new Set(marks.map((m) => JSON.stringify(m)))], ['{"0":["v"]}', '{"1":["v"]}', '{"2":["v"]}', '{"0":["it"]}']);
  assert.ok(views.every((v) => v.every((f) => f.entries.every((e) => e.name !== ".0"))), "the hidden .0 iterator is not drawn");
});

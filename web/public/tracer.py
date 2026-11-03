import sys, io, re, ast, json, math, types, heapq, collections

MAX_STEPS = 3000
MAX_DEPTH = 100  # open calls of one function; deeper is almost always runaway recursion, and every step stores the whole stack
MAX_ITEMS = 200  # per container; bigger ones are truncated in the trace
FILENAME = "<code>"
HIDDEN = (types.ModuleType, types.BuiltinFunctionType)
HEAPQ_FNS = ("heappush", "heappop", "heapify", "heappushpop", "heapreplace")
# What LeetCode gives every solution; compiled under another filename, so it is never traced or shown
PRELUDE = """
from typing import List, Optional

class ListNode:
    def __init__(self, val=0, next=None):
        self.val = val
        self.next = next

class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val = val
        self.left = left
        self.right = right

def build_list(vals):
    head = None
    for v in reversed(vals):
        head = ListNode(v, head)
    return head

def to_list(head):
    out = []
    while head is not None and len(out) < 10000:  # a cycle must not hang the tests
        out.append(head.val)
        head = head.next
    return out

def build_tree(vals):  # LeetCode level order; None = missing child
    if not vals or vals[0] is None:
        return None
    nodes = [None if v is None else TreeNode(v) for v in vals]
    kids = iter(nodes[1:])
    for n in nodes:
        if n is not None:
            n.left, n.right = next(kids, None), next(kids, None)
    return nodes[0]
"""


ITERATORS = ("list_iterator", "tuple_iterator", "list_reverseiterator")  # built-in types whose position Python exposes


def iter_pos(v):
    """(list or tuple, index of the item it returned last) for a list/tuple iterator, else None. -1 = none yet."""
    kind = type(v).__name__
    if kind not in ITERATORS:
        return None
    try:
        _, args, *state = v.__reduce__()  # (iter, (seq,), index of the next item); no index once exhausted
    except Exception:
        return None
    if not state:
        return None
    return args[0], state[0] + 1 if kind == "list_reverseiterator" else state[0] - 1


def user_globals():
    g = {"__name__": "__main__", "__builtins__": __builtins__}
    exec(compile(PRELUDE, "<prelude>", "exec"), g)
    return g


def analyze(code):
    """Drawing hints read from the code's syntax, so detection never depends on variable names.
    Read per function (scope = the frame name the tracer shows), so one function never affects another.
    ptr: (scope, K, x) x indexes K   cell: (scope, K, r, c) K[r][c]   adj: K is walked as neighbor lists
    dsu: K[x] == / != x, or K[K[x]]   idx: K is subscripted/enumerated   itree: K[2*i(+1|+2)] -> root index
    heap: K is passed to a heapq function (so it is drawn as a heap before the first push)"""
    tree = ast.parse(code)
    adj, dsu, idx, itree, heap, scoped_ptr, scoped_cell = set(), set(), set(), {}, set(), set(), set()
    user_fns = {n.name for n in ast.walk(tree) if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef))}

    def key(n):
        return n.id if isinstance(n, ast.Name) else n.attr if isinstance(n, ast.Attribute) else None

    def names(e):  # plain names in an index expression: i, i - 1, (l + r) // 2
        if isinstance(e, ast.Name):
            return [e.id]
        if isinstance(e, ast.BinOp):
            return names(e.left) + names(e.right)
        if isinstance(e, ast.UnaryOp):
            return names(e.operand)
        return []

    def lens(e):  # K for every len(K) inside e
        return [key(c.args[0]) for c in ast.walk(e) if isinstance(c, ast.Call) and isinstance(c.func, ast.Name)
                and c.func.id == "len" and c.args and key(c.args[0])]

    def first(t):  # i in "for i, x in ..."
        return t.id if isinstance(t, ast.Name) else first(t.elts[0]) if isinstance(t, ast.Tuple) and t.elts else None

    def scopes(node, name, prefix, out):  # name -> its own nodes, not descending into nested defs
        own, todo = out.setdefault(name, []), list(ast.iter_child_nodes(node))
        while todo:
            n = todo.pop()
            if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef)):
                scopes(n, prefix + n.name, "", out)  # nested function -> short name, method -> "Class.method"
            elif isinstance(n, ast.ClassDef):
                scopes(n, n.name, n.name + ".", out)
            else:
                own.append(n)
                todo.extend(ast.iter_child_nodes(n))
        return out

    def assign(t, v, ptr, links):
        if isinstance(t, ast.Tuple) and isinstance(v, ast.Tuple) and len(t.elts) == len(v.elts):
            for a, b in zip(t.elts, v.elts):
                assign(a, b, ptr, links)
        elif isinstance(t, ast.Name):
            ptr.update((k, t.id) for k in lens(v))  # r = len(nums) - 1
            links.extend((t.id, x) for x in names(v))  # mid = (l + r) // 2

    for scope, nodes in scopes(tree, "Global", "", {}).items():
        ptr, cell = set(), set()
        links, walks, as_index, as_arg = [], [], set(), set()  # links (a, b): if a indexes K, so does b
        for n in nodes:
            if isinstance(n, ast.Subscript):
                k, ns = key(n.value), names(n.slice)
                as_index.update(ns)
                if k:
                    idx.add(k)
                    ptr.update((k, x) for x in ns)
                    if isinstance(n.slice, ast.Subscript) and key(n.slice.value) == k:
                        dsu.add(k)  # parent[parent[x]]
                    m = re.fullmatch(r"(?:2 \* \w+|\w+ \* 2)(?: \+ ([12]))?", ast.unparse(n.slice))
                    if m:
                        itree[k] = 0 if m.group(1) == "2" or itree.get(k) == 0 else 1  # 2i+1/2i+2 -> root 0, 2i/2i+1 -> root 1
                if isinstance(n.value, ast.Subscript) and key(n.value.value):
                    cell.update((key(n.value.value), r, c) for r in names(n.value.slice) for c in ns)
            elif isinstance(n, ast.Compare):
                ops = [n.left, *n.comparators]
                if all(isinstance(e, ast.Name) for e in ops):  # l <= r
                    links.extend((a.id, b.id) for a in ops for b in ops if a.id != b.id)
                for s, o in ((n.left, n.comparators[0]), (n.comparators[0], n.left)) if isinstance(n.ops[0], (ast.Eq, ast.NotEq)) else ():
                    if isinstance(s, ast.Subscript) and isinstance(s.slice, ast.Name) and isinstance(o, ast.Name) and s.slice.id == o.id and key(s.value):
                        dsu.add(key(s.value))  # parent[x] != x
            elif isinstance(n, ast.Assign):
                for t in n.targets:
                    assign(t, n.value, ptr, links)
            elif isinstance(n, ast.For) and (t := first(n.target)):
                it = n.iter
                if isinstance(it, ast.Call) and isinstance(it.func, ast.Name):
                    if it.func.id == "range":
                        ptr.update((k, t) for k in lens(it))
                        idx.update(lens(it))
                    elif it.func.id == "enumerate" and it.args and key(it.args[0]):
                        ptr.add((key(it.args[0]), t))
                        idx.add(key(it.args[0]))
                elif isinstance(it, ast.Subscript) and key(it.value):
                    walks.append((key(it.value), t))  # for nei in graph[node]
            elif isinstance(n, ast.Call):
                fn = key(n.func)
                if isinstance(n.func, ast.Name) and fn in user_fns:
                    as_arg.update(a.id for a in n.args if isinstance(a, ast.Name))
                if fn in HEAPQ_FNS and n.args and key(n.args[0]):
                    heap.add(key(n.args[0]))

        for k, t in walks:  # neighbors that are used as node ids (indexed or passed on), not just collected
            if t in as_index or t in as_arg:
                adj.add(k)
                ptr.add((k, t))
        changed = True
        while changed:
            changed = False
            for a, b in links:
                for k in [k for k, x in ptr if x == a and (k, b) not in ptr]:
                    ptr.add((k, b))
                    changed = True
        scoped_ptr.update((scope, k, x) for k, x in ptr)
        scoped_cell.update((scope, *c) for c in cell)
    return {"ptr": sorted(scoped_ptr), "cell": sorted(scoped_cell), "adj": sorted(adj), "dsu": sorted(dsu), "idx": sorted(idx), "itree": itree, "heap": sorted(heap)}


class StepLimit(Exception):
    pass


def run(code):
    steps, ids, keep = [], {}, []
    heaps = set()  # ids of lists passed to heapq
    calls, call_no = collections.Counter(), {}  # per-code-object call counter; id(frame) -> its number
    open_calls = collections.Counter()  # per code object: calls started but not returned
    out = io.StringIO()
    g = user_globals()
    given = dict(g)

    def ref(o):
        if id(o) not in ids:
            ids[id(o)] = len(ids) + 1
            keep.append(o)  # keep alive so id() is never reused mid-trace
        return ids[id(o)]

    def enc(v, heap):
        if v is None or isinstance(v, (bool, int, str)):
            return v
        if isinstance(v, float):
            return v if math.isfinite(v) else {"p": repr(v)}
        if isinstance(v, (types.FunctionType, type, types.MethodType)) or hasattr(v, "__wrapped__"):  # incl. @lru_cache
            return {"fn": getattr(v, "__name__", "?")}
        r = ref(v)
        if r in heap:
            return {"r": r}
        heap[r] = None  # placeholder, breaks cycles
        if isinstance(v, (list, tuple, collections.deque)):
            heap[r] = {"t": type(v).__name__ if not isinstance(v, list) else "list",
                       "v": [enc(x, heap) for x in list(v)[:MAX_ITEMS]]}
            if id(v) in heaps:
                heap[r]["h"] = 1
        elif isinstance(v, (set, frozenset)):
            items = list(v)[:MAX_ITEMS]
            try:
                items.sort()
            except TypeError:
                pass
            heap[r] = {"t": "set", "v": [enc(x, heap) for x in items]}
        elif isinstance(v, dict):
            heap[r] = {"t": "dict", "c": type(v).__name__, "v": [[enc(k, heap), enc(x, heap)] for k, x in list(v.items())[:MAX_ITEMS]]}
        elif hasattr(v, "__dict__"):
            heap[r] = {"t": "obj", "c": type(v).__name__, "v": {k: enc(x, heap) for k, x in vars(v).items()}}
        else:
            heap[r] = {"t": "other", "v": repr(v)[:100]}
        return {"r": r}

    def snapshot(frame, event, arg):
        heap, stack, f = {}, [], frame
        while f is not None:  # skip non-user frames in between (e.g. heapq wrappers calling __lt__)
            if f.f_code.co_filename == FILENAME:
                stack.append(f)
            f = f.f_back
        frames = []
        for fr in reversed(stack):
            name = fr.f_code.co_qualname.split(".<locals>.")[-1]  # "Trie.insert", "ListNode.__init__", "dfs"
            items = fr.f_locals.items()
            if name == "<module>":
                name = "Global"
                items = [(k, v) for k, v in items if not k.startswith("__") and (k not in given or given[k] is not v)]
            # A loop's iterator becomes a pointer on the list it walks. ".0" is the hidden iterator of a generator
            # expression or comprehension: it's not shown, and its pointer takes the name of the loop variable
            # (the local holding the current item). Other hidden iterators (over a range, a dict...) are dropped.
            locs, iters = {}, []
            items = [(k, v) for k, v in items if not isinstance(v, HIDDEN)]
            for k, v in items:
                pos = iter_pos(v)
                if pos and 0 <= pos[1] < min(len(pos[0]), MAX_ITEMS):
                    seq, i = pos
                    label = next((n for n, x in items if n != k and x is seq[i]), "iter") if k == ".0" else k
                    iters.append([enc(seq, heap)["r"], i, label])
                if k != ".0":
                    locs[k] = enc(v, heap)
            frames.append({"name": name, "n": call_no.get(id(fr), 0), "locals": locs, **({"iters": iters} if iters else {})})
        if event == "return":
            frames[-1]["ret"] = enc(arg, heap)
        if event == "call":  # f_locals also holds the variables a nested function reads from outside
            co = frame.f_code
            frames[-1]["args"] = list(co.co_varnames[:co.co_argcount + co.co_kwonlyargcount + bool(co.co_flags & 4) + bool(co.co_flags & 8)])
        steps.append({"line": frame.f_lineno, "event": event, "stack": frames, "heap": heap, "out": out.getvalue()})

    def tracer(frame, event, arg):
        if frame.f_code.co_filename != FILENAME:
            return None
        if event in ("line", "return", "call"):
            if len(steps) >= MAX_STEPS:
                sys.settrace(None)
                line, n = collections.Counter(s["line"] for s in steps[-1000:]).most_common(1)[0]
                raise StepLimit(f"Stopped after {MAX_STEPS} steps: an infinite loop, or an input too big to step through. "
                                f"Line {line} ran {n} times in the last 1000 steps, so check when that loop should end.")
            if event == "call":  # a new frame may reuse a dead one's id, so (re)number it here
                call_no[id(frame)] = calls[frame.f_code]
                calls[frame.f_code] += 1
                open_calls[frame.f_code] += 1
                if open_calls[frame.f_code] > MAX_DEPTH:
                    sys.settrace(None)
                    name = frame.f_code.co_qualname.split(".<locals>.")[-1]
                    err = StepLimit(f"Infinite recursion? Stopped when {name}() was {MAX_DEPTH} calls deep. "
                                    f"Check that every call reaches a base case that returns without calling {name}() again.")
                    caller = frame.f_back
                    if caller is not None and caller.f_code.co_filename == FILENAME:
                        err.line = caller.f_lineno  # point at the recursive call, not at the def
                    raise err
            elif event == "return":  # also fires when a frame exits by an exception
                open_calls[frame.f_code] -= 1
            snapshot(frame, event, arg)
        return tracer

    def watch(fn):
        def wrapper(h, *a):
            heaps.add(id(h))
            keep.append(h)
            return fn(h, *a)
        return wrapper

    error, hints = None, None
    old_out = sys.stdout
    sys.stdout = out
    originals = {f: getattr(heapq, f) for f in HEAPQ_FNS}
    try:
        compiled = compile(code, FILENAME, "exec")
        try:
            hints = analyze(code)
        except Exception:  # hints only improve drawings; never fail the run
            pass
        for f in HEAPQ_FNS:
            setattr(heapq, f, watch(originals[f]))
        sys.settrace(tracer)
        exec(compiled, g)
    except BaseException as e:  # user code may raise anything, incl. SystemExit
        line = getattr(e, "lineno", None) if isinstance(e, SyntaxError) else None
        tb = e.__traceback__
        while tb is not None:
            if tb.tb_frame.f_code.co_filename == FILENAME:
                line = tb.tb_lineno
            tb = tb.tb_next
        line = getattr(e, "line", line)
        error = {"msg": str(e) if isinstance(e, StepLimit) else f"{type(e).__name__}: {e}", "line": line}
    finally:
        sys.settrace(None)
        sys.stdout = old_out
        for f, fn in originals.items():
            setattr(heapq, f, fn)
    return json.dumps({"steps": steps, "error": error, "out": out.getvalue(), "hints": hints})


if __name__ == "__main__":
    # self-check: python3 public/tracer.py
    t = json.loads(run("class N:\n  def __init__(s, v): s.val = v; s.next = None\na = N(1)\na.next = N(2)\na.next.next = a\nprint('hi')\n"))
    assert t["error"] is None, t["error"]
    last = t["steps"][-1]
    assert last["out"] == "hi\n" and last["stack"][0]["name"] == "Global"
    a = last["stack"][0]["locals"]["a"]["r"]
    nxt = last["heap"][str(a)]["v"]["next"]["r"]
    assert last["heap"][str(nxt)]["v"]["next"] == {"r": a}, "cycle should point back"
    t = json.loads(run("def f(n):\n  return 1 if n < 2 else n * f(n - 1)\nx = f(3)\n"))
    assert max(len(s["stack"]) for s in t["steps"]) == 4 and t["steps"][-1]["stack"][0]["locals"]["x"] == 6
    assert [f["n"] for f in max((s["stack"] for s in t["steps"]), key=len)[1:]] == [0, 1, 2], "recursive calls numbered in order"
    t = json.loads(run("while True:\n  pass\n"))
    assert "Line 2 ran" in t["error"]["msg"] and len(t["steps"]) == MAX_STEPS, t["error"]
    t = json.loads(run("def f(n):\n  return f(n + 1)\nf(0)\n"))
    assert "f() was 100 calls deep" in t["error"]["msg"] and t["error"]["line"] == 2 and len(t["steps"]) < 400, t["error"]
    t = json.loads(run("def f(n):\n  return 0 if n == 0 else f(n - 1)\nf(100)\n"))  # 101 open calls
    assert t["error"] is not None
    t = json.loads(run("def f(n):\n  return 0 if n == 0 else f(n - 1)\nf(99)\nf(99)\n"))
    assert t["error"] is None, "open calls are counted down on return"
    t = json.loads(run("x = 1\ny = [][0]\n"))
    assert t["error"]["line"] == 2 and "IndexError" in t["error"]["msg"]
    t = json.loads(run("x = (\n"))
    assert "SyntaxError" in t["error"]["msg"] and t["steps"] == []
    t = json.loads(run("class A:\n  def __init__(s): pass\nclass B:\n  def __init__(s): A()\nB()\n"))
    deepest = max((s["stack"] for s in t["steps"]), key=len)
    assert [(f["name"], f["n"]) for f in deepest[1:]] == [("B.__init__", 0), ("A.__init__", 0)], deepest
    h = analyze("def s(nums, t):\n  l, r = 0, len(nums) - 1\n  while l <= r:\n    mid = (l + r) // 2\n    if nums[mid] == t: return mid\n")
    assert {("s", "nums", "l"), ("s", "nums", "r"), ("s", "nums", "mid")} <= {tuple(p) for p in h["ptr"]} and ("s", "nums", "t") not in {tuple(p) for p in h["ptr"]}, h["ptr"]
    h = analyze("def a(seen, n):\n  seen[n] = 1\ndef b(buckets):\n  for n in buckets[1]:\n    out.append(n)\nclass C:\n  def m(self, i):\n    return self.arr[i]\n")
    assert h["adj"] == [] and ("C.m", "arr", "i") in h["ptr"], "functions are read separately; methods are Class.method"
    h = analyze("def f(x):\n  if p[x] != x: p[x] = f(p[x])\n  return p[x]\nfor v in g[0]:\n  f(v)\nfor w in b[0]:\n  out.append(w)\nq[2 * i + 2] = 0\n")
    assert h["dsu"] == ["p"] and h["adj"] == ["g"] and h["itree"] == {"q": 0}, h
    assert analyze("if dp[n] <= n: pass\n")["dsu"] == [], "only == / != compares mean DSU"
    assert analyze("import heapq\nself.small = []\nheapq.heappush(self.small, 1)\n")["heap"] == ["small"]
    t = json.loads(run("import heapq as hq\nfrom heapq import heappush\nbox = []\nheappush(box, (2, 'a'))\nhq.heappush(box, (1, 'b'))\nplain = [3, 1]\n"))
    last = t["steps"][-1]
    assert last["heap"][str(last["stack"][0]["locals"]["box"]["r"])].get("h") == 1, "heapq use marks the list"
    assert "h" not in last["heap"][str(last["stack"][0]["locals"]["plain"]["r"])]
    assert isinstance(heapq.heappush, types.BuiltinFunctionType), "heapq restored after the run"
    t = json.loads(run("x = 1\nprint(to_list(build_list([1])))\n"))
    assert t["out"] == "[1]\n" and list(t["steps"][-1]["stack"][0]["locals"]) == ["x"], t["steps"][-1]
    t = json.loads(run("box = [0, 2, 0]\nok = all(v == 0 for v in box)\n"))
    marks = [f["iters"] for s in t["steps"] for f in s["stack"] if f.get("iters")]
    assert list(dict.fromkeys(tuple(m[0][1:]) for m in marks)) == [(0, "v"), (1, "v")] and all(".0" not in f["locals"] for s in t["steps"] for f in s["stack"]), marks
    t = json.loads(run("q = (3, 4)\nit = iter(q)\nnext(it)\n"))
    assert t["steps"][-1]["stack"][0].get("iters", [[0, 0, "it"]])[0][1:] == [0, "it"] and "it" in t["steps"][-1]["stack"][0]["locals"], t["steps"][-1]
    print("tracer ok")

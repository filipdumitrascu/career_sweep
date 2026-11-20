# CareerSweep

www.careersweep.com is a private code visualizer, **See Your Code**: paste Python and step through it line by line,
with the call stack and the data structures drawn (arrays, hash maps, linked lists, trees, graphs, heaps, union-find,
grids, recursion trees). The site asks for a password; only the owner uses it.

The project also contains a **job scraper** (CareerSweep's original job search). It is archived: its code is kept,
but it is not part of the site, does not run, and its database is empty.

## The visualizer

```
Monaco editor ──postMessage──▶ Web Worker (public/py-worker.js)
                               Pyodide 0.27.2 (CPython 3.12 in WebAssembly, from the jsdelivr CDN)
                               runs public/tracer.py: run(code) → one snapshot per line, call and return
◀── JSON ── lib/structures.ts decides what each value is → components/Viz.tsx draws it (HTML/SVG)
```

- The code runs in the browser, so the site has no server cost. Prev / Next / Play and ← / → move through the run;
  drag the panel edges to resize. A run stops after 3,000 steps or 15 seconds (the page kills and restarts the worker).
- What gets drawn depends on the data's shape and the code's syntax, never on names: a field pointing to the same
  class is a link (1 → linked list, 2 → binary tree, in-degree > 1 → graph), a list passed to `heapq` is a heap, ints
  used as indexes are pointers, `parent[x] != x` is union-find, `tree[2*i]` is a segment tree, and a loop's iterator
  is a pointer on the list it walks.

| File | What |
|---|---|
| `web/app/page.tsx` | The only page: the visualizer at `/` (`/visualize` redirects there) |
| `web/components/Visualizer.tsx`, `Viz.tsx` | Editor and player; the drawings |
| `web/lib/structures.ts` | Decides what each value is (pure, tested) |
| `web/public/py-worker.js`, `tracer.py` | Python in the browser |
| `web/app/visualizer.css` | Dark styles, all scoped to `.app` |
| `web/proxy.ts`, `web/lib/auth.ts` | The password check |
| `web/tests/` | Tracer, structure and password tests |

**Password:** `web/proxy.ts` asks for HTTP Basic Auth on every request. The password is the Vercel environment
variable `SITE_PASSWORD` (Production and Preview; any user name works). Without it set, nobody gets in. To open the
site to everyone, delete `web/proxy.ts`.

**Hosting:** Vercel, free Hobby plan, Root Directory `web`. Domain careersweep.com at Cloudflare Registrar; DNS at
Cloudflare with two `CNAME` records (`@` and `www`) to Vercel, proxy off (grey cloud). Main address
`www.careersweep.com`.

### Run it locally

```bash
cd web && npm install
SITE_PASSWORD=dev npm run dev   # http://localhost:3000, log in with any name and "dev"
npm test                        # tracer self-check + structure and password tests (needs python3)
npx tsc --noEmit && npx eslint .
```

Workflow for a change: branch → change → test locally → push the branch (Vercel gives a preview link) → merge to `main`.

## The archived job scraper

It read the careers sites of large companies every day (Google, Microsoft, Amazon and ~55 others) through one
reader per hiring platform, extracted level, role, work mode, skills, degree, years and salary from each ad with
rules (no AI), and stored the jobs in Supabase Postgres for a search page with filters, job and company pages.

| Where | What |
|---|---|
| `scraper/` | The Python scanner: `run.py`, `readers/` (one file per hiring platform), `normalize.py`, `salary.py`, `geo.py` |
| `scraper/companies.toml` | The companies it reads |
| `scraper/companies_blocked.toml` | Workday companies, set aside: Workday answers the scanner with a Cloudflare bot check |
| `web/archive/jobs/` | The website part (search page, job and company pages, API, SQL), not imported by the site |
| `db/` | `schema.sql` for a fresh database; `migrations/` |
| `.github/workflows/scrape.yml` | The scan; its daily schedule is commented out, "Run workflow" still works |

**To restart it:** follow `web/archive/jobs/README.md` (refill the database with "Run workflow", move the pages
back, set `DATABASE_URL` in Vercel). The scanner on its own:

```bash
python3 -m venv .venv && .venv/bin/pip install -r scraper/requirements.txt
.venv/bin/python -m scraper.test_normalize            # rule tests
DATABASE_URL=… .venv/bin/python -m scraper.run uipath  # scan some companies (no names = all)
```

## Secrets

`SITE_PASSWORD` (Vercel) and, for the archived scraper, `DATABASE_URL` (GitHub Actions secrets). Neither is ever
in git: `.gitignore` blocks `.env*`.

Full history of decisions, rules and known quirks: `HISTORY.md`.

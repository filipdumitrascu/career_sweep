# CareerSweep

**Every job in one place, and your code drawn step by step.** CareerSweep has two tools for CS students and developers:

- **Apply** (`/apply`): CareerSweep reads the careers sites of large companies every day and puts all their open jobs
  into one fast, searchable page. Each job links to the official job page, where people apply.
- **Visualize** (`/visualize`, "See Your Code"): paste Python and step through it line by line, with the call stack
  and data structures drawn (arrays, hash maps, linked lists, trees, graphs, heaps, union-find, grids, recursion
  trees). The code runs in the visitor's browser, so it costs nothing to host.

The home page (`/`) introduces both. Old search links (`/?q=java…`) redirect to `/apply?q=java…`.

Live: https://www.careersweep.com (November 2026: 72 companies; phase 1 ended with 42 companies, ~60,000 jobs, 84 MB of the free 500 MB).

## What users can do

- **Search** by title, skill or company (matches any word anywhere, e.g. "software" finds "Senior Software Engineer").
- **Filter** by location (type a city or country), company, experience level, role, work mode (on-site / hybrid /
  remote), employment (full-time / part-time / fixed-term), degree and posting date. Sort newest or oldest first.
- See each job's **level, work mode, skills, degree, years asked and salary** (when the ad states it, gross, in
  the ad's currency), then **Apply** on the company's site.
- Share any search: all filters live in the page address.
- Open **one page per job** (`/jobs/123-title`) and **one page per company** (`/companies/google`) with its offices
  and latest jobs. Search engines can list these pages (sitemaps + schema.org `JobPosting` markup).
- Read **About / Contact**, or **suggest a company** to add (by email to careersweep.contact@gmail.com).

- **Visualize code:** Prev / Next / Play and ← / → move through the run; drag the panel edges to resize. A run stops
  after 3,000 steps or 15 seconds.

## Companies

Accenture (15 countries), Adobe, Adyen, Airbnb, Alchemy, Amazon, Analog Devices, Apple, Atlassian, BCR, Bitdefender, Bolt,
Booking.com, BorgWarner, Bosch, Cisco, Cloudflare, Continental, CrowdStrike, Databricks, Datadog, Deutsche Bank, DRW,
eMAG, Electronic Arts, Endava, EPAM, Ericsson, Garmin, Globant, Google, HP, Hudson River Trading, IBM, IMC Trading,
Infineon, ING, Intel, Jane Street, JetBrains, Jump Trading, Keysight, Lenovo, Libra Bank, LSEG, Luxoft, Microchip,
Microsoft, Nagarro, Netflix, Nokia, NVIDIA, NXP, OpenAI, Optiver, Oracle, Orange, Procter & Gamble, Renault Group, Salesforce,
Schwarz Digits (the former Schwarz IT), Spotify,
Stripe, Susquehanna (SIG), Synopsys, Thales, Ubisoft, UiPath, Veridion, Vodafone, Wise, Zalando.

## How it works

```
GitHub Actions, every day 07:00 Romania time
  └─ scraper/run.py, for each company in scraper/companies.toml:
       1. list its open jobs through its hiring platform's reader (scraper/readers/)
       2. fetch details only for jobs that are new, or were read with older rules
       3. read level, role, work mode, office days, degree, years, skills, salary, city from the text
          (scraper/normalize.py, salary.py, geo.py); the description itself is not stored
       4. save (insert or rewrite), delete jobs no longer listed, refresh location lists
            │
            ▼
Supabase Postgres (free plan, ~570 bytes per job)
            ▲
            │  /api/jobs, /api/jobs/[id], /api/facets  (answers cached by Vercel's CDN for 1 hour)
            │  job, company and companies pages (server-rendered, cached in memory for hours)
Vercel (free Hobby plan): static Explore page; the browser fetches jobs as you filter
```

| Folder | What's inside |
|---|---|
| `scraper/` | Python scanner. `readers/` has one file per hiring platform: Workday (splits companies above 2,000 jobs, e.g. NVIDIA), Greenhouse, SmartRecruiters, Ashby, Lever (Spotify), Eightfold (Microsoft, Ericsson, Infineon, Vodafone, Netflix), Oracle Cloud (Oracle, Nokia), Phenom (Thales, Orange), Avature (Lenovo, EA), Radancy (Synopsys, ING), SuccessFactors (BCR), Jibe/iCIMS (Booking.com, SIG, Keysight, Garmin), `jsonld` for sites with schema.org job pages (Luxoft), `schwarz` (Schwarz Group sites: search API + job sitemaps), plus company-specific ones (Amazon, Apple, Atlassian, Google, IBM, Accenture, EPAM, Globant, Bolt, Zalando) and `htmlpage` for small sites with plain job links (Veridion, Libra Bank) |
| `web/` | Next.js 16 website: `app/page.tsx` (home), `app/apply` + `app/explore.tsx` (job search), `app/jobs/[id]`, `app/companies/`, `app/about`, `app/suggest` (pages), `app/filters.tsx` (filters), `app/nav.tsx` (header), `app/api/` (data endpoints), `app/*sitemap.ts` + `robots.ts` (for search engines), `lib/` (SQL, filter logic, labels) |
| `web/app/visualize`, `web/components/`, `web/lib/structures.ts`, `web/public/` | See Your Code: `Visualizer.tsx` (editor, player), `Viz.tsx` (drawings), `structures.ts` (decides what each value is; pure, tested), `py-worker.js` + `tracer.py` (Python in the browser), `visualizer.css` (dark styles, all scoped to `.app`) |
| `db/` | `schema.sql` for a fresh database; `migrations/` for changes to the live one |
| `.github/workflows/scrape.yml` | The daily scan |

**Why it's fast:** the page is static, so it loads instantly. Each filter change is one small API request;
quick clicks are merged into one. Repeated searches come from Vercel's CDN without touching the database.
Search uses a trigram index, locations use GIN indexes, and the filter lists are precomputed after each scan.

**How the visualizer works:**

```
Monaco editor ──postMessage──▶ Web Worker (public/py-worker.js)
                               Pyodide 0.27.2 (CPython 3.12 in WebAssembly, from the jsdelivr CDN)
                               runs public/tracer.py: run(code) → one snapshot per line, call and return
◀── JSON ── lib/structures.ts decides what each value is → components/Viz.tsx draws it (HTML/SVG)
```

The page kills and restarts the worker after 15 s (the only way to stop a runaway builtin). Playback replays the
recorded trace. What gets drawn depends on the data's shape and the code's syntax, never on names: a field pointing to
the same class is a link (1 → linked list, 2 → binary tree, in-degree > 1 → graph), a list passed to `heapq` is a
heap, ints used as indexes are pointers, `parent[x] != x` is union-find, `tree[2*i]` is a segment tree.

## Secrets

The only secret is `DATABASE_URL` (it contains the database password). It lives in GitHub Actions secrets,
Vercel's environment variables, and optionally a root `.env` on your machine. It is never in git:
`.gitignore` blocks `.env*`, and `.env.example` shows only the name.

## Setup from zero

1. **Supabase:** create a free project (EU region). In the SQL editor, run `db/schema.sql`. Copy the connection
   string from **Connect → Transaction pooler** (port 6543); use a password with only letters and digits.
2. **GitHub:** add the repository secret `DATABASE_URL`, then **Actions → Daily job scan → Run workflow**.
   The first fill takes 1–3 hours; failures are emailed to you.
3. **Vercel:** import the repo, Root Directory `web`, environment variable `DATABASE_URL` (Production and
   Preview), Function Region next to the database (e.g. Dublin `dub1`). With a custom domain, also set
   `SITE_URL` (Production) to the main address, e.g. `https://www.careersweep.com`.

## Local development

```bash
docker run -d --name careersweep-db -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=careersweep -p 54329:5432 postgres:17-alpine
docker exec -i careersweep-db psql -U postgres -d careersweep < db/schema.sql
export DATABASE_URL=postgresql://postgres:postgres@localhost:54329/careersweep

python3 -m venv .venv && .venv/bin/pip install -r scraper/requirements.txt
.venv/bin/python -m scraper.test_normalize    # rule tests
.venv/bin/python -m scraper.run adobe uipath  # scan some companies (no names = all)

cd web && npm install
echo "DATABASE_URL=$DATABASE_URL" > .env.local
npm run dev                                   # http://localhost:3000
npm test                                      # visualizer: tracer self-check + structure tests (needs python3)
```

The visualizer needs no database: `/visualize` works even without Docker.

Workflow for a change: branch → change → test locally → push the branch (Vercel gives a preview link) → merge to `main`.

## Changing things safely

- **Database change:** add `db/migrations/NNN_name.sql`, run it in Supabase **first**, then push the code.
- **Extraction rule change** (level, salary, city…): bump `RULES_VERSION` in `scraper/normalize.py`. The next scan
  rewrites every job with the new rules, with no downtime.
- **New company on a known platform:** add a block to `scraper/companies.toml`. Signs of a known platform:
  `myworkdayjobs.com`, `greenhouse.io`, `smartrecruiters.com`, `ashbyhq.com`, `jobs.lever.co`, an Eightfold `/careers/job/` site,
  an iCIMS site whose `/api/jobs` answers JSON (Jibe), job pages with schema.org `JobPosting` data (`jsonld`),
  `oraclecloud.com` (Oracle Cloud), a `/widgets` endpoint (Phenom), `/en_US/careers/SearchJobs` (Avature),
  `/search-jobs/` (Radancy), `/go/.../` or `/search/?q=` with a jobs table (SuccessFactors). A small site with plain
  job links can use `htmlpage`. Otherwise it needs a new reader in `scraper/readers/`.
- **Finding where a site loads its jobs:** open its careers page with the browser's developer tools → Network tab
  and look for a request that returns the job list (that's how the readers above were found).
- **Starting a scan by hand:** use **Run workflow**. "Re-run jobs" repeats an old commit.

## Data rules

- Jobs that disappear from a company's site are deleted. If a company's list suddenly shrinks by more than half,
  nothing is deleted that day (more likely a broken scan).
- Unknown values stay unknown (no guessing); filters keep jobs that don't state a degree.
- Salary is shown only when the ad states it, gross, in the ad's currency.
- The posting date is shown only when the company states it; jobs without one are listed after dated jobs.

## What's next (in order)

Each step: ask Claude to build it, test locally, push a branch, check the Vercel preview, merge.

**Done (October 2026): make the site worth visiting**

1. ✅ **Company pages** (`/companies`, `/companies/google`): offices with job counts and the latest jobs.
2. ✅ **One page per job + SEO:** `/jobs/123-title` with schema.org `JobPosting` markup, `sitemap.xml` (main and
   company pages), `/jobs/sitemap/N.xml` (jobs, 20,000 per file) and `robots.txt`. Next: submit the site in
   Google Search Console (see below).
3. ✅ **About / Contact** (`/about`) and **Suggest a company** (`/suggest`): both point to the email address
   careersweep.contact@gmail.com (`CONTACT_EMAIL` in `web/lib/labels.ts`). No messages are stored in the database.
4. ✅ **27 more companies:** NVIDIA, Apple, Netflix, Spotify, Airbnb, Atlassian, Datadog, Databricks, Cloudflare,
   JetBrains, OpenAI, Jane Street, Hudson River Trading, Jump Trading, Optiver, IMC, DRW, SIG, Booking.com, Wise,
   Adyen, Zalando, Keysight, Garmin, Luxoft, EPAM, Libra Bank; Accenture now reads 15 countries (India left out:
   10,000+ jobs).
5. ✅ **Workday >2,000 upgrade:** above 2,000 jobs the Workday reader splits by a filter (NVIDIA: job family).

**Still pending companies, and why:**
- Bot protection (would need a real browser in the scanner): Meta, Uber, Citadel, Bloomberg, Revolut, Klarna, SAP,
  Cognizant, Forvia/Hella, Banca Transilvania.
- No public job list found: Shopify (35 roles on its page, no board), Two Sigma (answers 404 to readers), Softwire
  (roles only in a React data stream), Amiq (no careers list), Raiffeisen (posts only on eJobs), Société Générale
  (Taleo with a token step).
- Too heavy for free scanning: Siemens (24,000+ jobs, 2.4 MB per job page).

**Storage budget (stay on Supabase's free 500 MB):** ~60,000 jobs took ~84 MB (≈1.4 KB per job with indexes),
so the free plan fits roughly 300,000 jobs. Round 3 adds ~23,000 jobs (~32 MB). Keep ~100 MB spare for rewrites
and growth. Prefer companies people search for over companies with thousands of niche roles; check the size in
Supabase (Reports → Database) after each batch. Only move to Supabase Pro (~$25/month) if the site earns money.

**Then: go public**

6. ✅ **Domain** careersweep.com, bought 22 Oct 2026 at Cloudflare Registrar (~$10/year, auto-renew, WHOIS privacy).
   DNS at Cloudflare: two `CNAME` records (`@` and `www`) to Vercel, **proxy off (grey cloud)**: Vercel already
   provides HTTPS, CDN and DDoS protection. Main address `www.careersweep.com`; `careersweep.com` and
   `careersweep.vercel.app` redirect to it (308). Vercel env var `SITE_URL=https://www.careersweep.com`
   (sitemaps, canonical links and job markup use it). Next: **Google Search Console** (Domain property, submit
   `sitemap.xml` and `jobs/sitemap/0.xml`…) and **Bing Webmaster Tools** (import from Search Console).
7. **Promote and measure** for 2–3 months: friends, university groups, Romanian developer communities, Reddit.
   Watch Vercel Analytics. Decide on the next steps based on real traffic.
8. **Login (phase 2, step H):** Supabase Auth (Google + email), profile page, saved jobs, admin page.

**Then: earn money (only if traffic justifies it)**

9. **Company (SRL)** with an accountant: needed to receive ad and subscription income.
10. **Legal and GDPR:** privacy policy, terms and conditions, cookie consent banner (required for ads in the EU),
    and a check of each careers site's terms of use for automated reading.
11. **Move hosting to Cloudflare** (~$5/month): Vercel's free plan forbids commercial use (ads or payments).
12. **Ads** (e.g. Google AdSense). Ad blockers (uBlock Origin and others): detect them and show a polite message
    asking to allow ads or try Pro. Don't try to bypass blockers: it's an arms race and can break ad networks' rules.
13. **Pro with Stripe (phase 2, step I):** monthly plan with **no ads + email job alerts**. Admins can grant Pro.
14. **Daily email digest (phase 2, step J):** new jobs matching each user's saved searches (free email tier first).

**Easy to forget**

- **Watch the free limits** as companies grow: GitHub Actions minutes (3,000/month on Pro), Supabase storage,
  Vercel Analytics events. Each is visible in its dashboard.
- **Failure emails:** keep GitHub's "failed workflow" emails on; a company whose site changes will break its reader.
- **Purge the Vercel cache after the daily scan,** so new jobs appear immediately (today: up to 1 hour late).
- **Backups:** not needed for jobs (the scan can rebuild them), but needed once users and accounts exist.
- **Trademark check** for "CareerSweep" (TMview) before spending on marketing.

Full history of decisions: `docs/HISTORY.md` (§14: state at the end of phase 1; §16: pages, SEO and 27 more companies;
§19: merging See Your Code into the site).
Rules and known quirks: `docs/HISTORY.md` §17.

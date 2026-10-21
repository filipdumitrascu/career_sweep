# CareerSweep

**Every job in one place.** CareerSweep reads the careers sites of large companies every day and puts all their
open jobs into one fast, searchable page. Each job links to the official job page, where people apply.

Live: https://careersweep.vercel.app (end of phase 1, October 2026: 42 companies, ~60,000 jobs worldwide, 84 MB of the free 500 MB).

## What users can do

- **Search** by title, skill or company (matches any word anywhere, e.g. "software" finds "Senior Software Engineer").
- **Filter** by location (type a city or country), company, experience level, role, work mode (on-site / hybrid /
  remote), employment (full-time / part-time / fixed-term), degree and posting date. Sort newest or oldest first.
- See each job's **level, work mode, skills, degree, years asked and salary** (when the ad states it, gross, in
  the ad's currency), then **Apply** on the company's site.
- Share any search: all filters live in the page address.

## Companies

Accenture (Romania), Adobe, Amazon, Analog Devices, BCR, Bitdefender, Bolt, BorgWarner, Bosch, Cisco, Continental,
CrowdStrike, Deutsche Bank, eMAG, Electronic Arts, Endava, Ericsson, Globant, Google, HP, IBM, Infineon, ING, Intel,
Lenovo, LSEG, Microchip, Microsoft, Nagarro, Nokia, NXP, Oracle, Orange, Renault Group, Salesforce, Stripe,
Synopsys, Thales, Ubisoft, UiPath, Veridion, Vodafone.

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
Vercel (free Hobby plan): static Explore page; the browser fetches jobs as you filter
```

| Folder | What's inside |
|---|---|
| `scraper/` | Python scanner. `readers/` has one file per hiring platform: Workday, Greenhouse, SmartRecruiters, Ashby, Eightfold (Microsoft, Ericsson, Infineon, Vodafone), Oracle Cloud (Oracle, Nokia), Phenom (Thales, Orange), Avature (Lenovo, EA), Radancy (Synopsys, ING), SuccessFactors (BCR), plus company-specific ones (Amazon, Google, IBM, Accenture, Globant, Bolt) and `htmlpage` for small sites with plain job links (Veridion) |
| `web/` | Next.js 16 website: `app/explore.tsx` (page), `app/filters.tsx` (filters), `app/api/` (data endpoints), `lib/` (SQL, filter logic, labels) |
| `db/` | `schema.sql` for a fresh database; `migrations/` for changes to the live one |
| `.github/workflows/scrape.yml` | The daily scan |

**Why it's fast:** the page is static, so it loads instantly. Each filter change is one small API request;
quick clicks are merged into one. Repeated searches come from Vercel's CDN without touching the database.
Search uses a trigram index, locations use GIN indexes, and the filter lists are precomputed after each scan.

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
   Preview), Function Region next to the database (e.g. Dublin `dub1`).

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
```

Workflow for a change: branch → change → test locally → push the branch (Vercel gives a preview link) → merge to `main`.

## Changing things safely

- **Database change:** add `db/migrations/NNN_name.sql`, run it in Supabase **first**, then push the code.
- **Extraction rule change** (level, salary, city…): bump `RULES_VERSION` in `scraper/normalize.py`. The next scan
  rewrites every job with the new rules, with no downtime.
- **New company on a known platform:** add a block to `scraper/companies.toml`. Signs of a known platform:
  `myworkdayjobs.com`, `greenhouse.io`, `smartrecruiters.com`, `ashbyhq.com`, an Eightfold `/careers/job/` site,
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

## What's next (in order)

Each step: ask Claude to build it, test locally, push a branch, check the Vercel preview, merge.

**Now: make the site worth visiting (free)**

1. **Company pages** (`/companies/google`): all of a company's jobs and offices.
2. **One page per job + SEO:** each job at its own address with schema.org `JobPosting` markup, plus a
   `sitemap.xml`, so Google can list CareerSweep jobs in search results (free visitors). The site is one page
   today, so Google can't see individual jobs.
3. **About / Contact page.** (Visitor statistics: Vercel Web Analytics is already added.)
4. **More companies that attract visitors** (see the storage budget below):
   - Big tech: NVIDIA (needs the Workday >2,000 upgrade), Apple, Netflix, Meta (likely blocked), Spotify,
     Airbnb, Uber, Booking.com, Atlassian, Datadog, Databricks, Cloudflare, Shopify, JetBrains, OpenAI.
   - Trading / quant: Jane Street, Citadel, Two Sigma, Hudson River Trading, Jump Trading, Optiver, IMC Trading,
     DRW, Susquehanna (SIG), Bloomberg.
   - Europe / fintech: Revolut, Wise, Klarna, Zalando, Adyen, plus the pending Romanian ones (`docs/HISTORY.md` §12: SAP, Cognizant, Siemens, Keysight,
     Société Générale, Softwire, Luxoft, EPAM, Garmin, Forvia/Hella, Revolut, Banca Transilvania, Libra Bank, Amiq,
     Raiffeisen).
   - For each: find its platform (one line if Workday, Greenhouse, SmartRecruiters, Ashby, Eightfold, Oracle Cloud,
     Phenom, Avature, Radancy, SuccessFactors), otherwise decide whether it's worth a reader.
5. **Workday >2,000 upgrade:** split big Workday companies (NVIDIA, Accenture globally) by a facet.

**Storage budget (stay on Supabase's free 500 MB):** ~60,000 jobs take ~84 MB (≈1.4 KB per job with indexes),
so the free plan fits roughly 300,000 jobs. Keep ~100 MB spare for rewrites and growth: room for about **200,000
more jobs**. Prefer companies people search for over companies with thousands of niche roles; check the size in
Supabase (Reports → Database) after each batch. Only move to Supabase Pro (~$25/month) if the site earns money.

**Then: go public**

6. **Buy the domain** careersweep.com (Cloudflare Registrar, ~$10/year) and connect it to Vercel.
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

Full history of decisions: `docs/HISTORY.md` (§14: state at the end of phase 1, all 42 companies and 17 readers).
Notes for Claude Code: `docs/CLAUDE.md`.

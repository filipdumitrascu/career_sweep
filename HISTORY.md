# How CareerSweep was built (phase 1, 18–22 October 2026)

This is the story of the project in order: what was asked, what was decided and why, what was built, what
broke, and how it was fixed. "You" is the owner; "I" is Claude, the coding assistant.

---

## 1. The idea and the plan (no code yet)

**What you asked for:** a better youllgetit.eu / resumax.ai. One page ("Explore") that lists engineering jobs
(later every field) from big companies (Google, Amazon, Microsoft, Adobe…) and smaller ones, first in Bucharest,
then worldwide. Rich filters, an "Apply" button that goes to the official job page, refreshed daily.

**Key decisions in that first discussion:**
- **Read hiring platforms, not companies.** Most companies use the same few hiring systems (Workday,
  Greenhouse, SmartRecruiters…), which publish job lists as data. One reader per platform means adding a
  company is usually one line of configuration. The big companies with their own sites (Google, Amazon,
  Microsoft) get one custom reader each.
- **Extract the filter fields with rules first,** and use AI only later as a fallback, because cost matters.
  "Unknown" is a valid value: better than a wrong guess.
- **Separate filters** for seniority, years of experience and role family, instead of one mixed list.
- **No "New" badge.** You preferred the exact posting date plus sorting newest/oldest.
- **Phases.** Phase 1: scanner, database and Explore page. Phase 2: accounts (free / Pro / admin; you're always
  Pro and can grant Pro), profile, Stripe subscription, daily email digest.
- **Everything at the lowest cost.** Free plans, and secrets never shown to anyone, including me.

**Side discussions** (not code): learning by doing vs taking courses first (learn as you go, but never accept
code you can't explain), keeping control of the project (all accounts in your name), an SRL later, a
company-level Gmail, and the name: JobAtlas first, later **CareerSweep** after you checked domain availability.

## 2. Phase 1, first version (local only)

**Choices:** Python for the scanner (best scraping tools), Next.js for the website, Postgres for data.

1. **Probing the real sites.** Before writing readers, I called each platform's endpoint by hand to see its
   real data format:
   - **Workday** (Adobe, CrowdStrike, NXP): a list API plus a detail API per job.
   - **Greenhouse** (Stripe): everything in one request.
   - **SmartRecruiters** (Endava, Continental, Bosch, Ubisoft).
   - **Amazon:** its search JSON stops at 10,000 results, so the reader queries per country, and splits the US
     by business category.
   - **Google:** no API; the job list is embedded in each results page as positional arrays.
   - **Microsoft:** the Eightfold API behind its careers site.
2. **Files created:**
   - `scraper/fetch.py`: HTTP with retries.
   - `scraper/readers/*.py`: the readers.
   - `scraper/normalize.py`: the extraction rules for level, role family, work mode, office days, employment
     type, degree and years.
   - `scraper/geo.py`: country detection from free text.
   - `scraper/run.py`: the scan loop.
   - `scraper/companies.toml`: the list of 11 companies.
   - `db/schema.sql`
   - `scraper/test_normalize.py`: rule tests.
   - The Next.js app (`web/`), with the Explore page rendered on the server.
3. **How the scan works:** fetch details only for jobs not yet stored. Mark jobs that disappeared. Never mass-delete
   if a list suddenly shrinks by more than half (a broken scan, not real closures).
4. **Fixes found by testing on real data:**
   - Stripe's "Remote" sits in the location, not the title.
   - Some cities need hints ("NYC" → US).
   - "hybrid cloud" isn't a work mode, and "MS Office" isn't a master's degree.
   - Stated office days beat a site's own label (Microsoft labels hybrid jobs "onsite").
5. **First full scan:** about 34,500 jobs. Microsoft returned "403" when asked for 4 job details at once, so its
   details are now fetched one at a time with a short pause.
6. **Screenshots** in a headless browser caught three bugs: stretched logos, the detail panel sitting too low, and
   a country name that differed between server and browser (a hydration mismatch). All three were fixed.

## 3. A detour that was removed

You wanted a dataset for a university course (salary prediction). I built salary extraction and a CSV export,
and checked the results: about 15,900 jobs had salaries, mostly US ads. Then you decided to focus on the website
only, and **that code and the data folder were deleted**. The salary rules were rewritten into the scanner later
(section 9).

## 4. Making the data fit the free database

- **Deleting instead of hiding:** you wanted jobs that disappear from a company's site to be deleted, so the
  "closed" columns were removed.
- **Not storing descriptions:** 36,000 jobs took 380 MB of Supabase's 500 MB free limit. You pointed out users
  read the full ad on the company's site anyway. So the scanner now *reads* each description (to extract the
  fields) but *stores* only the fields, plus a new **skills** list. Result: **570 bytes per job instead of about
  10,000 (25 MB in total)**, room for several hundred thousand jobs.

## 5. Hosting decisions (with current prices checked)

- **Supabase over Neon:** same 500 MB free storage, but no monthly compute-hour limit, and free user accounts
  for phase 2.
- **Vercel now, Cloudflare later:** Vercel's free plan is fine while there's no money involved. Cloudflare
  (~$5/month) is cheaper once you charge, but its free plan is likely too small for Next.js.
- **GitHub Actions** runs the daily scan for free.
- **The repo stays on your personal GitHub account:** Vercel's free plan can't deploy private repos owned by an
  organization.
- **No open-source license:** code without a license is "all rights reserved", right for a private,
  commercial project.
- **Secrets:** a rule in `.claude/settings.json` blocks me from reading `.env*` files. The connection string
  lives only in GitHub, Vercel and your own files. `.env.example` lists only the name.

**Deployment problems along the way:**

| Problem | Cause | Fix |
|---|---|---|
| Scan couldn't connect | The *direct* Supabase connection only works over IPv6, which GitHub doesn't have | Use the **transaction pooler** |
| Connection string broken | The password contained `@` | Reset to letters and digits only |
| Warnings in the log | Node 20 deprecation | Updated the workflow actions |

## 6. The speed problem (the biggest effort)

You found the live site slow, with freezes and "server error" pages. It took several rounds, each one measured:

1. **Too much work per click.** Every click rebuilt the whole page on the server and recounted all jobs per
   company and per country (about 100 ms), plus a total count that blocked the index (39 ms). Search read every
   row (153 ms). Fixes:
   - Precomputed counts ("materialized views" refreshed after each scan): **0.1 ms**.
   - A separate count query.
   - A trigram index on a pre-lowercased `search_text` column: **10 ms**.
2. **Requests hanging for 300 seconds.** Vercel freezes idle servers, and a database connection left open across
   a freeze can die silently. Fix: close idle connections after 5 seconds and give up connecting after 10.
3. **Bursts of about 25 requests.** Next.js was preloading ("prefetching") every job card link in the
   background: about 150 database queries per page view, which exhausted Supabase's free connection pool.
   Fix: prefetching turned off. The country filter was also rewritten to use its index.
4. **Still not smooth with fast clicking.** So the architecture changed:
   - The page is now **static** (loads instantly).
   - The browser fetches jobs from small **API endpoints**.
   - Fast clicks are **merged into one request**, and outdated requests are **cancelled**.
   - **Vercel's global network (CDN) caches each answer for an hour.** Data only changes daily, so a repeated
     search never reaches the database.
   - Tested with 8 clicks in a third of a second: **1 request**.

   After this, you confirmed **no more timeouts**.

**Joins and N+1:** a job list is one query that joins jobs with companies, plus one count. There's never one
query per job.

## 7. UI changes, round by round (based on your feedback)

- **Search box:** "Search jobs by title, skill or company", not engineering-only. Site tagline changed to
  "Every job in one place" (clearer for marketing).
- **Location:**
  - First a continent → country → city tree.
  - The tree would be huge (Google alone: 254 cities, 145 in the US), so I proposed a search-first box with
    suggestions.
  - Finally, as you asked, a **plain search box** ("City or country"), like Google: matches appear only when
    you type, names starting with your text first, then by number of jobs.
  - City names are extracted at scan time and stored as "Country:City" pairs.
- **Countries:** no counts and no flags (flag emojis show as letters on Windows).
- **Companies:** searchable list with logos, no counts. Amazon uses its careers logo.
- **Role:** searchable alphabetical list, ready for medicine, law, architecture later.
- **Work mode:** the office-days dropdown was removed; on-site / hybrid / remote is enough.
- **Experience:**
  - The levels became Intern / Trainee, Entry / Junior, Mid, Senior, Staff / Principal, Lead / Manager and
    Director / Executive. No separate C-suite level: companies rarely post those jobs publicly.
  - You found that "Intern" plus "8+ years" still returned results. That exposed real bugs: "International"
    matched "intern", and "18 years of age" was read as experience. Both are fixed.
  - The two experience filters contradicted each other, so **"My experience" was removed**.
  - Intern is now only a level, not also an employment type.
  - "Contract" became **"Fixed-term / Contract"**.
- **Salary** on every card and in the details, last, in the ad's currency, before tax. Otherwise
  "Salary not listed".
- **Explanation text** under the filters: removed as unnecessary.
- **Logo:** bigger.

## 8. Data integrity: the "old scanner" problem and self-repair

After a full refill, the live site showed no search results, no cities and no salaries. The job IDs proved the
bulk of the rows had been written by **an older scanner version** (from before search text and cities existed),
while the GitHub code was correct. Two GitHub details also confused things:
- **"Re-run jobs" repeats the old commit;** only "Run workflow" uses the latest code.
- **A run started a moment before a push uses the previous commit.**

**Fix, so this can never silently happen again:**
- The scanner rewrites (upserts) rows instead of skipping them.
- Each row stores the **`rules_version`** that read it.
- Any job read with older rules (or by an older scanner) is fetched again and rewritten on the next scan.
  There's no deleting and refilling anymore, and the site stays online.
- **Changing a rule now only needs `RULES_VERSION` bumped.**

## 9. Salary

The salary rules from section 3 came back, as a scanner module (`scraper/salary.py`). They handle:
- ranges, "starts at", hourly / monthly / yearly pay
- currencies by symbol, code and country ("$" in Canada means CAD)
- European number formats ("2.800,-")
- Romanian, Portuguese and Spanish wording

They skip sign-on bonuses, "$2.5 billion" and damages amounts. Example: Adobe's Bucharest internship shows
**RON 130,000 / year**.

## 10. More companies

- **eMAG** (Greenhouse, one line), with a default country for locations like "Headquarters eMAG Group".
- **Eightfold reader:** the Microsoft reader became general and now also serves **Ericsson, Infineon and
  Vodafone**. It uses the "standardized" location field, which has the same format on every Eightfold site.
- **Ashby reader** (new): **UiPath**.
- **Workday, one line each:** **HP, Cisco, Intel, Analog Devices, Salesforce, LSEG, Microchip, Deutsche Bank**.
- **City detection made robust** for the many location formats: "Bucharest - street name", "US, Oregon,
  Hillsboro", "United Kingdom, Edinburgh, …", building codes, "Cluj" = "Cluj-Napoca".
- **Not added yet:**
  - They need new readers: Siemens and Lenovo (Avature), SAP and BT (SuccessFactors), Keysight (iCIMS),
    Orange (Phenom), Oracle (Oracle Cloud), IBM, Apple.
  - Platform unknown: Bitdefender, Veridion, Bolt, Softwire, Revolut, Nokia, Dell, EA, Luxoft, BCR.
  - Thales: Workday with more than 2,000 jobs, which needs a reader upgrade.

## 11. Two fixes after scaling up

- **The run died when Microsoft took 30 minutes.** The scanner held one database connection for the whole run,
  and Supabase's pooler closes idle connections, so saving Microsoft's results failed ("SSL error: unexpected
  eof") and every company after it was skipped. Now the scanner opens a short connection only to read or save,
  never while fetching from company sites, and a failing company never stops the others.
- **Interns with 8+ years:** "International" matched "intern" and "18 years of age" was read as experience. Rules
  fixed, and `rules_version` re-read every stored job with the new rules without emptying the table.

## 12. Romanian employers, round 2 (18 more companies, 42 in total)

You asked for a long list of companies with jobs in Romania. Nothing was removed: companies with few Romanian jobs
stay. To find where each site loads its jobs, I recorded every network request their careers pages make in
headless Chrome, and clicked through where needed. That turned "unknown platform" into concrete readers:

| Reader (new) | Companies | How it reads |
|---|---|---|
| Workday (existing) | BorgWarner, Renault Group | One line each |
| Oracle Cloud | Oracle, Nokia | Public recruiting API, 200 jobs per page, details per job |
| Phenom | Thales, Orange | The `/widgets` search endpoint; Thales comes without Workday's 2,000 limit |
| Avature | Lenovo, Electronic Arts | Server HTML: list pages, then label/value fields on each job page |
| Radancy | Synopsys, ING | Search results as JSON-wrapped HTML; job pages carry schema.org JobPosting data |
| SuccessFactors | BCR | The career-site job table, plus each job page |
| SmartRecruiters (existing) | Nagarro | Its job links revealed the account name "Nagarro1" |
| Greenhouse (existing) | Bitdefender | Its page called the Greenhouse board "scbitdefendersrl" |
| Company-specific | IBM, Accenture, Globant, Bolt | IBM's search API; Accenture's per-country API (Romania); Globant's API; Bolt's page data stream (all 188 roles) |
| `htmlpage` (general) | Veridion | A list of job links, then the title and text of each job page |

**Pending, and why:**
- **Blocked by bot protection:** SAP and Cognizant (Cloudflare challenge pages). They'd need a real browser
  inside the scanner, which is a bigger change.
- **Too heavy for free scanning:** Siemens has more than 24,000 jobs at 6 per list page, and each job page is 2.4 MB.
- **More digging needed:** the careers pages of Keysight (iCIMS), Société Générale (a token step before the
  search), Softwire (roles only inside a React data stream), Luxoft, EPAM, Garmin, Forvia/Hella, Revolut, Banca
  Transilvania, Libra Bank, Amiq and Raiffeisen don't expose their job data in an obvious way. Each needs a manual
  look in the browser's developer tools.

## 13. Last fixes and tools of phase 1

- **City filter and country-wide jobs.** Orange showed 1 job for Bucharest and IBM 1, while their sites showed many
  more. Most of their Romanian jobs say "ROMANIA" or "Multiple Cities, Romania" (open anywhere in the country),
  so they had no city and the Bucharest filter skipped them. Now choosing a city also shows jobs in that country
  that name no city (a job tagged Cluj still doesn't appear for Bucharest). IBM Bucharest: 1 → 13, as on IBM's site.
- **Vercel Web Analytics** added (`@vercel/analytics`, one component in the layout): anonymous visitor counts,
  countries, devices and referrers, no cookies, so no consent banner.
- **CSV export** (`db/export_jobs.sql`): every job joined with its company name, downloaded with one Docker
  command that reads your own `.env` (the connection string never leaves your machine).
- **Storage check:** the database only holds currently open jobs (closed ones are deleted), so it doesn't grow day
  by day. At the end of phase 1: about 60,000 jobs in 84 MB of the free 500 MB (≈1.4 KB per job with indexes).
- **Money discussion:** ads would need ~4,000 page views a month just to cover ~$70/year (domain + Cloudflare), and
  EU ads require a cookie consent banner. Decision: first grow traffic and measure it; later, Pro = no ads + email
  job alerts (simpler and less sensitive under GDPR than AI-written CVs). The ordered roadmap is in `README.md`.

## 14. End of phase 1: where things stand (22 October 2026)

- **Live:** careersweep.vercel.app (now www.careersweep.com, see §18), scanned daily by GitHub Actions, data in Supabase (EU), site on Vercel. $0/month.
- **42 companies, about 60,000 jobs:**
  Accenture (Romania), Adobe, Amazon, Analog Devices, BCR, Bitdefender, Bolt, BorgWarner, Bosch, Cisco,
  Continental, CrowdStrike, Deutsche Bank, eMAG, Electronic Arts, Endava, Ericsson, Globant, Google, HP, IBM,
  Infineon, ING, Intel, Lenovo, LSEG, Microchip, Microsoft, Nagarro, Nokia, NXP, Oracle, Orange, Renault Group,
  Salesforce, Stripe, Synopsys, Thales, Ubisoft, UiPath, Veridion, Vodafone.
- **17 readers:** Workday, Greenhouse, SmartRecruiters, Ashby, Eightfold, Oracle Cloud, Phenom, Avature, Radancy,
  SuccessFactors, a general HTML reader, and company-specific ones for Amazon, Google, IBM, Accenture, Globant, Bolt.
- **Pending companies and why:** §12 (bot protection: SAP, Cognizant; size: Siemens; more digging: 12 others).
- **What's next, in order:** `README.md` → "What's next". In short: company and job pages for Google search,
  popular companies (big tech, trading, European fintech) within the storage budget, the domain, promotion, then
  login, SRL, legal, Cloudflare, ads, Pro, email alerts, only if traffic justifies it.

## 15. How to work on it now

Read `README.md` (how it works, how to run it, the roadmap) and §17 below (rules and quirks). The routine for any change:
1. Branch.
2. Change the code.
3. Test locally with the Docker database.
4. Push the branch and check the Vercel preview.
5. Merge.

For database changes, run the migration in Supabase first. For rule changes, bump `RULES_VERSION`.

## 16. Round 3: pages for Google, About/Suggest, 27 more companies (22 October 2026)

You asked for roadmap steps 1–5 in one go. What was built, in the order of the roadmap:

**1–2. Company pages, job pages, SEO.** Until now the site was one page that loads jobs in the browser, so Google
saw one page. Now:
- `/jobs/123-senior-software-engineer`: one page per job, rendered on the server, with schema.org `JobPosting`
  markup (title, company, date, places, salary, employment type). The words after the id are for readers;
  only the id is used.
- `/companies` and `/companies/google`: job counts, offices (cities with counts, linking to a filtered search), the
  50 latest jobs.
- `sitemap.xml` (main + company pages), `/jobs/sitemap/0.xml … 14.xml` (20,000 jobs each: Google allows 50,000 per
  file, but Vercel cuts responses at 4.5 MB) and `robots.txt` listing them.
- Job cards on Explore became real links, so Google can follow them; a normal click still opens the side panel.
- Decisions: the pages never touch the database while the site is being built (data is read when someone visits,
  then kept in memory for hours), so a Vercel build can't fail because of Supabase. A closed job shows a friendly
  "this page isn't here" with `noindex`.
- Honest limit: Google's job search features want the full description, which we don't store (storage budget).
  The markup carries a generated summary instead; normal search results still work.

**3. About / Contact and Suggest a company.** First built as forms saving to a `suggestions` table, with spam caps
(30 per hour, 2,000 in total). You then decided not to mix visitor messages with the jobs database: what's the
point of storing insults with no company name? So the forms and the table were removed before going live. Both
pages now ask visitors to email careersweep.contact@gmail.com, a dedicated inbox so spam stays out of your
personal mail (`CONTACT_EMAIL` in `web/lib/labels.ts`, with a pre-filled "Company: / Careers page:" email).

**4–5. Companies.** For each company I looked for its hiring platform (probing Greenhouse/Ashby/Lever/
SmartRecruiters names, reading careers pages, recording network requests in headless Chrome):

| How | Companies |
|---|---|
| One config block (known platform) | Airbnb, Datadog, Databricks, Cloudflare, JetBrains, Jane Street, Hudson River Trading (board "wehrtyou"), Jump Trading, IMC, DRW ("drweng"), Optiver ("optiverus", global), Adyen (Greenhouse); OpenAI (Ashby); Wise (SmartRecruiters) |
| Workday, new 2,000+ split | NVIDIA (2,729 jobs; Workday stops at 2,000, so the reader pages each job family separately) |
| Eightfold, older API | Netflix (the newer API answers 403) |
| New reader: Lever | Spotify |
| New reader: Jibe (iCIMS `/api/jobs`) | Booking.com, SIG, Keysight, Garmin |
| New reader: `jsonld` (paged list + schema.org job pages) | Luxoft (~1,200 jobs); Radancy now shares its parsing |
| New company-specific readers | Apple (search API, ~4,900 jobs), Atlassian (all jobs in one page), Zalando (page data stream), EPAM (~4,400 jobs) |
| `htmlpage` | Libra Bank |
| Accenture | now 15 English country sites (~2,600 jobs); India left out (10,000+ niche roles) |

About 23,000 new jobs (~32 MB): well inside the free 500 MB.

Small fixes found on the way: Radancy (ING, Synopsys) lost the country when the site gave a code like "DE"; fixed,
and migration 006 marks only those jobs to be re-read. The country list learned Armenia, Belarus, Kazakhstan,
Kyrgyzstan, Uzbekistan, Montenegro and others (EPAM), plus big cities (Helsinki, Lisbon, Zurich…). "Georgia" stays
out on purpose: it is also a US state. Libra Bank states salaries in every ad ("între 7000 lei brut și 13000 lei
brut"): the salary reader now understands "X și/and Y" ranges and treats lei amounts as monthly. RULES_VERSION was
not bumped (that would re-read all 80,000 jobs); older jobs get the fix when they are re-read or replaced.

**Still pending, and why:** bot protection (Meta, Uber, Citadel, Bloomberg, Revolut, Klarna, SAP, Cognizant,
Forvia/Hella, Banca Transilvania); no public job list (Shopify, Two Sigma, Softwire, Amiq, Raiffeisen only on eJobs,
Société Générale behind Taleo); too heavy (Siemens).

What you do: run migration 006 in Supabase, push a branch, Run workflow from it, check the preview, merge, then (after the domain) set
`SITE_URL` and submit the sitemaps in Google Search Console.

## 17. Rules and known quirks (read this before changing anything)

This replaces the former `docs/CLAUDE.md`: README + this file are the whole context for a new conversation.

**Rules from the owner**
- Claude never runs git commands that change state (commit, push, branch, merge): it gives the exact commands and
  the owner runs them. Read-only checks (`git status`, `git log`, `git diff`) are fine.
- Claude never reads, prints or asks for secrets. `.env*` files are blocked in `.claude/settings.json`. The only
  secret is `DATABASE_URL` (Supabase transaction pooler), kept in GitHub Actions secrets, Vercel env vars and the
  owner's root `.env`; `web/.env.local` points at the local Docker database.
- Cost stays ~0: free tiers, rule-based extraction, no paid AI. Explain changes in plain language.
- Big changes go through a branch and the Vercel preview before `main`.

**How things must keep working**
- Migrations first (Supabase SQL editor), then push the code that needs them.
- Changed an extraction rule? Bump `RULES_VERSION` in `scraper/normalize.py` (re-reads every job; a long run).
  To re-read only some jobs, a migration can set `rules_version = 0` for them (as 006_reread_radancy did).
- DB connections in `scraper/run.py` are opened only around DB steps (fetching takes 30+ min; the pooler drops
  idle connections). One failing company never stops the others. Jobs are deleted only if the list didn't shrink
  by more than half.
- Readers return dicts with `source_id`, `title`, `url` and optionally `description`, `posted_at`, `locations`,
  `countries` (ISO-2), `work_mode`, `employment_type`; `detail()` runs only for new/outdated jobs. To find a
  site's job API, record its network requests in headless Chrome (CDP).
- Next.js 16 differs from older versions: read `web/node_modules/next/dist/docs/` before using an API.
- Web: never query the DB at build time (server pages read params / call `connection()` inside `<Suspense>`).
  Never re-enable `<Link>` prefetch on job lists (it once exhausted the DB pool). `postgres.js` keeps
  `prepare: false`, `idle_timeout: 5`, `connect_timeout: 10` (Vercel freezes idle functions). API answers are
  CDN-cached for an hour: Redeploy after a big refill. Filters live in the URL (`toQuery` = canonical order).
- City filter: a city also matches jobs in its country that name no city (`places = '{}'`).
- Storage: ~1.4 KB per job; the free 500 MB fits ~300k jobs; keep ~100 MB spare.

**Known quirks**
- Supabase: use the transaction pooler (direct connection is IPv6-only); passwords with `@#/:` break URLs.
- GitHub "Re-run jobs" reuses the old commit; only "Run workflow" uses the latest code.
- Vercel Hobby can't deploy private repos owned by an org, so the repo stays on the personal account.
- Workday stops at 2,000 results (reports total = 2000): the reader pages each value of a facet whose groups are
  all under 2,000 (`_split`). Microsoft's Eightfold answers 403 to parallel detail requests (`DETAIL_WORKERS = 1`);
  Netflix's Eightfold needs `api = "v2"`.
- Apple's search API returns 0 results without a `format` object in the body and needs a CSRF token first.
- EPAM: use the `careers-i18n` endpoint (plain `careers` returns only Latin America).
- Accenture: one API call per country site; es/it/fr/de/pt answer only in their language; India skipped.
- Zalando job pages read "LocationGermany - Dortmund" after `html_to_text` (no spaces).
- Globant jobs have no page of their own, so their link is the careers home page.
- IBM job pages block bots (its search API is fine). SAP and Cognizant sit behind Cloudflare challenges.
- geo: "georgia" is deliberately not a country (it is also a US state).
- **Posting dates are never made up** (you asked on 23 Oct: "do not specify the date where you don't know it"). If
  a site states no posting date, or a date in the future (Luxoft says "2026-11-01" in October), `posted_at` stays
  null: cards show no date, the job page says "Not stated by the company", the JobPosting markup omits
  `datePosted`, "Newest/Oldest first" put these jobs last (`nulls last`, index `jobs_recent`), and the "posted
  within N days" filter leaves them out. Sites without a date: Atlassian, Avature (Lenovo, EA), htmlpage (Veridion,
  Libra Bank), SuccessFactors (BCR); Zalando's only date is "updated", so it is not used; Greenhouse uses
  `first_published` only. Migration 009 made the column nullable and cleared the dates invented before.
- Luxoft's remote jobs have no address in their JobPosting data, only `applicantLocationRequirements` (the
  country); `jsonld` reads that and marks them remote. Migration 008 re-reads Luxoft's jobs.

## 18. The domain: www.careersweep.com (22–23 October 2026)

After round 3 was merged (through a `round-3` branch and its Vercel preview, as you asked for big changes), you
bought **careersweep.com** at Cloudflare Registrar: ~$10/year, at cost, with free WHOIS privacy (only "București"
shows publicly; name, address, phone and email are hidden or relayed) and a transfer lock. Auto-renew should stay on;
DNSSEC is an optional one-click extra.

How it is connected:
- In Vercel you ticked "Redirect apex domains to www", so **www.careersweep.com is the main address** and
  careersweep.com redirects to it (308, permanent). careersweep.vercel.app also redirects there.
- Vercel asked for two `CNAME` records (`@` and `www`) pointing to its new `…vercel-dns-017.com` target. They live
  in Cloudflare DNS with **proxy off (grey cloud)**. Cloudflare's banner pushes the orange proxy; we ignore it:
  Vercel already gives HTTPS, a CDN and DDoS protection, and a proxy in front of Vercel breaks certificates, stacks
  two caches and hides real visitors from Analytics. The proxy only makes sense once hosting moves to Cloudflare.
- `SITE_URL=https://www.careersweep.com` in Vercel (Production). A first try used the bare domain, and robots.txt
  then listed addresses that redirect; it must match the main address exactly.
- Same day: the tab icon became "CS" (white C, purple S; `web/app/icon.svg`), Luxoft's future posting dates were
  fixed for every company (migration 007), and visitor messages moved from a database form to
  careersweep.contact@gmail.com.

Next: Google Search Console and Bing Webmaster Tools, then 2–3 months of promotion while watching Vercel Analytics
and Search Console (README roadmap step 7).

## 19. See Your Code joins the site (3 November 2026)

See Your Code was a separate Next.js 15 project (`see_your_code/`, its own git repo): a Python visualizer plus
Courses and Practice pages (10 DSA problems with tests and a rule-based mentor), whose "Apply" page only linked to
careersweep.com. You asked to make it one site on www.careersweep.com with two big features: the job search on the
Apply page and the visualizer on the Visualize page.

What changed:
- **Routes:** `/` is a new home page that introduces both tools; the job search moved from `/` to `/apply`;
  `/visualize` is the visualizer. `next.config.ts` redirects `/?q=…` (any filter key, or `job`) to `/apply?…`
  (308), so shared searches and Google's old links keep working. Company pages, the not-found page and the URL the
  search writes now point to `/apply`; the sitemap lists `/apply` and `/visualize`.
- **Header:** logo on the left, links (Apply, Visualize, Companies, Suggest, About) in the center, because links in
  the top right were hard to reach; on Apply the search bar sits on the right, so the header keeps its height and
  the sticky filter/job panels keep their offsets. The current page is highlighted (`app/nav-links.tsx`; the
  highlight is inside `<Suspense>`, because `usePathname()` blocks prerendering on job and company pages).
- **Texts combined:** home and About now describe both tools; About gained a See Your Code section (code runs in
  your browser and is never stored; drawings follow logic, not names; 3,000 steps / 15 s limit).
- **Removed on purpose:** Courses, Practice, the mentor, the problem list and the commented-out links. The tracer
  lost `test()` and `profile()` (only Practice used them) and the worker answers only `{ code } → { trace }`. The
  old project's `lib/problems.ts`, `approaches.ts`, `mentor.ts` stay in `see_your_code/` if Practice ever returns.
- **Styles:** the visualizer keeps its dark look; all its CSS is in `app/visualize/visualizer.css`, every rule scoped
  to `.app` (its root element) so nothing leaks into the job pages, even after client-side navigation.
- **Tests:** `npm test` in `web/` runs the tracer self-check and `tests/structures.test.mjs` (22 tests). The Next 16
  lint rules required two small fixes in `Visualizer.tsx` (no `setState` directly inside effects).

**Visualizer rules and quirks** (carried over from the old project's CLAUDE.md):
- Detection must depend on logic, never on names (`class CarComponents` with two self-links is a binary tree).
  A name-based fallback needs a `shortcut:` comment. New drawings: detect in `describe()` (`lib/structures.ts`), draw
  in `Viz.tsx`, test with renamed classes/variables in `tests/structures.test.mjs`.
- Limits in `tracer.py`: `MAX_STEPS = 3000`, `MAX_DEPTH = 100` open calls of one function (each step stores the
  whole stack), `MAX_ITEMS = 200` per container. Its `PRELUDE` (`ListNode`, `TreeNode`, `build_list`…) is never shown.
- Never return a value from a `useEffect` arrow (Chrome's `scrollIntoView` returns a Promise; React crashed with
  "destroy is not a function"). Monaco has its own `.left`/`.right` classes: keep CSS scoped to `.app > .left`.
- `frame.f_locals` of a nested function includes outer variables it reads; call arguments come from `co_varnames`.
- Files in `lib/` imported by node tests may import other `lib/` files only with `import type`.
- Pyodide takes a few seconds to load; the button reads "Loading Python…" until then.

What you do: delete or move the old `see_your_code/` folder (it is untracked here and has its own git history), push
a branch, check the Vercel preview (`/`, `/apply`, `/visualize`, an old `/?q=java` link), merge.

Next ideas for the visualizer (from its old roadmap): JavaScript in the browser; Practice and the mentor back as a
separate step; later an LLM that only rephrases the mentor's facts, behind login and a quota.

## 20. Three more companies, and loop iterators drawn as pointers (3 November 2026)

**Companies** (you asked for Alchemy, Procter & Gamble and Schwarz IT):
- **Alchemy** (alchemy.com): Ashby board `alchemy`, 19 jobs. One config block.
- **Procter & Gamble**: Phenom at www.pgcareers.com. The `global/en` site (`en_global`) lists ~877 jobs; the
  `eu/en` site only ~831. One config block.
- **Schwarz IT** is now part of **Schwarz Digits** (it.schwarz redirects to schwarz-digits.de): 313 jobs in
  Germany, Sofia, Barcelona and Bucharest. New reader `scraper/readers/schwarz.py`. Its search API
  (POST `/en/api/v1/job/search`) gives title, city and level, but its links are often 404 (it writes "&" as "and",
  the site drops it), so the real links come from `/sitemap/jobs.xml` and `/en/sitemap/jobs.xml`. A job can be in
  both (German and English page): the English one wins. Job pages carry schema.org JobPosting (date, description),
  but the address there is the German head office even for Sofia/Bucharest jobs, so the country comes from the
  city when geo knows it. Geo learned "sofia" → BG. jobs.schwarz (Schwarz Corporate Solutions, ~169 jobs, mostly
  German HQ roles) runs on the same platform: one config block with `host = "jobs.schwarz"` if you ever want it.
- Tested with a real scan into the local database (1,208 jobs, all dated; a second scan found 0 new).

**Visualizer: loop iterators.** `all(freq == 0 for freq in char_freq)` used to show a `<genexpr>` box with
`.0 = <list_iterator object at 0x…>`: Python's hidden iterator, which says nothing. Now the tracer reads each
list/tuple iterator's position (`it.__reduce__()` gives the list and the next index; `reversed()` counts down) and
sends it as `iters` on the frame. The list it walks gets a pointer that moves one cell per item. The hidden `.0` is
no longer shown; its pointer is named after the loop variable (the local that *is* the current item, matched by
identity, not by name), so you see `freq` walk along `char_freq` and stop where `all()` stops. An iterator you name
(`it = iter(nums)`) gets a pointer named `it`. Hidden iterators over a range, a dict or a string are dropped
(nothing useful to point at). Test: `tests/structures.test.mjs` ("a loop's iterator is a pointer…").

## 21. Daily "run failed" emails and Vercel CPU (20 November 2026)

**Why the scan fails.** A check of every reader (list only, no database) found all 72 companies fine except
Workday: every Workday company (Adobe, Cisco, Intel, NVIDIA, Salesforce, Deutsche Bank, HP, LSEG, Microchip,
BorgWarner, Renault, Analog Devices, CrowdStrike) answers `429` with `Cf-Mitigated: challenge`: Cloudflare now puts
a bot check in front of Workday's job API for our Python client, even for a single request (plain `curl` still
passes, so it looks at how the client connects, not at the speed). NXP's Workday site redirects to Workday's
maintenance page (`422`), probably temporary. Not bypassed on purpose (same rule as SAP/Cognizant: no disguising the
scanner). A failed company keeps its old jobs (nothing is deleted), so those jobs go stale until decided.

**Vercel "Fluid Active CPU 3h 4m / 4h" (Hobby limit).** Job pages are Partial Prerender: the shell comes from the
CDN, the job itself is rendered by a function on every visit, so crawlers reading ~80,000 job pages cost CPU.
Sitemaps (15 files, up to 3 MB) were rebuilt on every request (`x-vercel-cache: MISS`). Changes:
- `robots.txt` disallows crawlers that bring no visitors (AI training: GPTBot, ClaudeBot, CCBot, Bytespider,
  Amazonbot, meta-externalagent…; SEO tools: AhrefsBot, SemrushBot, MJ12bot, DotBot…). Search engines and
  OAI-SearchBot stay allowed.
- `next.config.ts` adds `Vercel-CDN-Cache-Control: max-age=86400` to `/sitemap.xml` and `/jobs/sitemap/:id`.
  Check after deploy: the second request for a sitemap should say `x-vercel-cache: HIT`.
- If job pages are still the top CPU route (Vercel → Usage / Observability), the next step is ISR for job pages
  (`generateStaticParams` with a placeholder id), weighed against Hobby's ISR write limit.

Also seen: `next build` stops once on Next 16.4.2 with a security notice (7 moderate advisories, several about
`use cache`/Cache Components); fixed in 16.4.6 (patch update), not applied yet.

## 22. Job search paused; the site is a private visualizer (20 November 2026)

You decided to stop the job search and keep only the visualizer, for yourself.
- **Site:** `/` is the visualizer (no header, no links to job pages); `/visualize` redirects to `/`. All job code
  (pages, API, nav, sitemaps, `lib/` SQL and labels, the old `next.config.ts`) moved unchanged to
  `web/archive/jobs/`, which nothing imports (excluded from TypeScript and ESLint). Restart steps:
  `web/archive/jobs/README.md`. Vercel Analytics left the layout. `robots.txt` disallows everything; pages say noindex.
- **Private:** `web/proxy.ts` asks for HTTP Basic Auth on every path except Next's hashed build files and the icon.
  Password = Vercel env var `SITE_PASSWORD` (any user name). Without the variable, nobody gets in. The check
  (`lib/auth.ts`) compares SHA-256 digests with `timingSafeEqual`; tested in `tests/proxy.test.mjs`. Checked in
  Chrome: one password prompt, then the Python worker's files load with it and code runs.
- **Scraper:** the daily `schedule` in `.github/workflows/scrape.yml` is commented out ("Run workflow" still works).
  The 14 Workday companies moved to `scraper/companies_blocked.toml` (not read by the scanner): Workday answers our
  scanner with a Cloudflare bot check (§21). That is a deliberate protection, so it will likely last, but it is not
  provably permanent; the blocks are kept to try again later.
- **Database:** emptied by you in Supabase (SQL in the reply of that day: `truncate jobs, companies restart identity`
  plus refreshing the two materialized views). Tables and indexes stay, so a restart is one "Run workflow".
- Kept on purpose: the `postgres` and `@vercel/analytics` dependencies (the archive needs them to restart).

- Same day: Next.js and eslint-config-next 16.4.2 → **16.4.6** (fixes 7 moderate advisories, several about
  `use cache`/Cache Components); the build no longer stops with the security notice. Two low advisories remain in
  the editor's dependencies (monaco-editor/dompurify). README rewritten to describe only what exists now (private
  visualizer, archived scraper); the old roadmap (SRL, ads, Pro, promotion) lives only in this file and in git.

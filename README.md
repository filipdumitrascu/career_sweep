# CareerSweep

Every engineering job from the companies we track, in one searchable page, refreshed daily.
Each listing links to the official job page to apply.

```
scraper/   Python. Daily scan: reads each company's careers site -> Postgres
  companies.toml     the list of companies (adding one = one block)
  readers/           one file per hiring platform (workday, greenhouse, smartrecruiters, ashby, eightfold, amazon, google)
  normalize.py       rules that read level / work mode / office days / degree / years from the job text
web/       Next.js website: a static Explore page that loads jobs from /api/jobs
           (API answers are cached by Vercel's CDN for an hour; data changes once a day)
db/schema.sql        database tables
.github/workflows/scrape.yml   runs the scan every day at 07:00 Romania time
```

## Secrets

The only secret today is `DATABASE_URL` (it contains the database password).
It lives in `web/.env.local` on your machine, in GitHub repository secrets, and in your host's settings,
never in git. `.gitignore` blocks `.env*` files; `.env.example` shows the names only.

## One-time setup

1. **Database**: create a free project at supabase.com. In the SQL editor, run `db/schema.sql`.
   Copy the connection string: Connect -> **Transaction pooler** (port 6543).
2. **Website locally**: put `DATABASE_URL=...` in `web/.env.local`, then
   `cd web && npm install && npm run dev` -> http://localhost:3000
3. **Daily scan**: on GitHub, repo Settings -> Secrets and variables -> Actions -> New secret
   `DATABASE_URL`. Then Actions -> "Daily job scan" -> Run workflow, for the first fill.
   If a company breaks, the run fails and GitHub emails you.

## Run the scan yourself

```bash
python3 -m venv .venv && .venv/bin/pip install -r scraper/requirements.txt
export DATABASE_URL=...                      # or a local Postgres
.venv/bin/python -m scraper.test_normalize  # rule tests
.venv/bin/python -m scraper.run             # all companies
.venv/bin/python -m scraper.run adobe nxp   # just some
```

Local Postgres instead of Supabase:
`docker run -d --name careersweep-db -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=careersweep -p 54329:5432 postgres:17-alpine`
then `DATABASE_URL=postgresql://postgres:postgres@localhost:54329/careersweep`.

## Changing the database

New setups run `db/schema.sql`. Changes to an existing database are files in `db/migrations/`:
run the new file in the Supabase SQL editor **first**, then push the code that needs it.

## Adding a company

If it uses a platform we already read (careers URL contains `myworkdayjobs.com`, `greenhouse.io`,
`smartrecruiters.com`, `ashbyhq.com`, or an Eightfold `/careers/job/` site), add a block to `scraper/companies.toml` and run `python -m scraper.run <slug>`.
Otherwise it needs a new file in `scraper/readers/`.

## Data notes

- Each scan adds new jobs and deletes jobs that are no longer on the company's site. If a listing suddenly
  shrinks by more than half, nothing is deleted (more likely a broken scan than mass removal).
- Descriptions are read during the scan (to extract level, skills, degree...) but not stored: the "Apply"
  link opens the official page. This keeps each job ~1 KB, so the free 500 MB database holds a lot.

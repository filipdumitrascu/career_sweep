# The paused job search (CareerSweep)

Paused in November 2026: the site now serves only the visualizer, behind a password. Everything the job search
needs is kept here, exactly as it was, but nothing in `web/` imports it (`archive/` is excluded from `tsconfig.json`
and ESLint, and Next only serves files under `app/`).

| Here | Was |
|---|---|
| `app/page.tsx` | `/` home page (both tools) |
| `app/apply`, `explore.tsx`, `filters.tsx`, `job-bits.tsx` | `/apply` job search |
| `app/jobs`, `app/companies`, `app/about`, `app/suggest`, `app/not-found.tsx` | job, company, About, Suggest pages |
| `app/api` | `/api/jobs`, `/api/jobs/[id]`, `/api/facets` |
| `app/nav.tsx`, `app/nav-links.tsx` | the header linking the job pages and the visualizer |
| `app/robots.ts`, `app/sitemap.ts` | robots.txt and sitemaps for search engines |
| `lib/` | SQL, filters, labels, page reads |
| `next.config.ts` | the config with the `/?q=` → `/apply` redirects and sitemap caching |

## To restart

1. Database: run `db/schema.sql` (tables still exist if only the data was deleted), then GitHub → Actions →
   Daily job scan → **Run workflow** to refill it (1–3 hours). Uncomment the `schedule` in
   `.github/workflows/scrape.yml` for daily scans.
2. Move the folders back: `archive/jobs/app/*` → `web/app/`, `archive/jobs/lib/*` → `web/lib/`, and
   `archive/jobs/next.config.ts` over `web/next.config.ts`. The visualizer page goes back to `app/visualize/page.tsx`
   (with `SiteHeader`), and `app/layout.tsx` gets back `metadataBase`, the CareerSweep title and `<Analytics />`
   (see the git history before the pause).
3. Decide whether the site stays private: remove `web/proxy.ts` to open it.
4. Vercel: set `DATABASE_URL` again (Production and Preview).

import { fold } from "./filters";

// Values match what the scraper writes (scraper/normalize.py).
export const LEVELS = {
  intern: "Intern / Trainee",
  entry: "Entry / Junior",
  mid: "Mid",
  senior: "Senior",
  staff: "Staff / Principal",
  lead: "Lead / Manager",
  director: "Director / Executive",
};

export const FAMILIES = {
  software: "Software",
  data: "Data / AI / ML",
  devops: "DevOps / Cloud / SRE",
  security: "Security",
  hardware: "Hardware / Embedded",
  qa: "QA / Test",
  engineering: "Other engineering",
  product: "Product",
  design: "Design",
  program: "Program / Project",
  support: "IT / Support",
  sales: "Sales",
  marketing: "Marketing",
  people: "HR / People",
  finance: "Finance",
  legal: "Legal",
  operations: "Operations",
  other: "Other",
};

export const MODES = { onsite: "On-site", hybrid: "Hybrid", remote: "Remote" };

export const TYPES = { "full-time": "Full-time", "part-time": "Part-time", contract: "Fixed-term / Contract" };

export const DEGREES = { bachelor: "Bachelor's", master: "Master's", phd: "PhD" };

const regionNames = new Intl.DisplayNames(["en"], { type: "region" });
export const countryName = (code: string) => {
  try {
    return regionNames.of(code) ?? code;
  } catch {
    return code;
  }
};

// "€55,000 – €70,000 / year", "€2,800+ / month"; null when the ad states no salary.
export function formatSalary(j: { salary_min: string | null; salary_max: string | null; salary_currency: string | null; salary_period: string | null }) {
  if (!j.salary_min || !j.salary_currency) return null;
  const money = new Intl.NumberFormat("en", { style: "currency", currency: j.salary_currency, maximumFractionDigits: j.salary_period === "hour" ? 2 : 0 });
  return `${money.format(Number(j.salary_min))}${j.salary_max ? ` – ${money.format(Number(j.salary_max))}` : "+"} / ${j.salary_period}`;
}

export const formatDate = (d: string | Date) =>
  new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

// shortcut: Google's favicon service as logo source; store real logos per company when design matters.
export const logoUrl = (domain: string | null) =>
  domain ? `https://www.google.com/s2/favicons?domain=${domain}&sz=64` : null;

// "RO:Bucharest" -> "Bucharest, Romania"
export const placeName = (place: string) => `${place.slice(3)}, ${countryName(place.slice(0, 2))}`;

// "/jobs/123-senior-software-engineer": the id finds the job, the words help search engines and people.
export const jobPath = (j: { id: string; title: string }) =>
  `/jobs/${j.id}-${fold(j.title).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80)}`;

// Public address, for sitemaps, canonical links and job markup. Set SITE_URL on Vercel when the domain changes.
export const SITE_URL = process.env.SITE_URL ?? "https://careersweep.vercel.app";

// Public contact address (company ideas, corrections). A dedicated inbox, so spam stays out of personal mail.
export const CONTACT_EMAIL = "careersweep.contact@gmail.com";
export const mailto = (subject: string, body = "") =>
  `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}${body ? `&body=${encodeURIComponent(body)}` : ""}`;

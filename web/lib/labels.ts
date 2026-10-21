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

// Values match what the scraper writes (scraper/normalize.py).
export const LEVELS = {
  intern: "Intern",
  entry: "Entry / Junior",
  mid: "Mid",
  senior: "Senior",
  staff: "Staff / Principal",
  lead: "Lead / Manager",
  director: "Director+",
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

export const TYPES = { "full-time": "Full-time", "part-time": "Part-time", contract: "Contract", internship: "Internship" };

export const DEGREES = { bachelor: "Bachelor's", master: "Master's", phd: "PhD" };

const regionNames = new Intl.DisplayNames(["en"], { type: "region" });
export const countryName = (code: string) => {
  try {
    return regionNames.of(code) ?? code;
  } catch {
    return code;
  }
};

export const formatDate = (d: string | Date) =>
  new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

// shortcut: Google's favicon service as logo source; store real logos per company when design matters.
export const logoUrl = (domain: string | null) =>
  domain ? `https://www.google.com/s2/favicons?domain=${domain}&sz=64` : null;

// lib/companySummary.ts — Batch 5 (28 Dec 2026): data-driven company summary.
//
// Neon High audit: 4,465 company pages par DB mein stored AI-slop bio tha,
// har company ka text ek jaisa ("premier, enterprise-grade ... orchestrate
// ... unassailable foundation"). User ka faisla: bio render band, us ki
// jagah asal data se summary jo har company ki mukhtalif ho.
//
// Rules:
// - Sirf asal data. Jo field na ho ya mashkook ho ("Unknown" location,
//   industry == location jaisi ghalat entry), wo jumla hi nahi banta.
// - Koi dummy number, koi jhooti tareef nahi. 0 jobs par saaf likha jata
//   hai ke is waqt koi active role nahi.
// - DB ka description column delete nahi hua, sirf render band hai, taake
//   wapas lena asaan ho. Kuch companies ki bio asal ho sakti hai; un ki
//   pehchan ka tareeqa batch5 SUMMARY.md mein hai, guess par kuch nahi.
// - Salary sirf disclosed annual ranges se, currency kabhi convert nahi
//   hoti, har currency alag likhi jati hai. Bare USD ranges ("$82,500 -
//   $110,000", bina unit marker) December 2026 study wali clean-range
//   definition se annual gini jati hain (neeche cleanAnnualRange), kyunke
//   board par zyada tar disclosed ranges aisi hi hain aur toAnnualRange
//   akela unhein reject kar deta tha (Batch 6 ne ye pakra tha).
import { parseSalary, toAnnualRange } from '@/lib/salary';

export type CompanySummaryInput = {
  name: string;
  industry?: string | null;
  location?: string | null;
  founded_year?: string | number | null;
  company_size?: string | null;
};

export type CompanySummaryJob = {
  title?: string;
  category?: string | null;
  location?: string | null;
  salary_range?: string | null;
  date_posted?: string | null;
  date_posted_ts?: number | null;
  created_at?: string | null;
};

export type CompanySummary = {
  /** Overview tab ke paragraphs, plain text (HTML nahi). */
  paragraphs: string[];
  /** Meta/OG/Twitter description, ~160 chars ke andar. */
  metaDescription: string;
  activeJobs: number;
  topCategories: { name: string; count: number }[];
  topLocations: { name: string; count: number }[];
  disclosedAnnualSalaries: number;
  mostRecentPosting: string | null;
};

const MISSING = new Set(['', 'unknown', 'not disclosed', 'not mentioned', 'null', 'n/a', 'remote / global']);

function clean(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const text = String(value).replace(/\s+/g, ' ').trim();
  if (!text || MISSING.has(text.toLowerCase())) return null;
  return text;
}

function topCounts(values: (string | null)[], limit: number): { name: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const value of values) {
    if (!value) continue;
    counts.set(value, (counts.get(value) || 0) + 1);
  }
  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, limit);
}

function joinList(items: string[]): string {
  if (items.length <= 1) return items[0] || '';
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: '$', EUR: '€', GBP: '£', PHP: 'PHP ', ZAR: 'R', INR: '₹',
};

// December 2026 salary study / lib/jobInsights.ts cleanUsdMidpoint wali
// hi definition: USD, hourly/monthly waghera explicit na ho, range ka
// min $15,000 se kam na ho aur midpoint $600,000 se zyada na ho.
// CAD/AUD waghera label wali ranges USD nahi gini jatein, chahe $ ho.
// Non-USD sirf explicit annual unit par gini jati hai (toAnnualRange),
// bare non-USD range ka unit guess nahi hota.
const MIN_CLEAN_USD = 15000;
const MAX_CLEAN_USD = 600000;

function cleanAnnualRange(
  raw: string,
): { min: number; max: number; currency: string } | null {
  // Sirf doosre dollar currencies ke label reject hain; EUR/GBP/INR/ZAR/PHP
  // explicit annual hon to neeche toAnnualRange se gini jati hain.
  if (/\b(CAD|AUD|NZD|SGD|HKD)\b/i.test(raw)) return null;
  if (/(?:CA|AU|A|NZ|S|HK)\$/i.test(raw)) return null;
  const parsed = parseSalary(raw);
  if (!parsed || parsed.mixedUnits) return null;
  if (parsed.currency !== 'USD') return toAnnualRange(parsed);
  if (parsed.unit !== 'annual' && parsed.unit !== 'unknown') return null;
  if (parsed.min == null || parsed.max == null) return null;
  const mid = (parsed.min + parsed.max) / 2;
  if (parsed.min < MIN_CLEAN_USD || mid > MAX_CLEAN_USD) return null;
  return { min: parsed.min, max: parsed.max, currency: 'USD' };
}

function formatMoney(amount: number, currency: string): string {
  const symbol = CURRENCY_SYMBOLS[currency] ?? '';
  return `${symbol}${Math.round(amount).toLocaleString('en-US')}`;
}

function postingDate(job: CompanySummaryJob): Date | null {
  const raw = job.date_posted_ts
    ? new Date(job.date_posted_ts)
    : job.date_posted || job.created_at
      ? new Date((job.date_posted || job.created_at) as string)
      : null;
  if (!raw || Number.isNaN(raw.getTime())) return null;
  // Future date stored data ki ghalti hai, summary mein nahi jayegi.
  if (raw.getTime() > Date.now()) return null;
  return raw;
}

export function buildCompanySummary(
  company: CompanySummaryInput,
  jobs: CompanySummaryJob[],
): CompanySummary {
  const name = clean(company.name) || 'This company';
  const location = clean(company.location);
  // Kuch rows mein industry ki jagah location likha hai (masalan Trafilea:
  // industry "New York, United States"). Aisi entry industry nahi hai.
  let industry = clean(company.industry);
  if (industry && location && industry.toLowerCase() === location.toLowerCase()) industry = null;
  const founded = clean(company.founded_year);
  const size = clean(company.company_size);

  const activeJobs = jobs.length;
  const topCategories = topCounts(jobs.map((j) => clean(j.category)), 3)
    .filter((c) => c.name.toLowerCase() !== 'other');
  const topLocations = topCounts(jobs.map((j) => clean(j.location)), 3);

  // Disclosed annual salaries, currency ke hisaab se alag. Bare USD ranges
  // clean-range definition se aati hain, hourly/monthly kabhi nahi.
  const salaryByCurrency = new Map<string, { min: number; max: number; count: number }>();
  let disclosedAnnualSalaries = 0;
  for (const job of jobs) {
    const raw = clean(job.salary_range);
    if (!raw) continue;
    const annual = cleanAnnualRange(raw);
    if (!annual || annual.currency === 'unknown') continue;
    disclosedAnnualSalaries += 1;
    const entry = salaryByCurrency.get(annual.currency) || { min: Infinity, max: 0, count: 0 };
    entry.min = Math.min(entry.min, annual.min);
    entry.max = Math.max(entry.max, annual.max);
    entry.count += 1;
    salaryByCurrency.set(annual.currency, entry);
  }

  const dates = jobs.map(postingDate).filter((d): d is Date => d !== null);
  const mostRecent = dates.length ? new Date(Math.max(...dates.map((d) => d.getTime()))) : null;
  const mostRecentPosting = mostRecent
    ? mostRecent.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
    : null;

  // --- Paragraph 1: company kya hai, sirf asal fields se ---
  const identity: string[] = [];
  if (industry && location) identity.push(`${name} is listed on HireSkys in ${industry}, based in ${location}.`);
  else if (industry) identity.push(`${name} is listed on HireSkys in ${industry}.`);
  else if (location) identity.push(`${name} is based in ${location} and listed on HireSkys.`);
  if (founded || size) {
    const parts: string[] = [];
    if (founded) parts.push(`founded in ${founded}`);
    if (size) parts.push(`a team of ${size.replace(/\s*employees$/i, '')} employees`);
    identity.push(`The company profile records ${joinList(parts)}.`);
  }

  // --- Paragraph 2: hiring ka asal haal ---
  const hiring: string[] = [];
  if (activeJobs === 0) {
    hiring.push(`${name} currently has no active remote roles listed on HireSkys.`);
    hiring.push('This page updates automatically when new roles are posted, so check back or browse similar companies below.');
  } else {
    hiring.push(
      `${name} currently has ${activeJobs} active remote ${activeJobs === 1 ? 'role' : 'roles'} listed on HireSkys.`,
    );
    if (topCategories.length > 0) {
      const cats = topCategories.map((c) => `${c.name} (${c.count})`);
      hiring.push(`The largest hiring areas right now are ${joinList(cats)}.`);
    }
    if (topLocations.length > 0) {
      const locs = topLocations.map((l) => (l.count > 1 ? `${l.name} (${l.count} roles)` : l.name));
      hiring.push(`Open roles are listed for ${joinList(locs)}.`);
    }
    if (disclosedAnnualSalaries > 0) {
      const ranges = [...salaryByCurrency.entries()]
        .sort((a, b) => b[1].count - a[1].count)
        .slice(0, 2)
        .map(([currency, r]) =>
          r.min === r.max
            ? `${formatMoney(r.min, currency)} per year`
            : `${formatMoney(r.min, currency)} to ${formatMoney(r.max, currency)} per year`,
        );
      hiring.push(
        `${disclosedAnnualSalaries} of the ${activeJobs} open ${activeJobs === 1 ? 'role lists' : 'roles list'} a disclosed annual salary, ranging from ${joinList(ranges)}.`,
      );
    } else {
      hiring.push('None of the current listings disclose an annual salary range.');
    }
    if (mostRecentPosting) {
      hiring.push(`The most recent role was posted on ${mostRecentPosting}.`);
    }
  }

  const paragraphs = [identity.join(' '), hiring.join(' ')].filter((p) => p.trim().length > 0);

  // --- Meta description: wahi asal data, chhota ---
  let metaDescription: string;
  if (activeJobs === 0) {
    metaDescription = `${name} remote jobs on HireSkys. No active roles are listed right now${industry ? ` in ${industry}` : ''}${location ? ` (${location})` : ''}. Check back for new openings.`;
  } else {
    const catText = topCategories.length ? ` in ${joinList(topCategories.map((c) => c.name))}` : '';
    metaDescription = `${name} is hiring for ${activeJobs} remote ${activeJobs === 1 ? 'role' : 'roles'}${catText} on HireSkys. See open positions, locations and disclosed salary ranges.`;
  }
  if (metaDescription.length > 160) {
    // Aakhri mukammal jumla rakho, aadha lafz kabhi nahi.
    const firstSentence = metaDescription.split('. ')[0];
    metaDescription = firstSentence.length <= 160 ? `${firstSentence}.` : `${metaDescription.slice(0, 157).replace(/\s+\S*$/, '')}...`;
  }

  return {
    paragraphs,
    metaDescription,
    activeJobs,
    topCategories,
    topLocations,
    disclosedAnnualSalaries,
    mostRecentPosting,
  };
}

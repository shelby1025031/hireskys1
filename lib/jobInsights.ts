// lib/jobInsights.ts
// Proprietary, job-specific data for the job detail page (Batch 6, 28 Dec 2026).
//
// Why: aggregated job pages that only republish the employer's posting read as
// low-value content. This module adds HireSkys' own numbers next to the
// posting: how the disclosed pay compares with the live category median, how
// many active listings ask for the same skills, and what the location line
// actually restricts. Every figure comes from the live jobs table; when the
// data is not there, the field is null and the UI renders nothing for it.
// No estimated or placeholder numbers anywhere in this file.
//
// Cost control: category benchmarks and skill counts are cached for 6 hours
// per category/skill (13 categories, a few hundred skills), so a job page
// render normally reads cache, not the database. The job page itself is ISR
// (revalidate 86400), which bounds this further.

import { unstable_cache } from 'next/cache';
import { createClient } from '@supabase/supabase-js';
import { parseSalary } from '@/lib/salary';

// Public read-only client (anon key only — same pattern as /api/skill-demand).
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL as string,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string
);

export type CategoryBenchmark = {
  category: string;
  /** Median disclosed USD annual salary (range midpoints) in this category. */
  medianUsd: number;
  /** How many clean USD annual ranges the median is based on. */
  sampleSize: number;
  /** Active approved listings in the category when measured. */
  activeListings: number;
};

export type SkillDemand = { skill: string; activeListings: number };

export type JobInsights = {
  benchmark: CategoryBenchmark | null;
  /** This job's disclosed USD annual midpoint, when it has a clean range. */
  jobMidpointUsd: number | null;
  /** Signed % vs the category median; null when either side is missing. */
  vsMedianPct: number | null;
  skillDemand: SkillDemand[];
  eligibility: string | null;
};

// Same clean-range definition as the December 2026 salary study: parseable
// USD annual ranges between $15,000 and $600,000, taken at midpoint.
const MIN_CLEAN_USD = 15000;
const MAX_CLEAN_USD = 600000;
// Below this many disclosed ranges a median is noise, not a benchmark.
const MIN_SAMPLE = 20;

/**
 * Clean USD annual midpoint, matching the December 2026 study definition.
 * Most disclosed ranges on the board are bare annual-scale figures with no
 * unit marker ("$82,500 - $110,000"), so unit 'unknown' counts as annual
 * only when the whole range sits in the annual band. Anything explicitly
 * hourly/daily/weekly/monthly, non-USD, or labelled CAD/AUD/etc. is out.
 */
export function cleanUsdMidpoint(salaryRange: string | null | undefined): number | null {
  if (!salaryRange || /\b(CAD|AUD|NZD|SGD|HKD|EUR|GBP|INR|ZAR|PHP)\b/i.test(salaryRange)) {
    return null;
  }
  const parsed = parseSalary(salaryRange);
  if (!parsed || parsed.currency !== 'USD' || parsed.mixedUnits) return null;
  if (parsed.unit !== 'annual' && parsed.unit !== 'unknown') return null;
  if (parsed.min == null || parsed.max == null) return null;
  const mid = (parsed.min + parsed.max) / 2;
  if (parsed.min < MIN_CLEAN_USD || mid > MAX_CLEAN_USD) return null;
  return mid;
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

async function computeCategoryBenchmark(
  category: string
): Promise<CategoryBenchmark | null> {
  if (!category) return null;
  const midpoints: number[] = [];
  let activeListings = 0;
  const pageSize = 1000;
  let from = 0;
  for (;;) {
    const { data, error, count } = await supabase
      .from('jobs')
      .select('salary_range', { count: from === 0 ? 'exact' : undefined })
      .eq('active', true)
      .eq('approved', true)
      .eq('category', category)
      .range(from, from + pageSize - 1);
    if (error || !data) return null;
    if (from === 0 && typeof count === 'number') activeListings = count;
    for (const row of data as { salary_range: string | null }[]) {
      const mid = cleanUsdMidpoint(row.salary_range);
      if (mid !== null) midpoints.push(mid);
    }
    if (data.length < pageSize) break;
    from += pageSize;
  }
  if (midpoints.length < MIN_SAMPLE) return null;
  return {
    category,
    medianUsd: Math.round(median(midpoints)),
    sampleSize: midpoints.length,
    activeListings,
  };
}

const cachedBenchmark = (category: string) =>
  unstable_cache(
    async () => computeCategoryBenchmark(category),
    ['job-insights-category-benchmark', category],
    { revalidate: 21600 }
  )();

async function computeSkillDemand(skill: string): Promise<number> {
  const { count, error } = await supabase
    .from('jobs')
    .select('id', { count: 'exact', head: true })
    .eq('active', true)
    .eq('approved', true)
    .contains('tags', [skill]);
  if (error || typeof count !== 'number') return 0;
  return count;
}

const cachedSkillDemand = (skill: string) =>
  unstable_cache(async () => computeSkillDemand(skill), ['job-insights-skill', skill], {
    revalidate: 21600,
  })();

/**
 * What the location line actually restricts, in plain words. Only states
 * what the listing itself says; never guesses a timezone or a country.
 */
export function eligibilitySummary(location: string | null | undefined): string | null {
  const loc = (location || '').trim();
  if (!loc) return null;
  const lower = loc.toLowerCase();
  if (/\b(worldwide|global|anywhere)\b/.test(lower)) {
    return 'The listing is labelled worldwide, with no country restriction stated.';
  }
  const paren = loc.match(/\(([^)]+)\)/);
  if (paren && !/remote/i.test(paren[1])) {
    return `The listing restricts applicants to ${paren[1].trim()}. Applications from outside that area are usually rejected, even though the role is remote.`;
  }
  if (/^remote$/i.test(loc)) {
    return 'The listing says remote without naming a country. Confirm residency and timezone requirements with the employer before investing time in the application.';
  }
  return `The listing location is ${loc}. Confirm residency and timezone requirements with the employer before applying.`;
}

const GENERIC_TAGS = new Set([
  'remote', 'global', 'worldwide', 'anywhere', 'full-time', 'part-time',
  'contract', 'freelance', 'entry-level', 'mid-level', 'senior', 'senior-level',
]);

export async function getJobInsights(job: {
  category?: string | null;
  salary_range?: string | null;
  location?: string | null;
  tags?: string[] | null;
  skills?: string[] | null;
}): Promise<JobInsights> {
  const benchmark = job.category ? await cachedBenchmark(job.category) : null;

  const midpoint = cleanUsdMidpoint(job.salary_range);
  const jobMidpointUsd = midpoint !== null ? Math.round(midpoint) : null;
  const vsMedianPct =
    benchmark && jobMidpointUsd
      ? Math.round(((jobMidpointUsd - benchmark.medianUsd) / benchmark.medianUsd) * 100)
      : null;

  const rawSkills = [...(job.skills || []), ...(job.tags || [])]
    .filter((s): s is string => typeof s === 'string')
    .map((s) => s.trim())
    .filter((s) => s.length >= 2 && s.length <= 40 && !GENERIC_TAGS.has(s.toLowerCase()));
  const uniqueSkills = Array.from(new Set(rawSkills)).slice(0, 3);
  const counts = await Promise.all(uniqueSkills.map((s) => cachedSkillDemand(s)));
  const skillDemand = uniqueSkills
    .map((skill, i) => ({ skill, activeListings: counts[i] }))
    .filter((d) => d.activeListings > 1);

  return {
    benchmark,
    jobMidpointUsd,
    vsMedianPct,
    skillDemand,
    eligibility: eligibilitySummary(job.location),
  };
}

// lib/aggregatorFeed.ts — shared helper for outbound aggregator XML feeds
// (Jooble, Talent.com, Jora, Trovit).
//
// WHY: the old feeds used Typesense export() to dump ALL ~15,887
// active+approved jobs with full descriptions on every crawl, with
// no-store headers, so every aggregator crawl regenerated a huge XML
// and live fetches timed out (21 Dec 2026). Aggregators only index
// fresh jobs anyway (Jooble: published <45 days ago), so feeds now
// carry only the newest 45 days, capped, paginated via search (the
// proven lib/jobSitemaps.ts pattern), and are CDN-cacheable for
// 30 minutes.
import { typesenseSearchClient } from '@/lib/typesenseClient';
import { createSlug } from '@/lib/utils';

export const FEED_WINDOW_DAYS = 45;
export const FEED_MAX_JOBS = 5000;
const PER_PAGE = 250; // Typesense max
const BASE_URL = 'https://www.hireskys.com'; // canonical host (www)

/** Cache headers for feed responses: CDN holds 30 min, stale ok 1 day. */
export const FEED_CACHE_HEADERS = {
  'Content-Type': 'application/xml; charset=utf-8',
  'Cache-Control': 'public, s-maxage=1800, stale-while-revalidate=86400',
} as const;

// Only fields the feeds actually emit. All verified in existing feed /
// site code usage against the jobs collection documents.
const INCLUDE_FIELDS = [
  'id',
  'title',
  'location',
  'description',
  'company',
  'source',
  'job_type',
  'salary_range',
  'company_logo_url',
  'link',
  'date_posted',
  'date_posted_ts',
].join(',');

/**
 * Newest active+approved jobs posted within the last FEED_WINDOW_DAYS,
 * capped at FEED_MAX_JOBS. Throws on Typesense failure so each route
 * can return its own empty-but-valid XML with status 500.
 */
export async function fetchFeedJobs(): Promise<any[]> {
  const cutoffMs = Date.now() - FEED_WINDOW_DAYS * 24 * 60 * 60 * 1000;
  // date_posted_ts is ms epoch (same filter HomePageClient uses).
  const filter = `approved:=true && active:=true && date_posted_ts:>=${cutoffMs}`;
  const jobs: any[] = [];
  const maxPages = Math.ceil(FEED_MAX_JOBS / PER_PAGE);

  for (let page = 1; page <= maxPages; page++) {
    const results: any = await typesenseSearchClient
      .collections('jobs')
      .documents()
      .search({
        q: '*',
        query_by: 'title',
        filter_by: filter,
        sort_by: 'date_posted_ts:desc',
        include_fields: INCLUDE_FIELDS,
        per_page: PER_PAGE,
        page,
      });
    const hits = results.hits?.map((h: any) => h.document) || [];
    if (hits.length === 0) break;
    jobs.push(...hits);
    if (hits.length < PER_PAGE) break;
  }

  return jobs.slice(0, FEED_MAX_JOBS);
}

/** Canonical www job URL, optionally with a utm_source for attribution. */
export function jobUrl(job: any, utmSource?: string): string {
  const url = `${BASE_URL}/jobs/${createSlug(job.title, Number(job.id))}`;
  return utmSource ? `${url}?utm_source=${utmSource}` : url;
}

/** Posted date from date_posted_ts (ms epoch), fallback date_posted. */
export function postedDate(job: any): Date {
  if (job.date_posted_ts) return new Date(Number(job.date_posted_ts));
  const d = new Date(job.date_posted || Date.now());
  return isNaN(d.getTime()) ? new Date() : d;
}

/** Expiry = posted + 45 days (matches the feed window). */
export function expireDate(job: any): Date {
  const d = new Date(postedDate(job));
  d.setDate(d.getDate() + FEED_WINDOW_DAYS);
  return d;
}

/** True when a real salary string is disclosed. */
export function hasSalary(job: any): boolean {
  return Boolean(job.salary_range && job.salary_range !== 'Not Disclosed');
}

/**
 * CDATA-safe wrapper: a literal "]]>" inside the value would close the
 * CDATA section early and corrupt the XML, so split it across two
 * CDATA sections (standard technique). Null/undefined become empty.
 */
export function cdata(value: unknown): string {
  const text = value == null ? '' : String(value);
  // Strip characters that are invalid in XML 1.0 even inside CDATA
  // (e.g. a stray \u0002 in a job description broke the whole feed
  // at job 40490 on 21 Dec 2026 — strict parsers reject the file).
  const clean = text.replace(
    /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g,
    '',
  );
  return `<![CDATA[${clean.replace(/\]\]>/g, ']]]]><![CDATA[>')}]]>`;
}

/**
 * Split "Remote (USA)" -> { city: 'Remote', country: 'USA' };
 * no parentheses -> whole string as country (talent-feed behaviour).
 */
export function parseLocation(locationString: string): {
  city: string;
  country: string;
} {
  if (!locationString) return { city: '', country: '' };
  const match = locationString.match(/(.*?)\((.*?)\)/);
  if (match) {
    return { city: match[1].trim(), country: match[2].trim() };
  }
  return { city: '', country: locationString.trim() };
}

/** DD.MM.YYYY (Jooble pubdate/expire format). */
export function formatDotDate(d: Date): string {
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${day}.${month}.${d.getFullYear()}`;
}

/** DD/MM/YYYY (Trovit date format). */
export function formatSlashDate(d: Date): string {
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${day}/${month}/${d.getFullYear()}`;
}

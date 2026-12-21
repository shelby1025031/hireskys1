// lib/jobSitemaps.ts — shared helpers for the chunked job sitemaps
// (app/jobs/sitemap.ts) and robots.ts.
//
// WHY: the main sitemap capped jobs at the newest 5,000, so ~11k active
// jobs never reached Google at all (GSC Job Postings: 479 valid). Jobs now
// live in their own sitemap files of JOBS_PER_SITEMAP URLs each
// (/jobs/sitemap/0.xml, /jobs/sitemap/1.xml, ...), covering every
// approved+active job. The main /sitemap.xml keeps everything else and
// stays at its existing URL.
import { typesenseSearchClient } from '@/lib/typesenseClient';
import { createSlug } from '@/lib/utils';
import type { MetadataRoute } from 'next';

export const JOBS_PER_SITEMAP = 5000;
/** Safety cap: 20 files x 5,000 = 100k job URLs. Raise if jobs pass that. */
export const MAX_JOB_SITEMAPS = 20;

const BASE_URL = 'https://www.hireskys.com';
const JOB_FILTER = 'approved:=true && active:=true';
// Newest first: chunk 0 is always the freshest jobs, so even if Google
// crawls only the first file it sees current listings. Ties on
// date_posted_ts can in principle shift a job across a chunk boundary
// between regenerations — harmless for sitemaps (a URL may appear in
// more than one file; Google deduplicates).
const JOB_SORT = 'date_posted_ts:desc';
const PER_PAGE = 250; // Typesense max

/** Total approved+active jobs, or null when Typesense is unreachable. */
export async function countActiveJobs(): Promise<number | null> {
  try {
    const results: any = await typesenseSearchClient
      .collections('jobs')
      .documents()
      .search({
        q: '*',
        query_by: 'title',
        filter_by: JOB_FILTER,
        per_page: 1,
        include_fields: 'id',
      });
    return typeof results.found === 'number' ? results.found : null;
  } catch (err) {
    console.error('Job sitemap count error:', err);
    return null;
  }
}

/** How many /jobs/sitemap/N.xml files exist right now (>= 1). */
export async function jobSitemapCount(): Promise<number> {
  const total = await countActiveJobs();
  // Fallback when the count fails: 4 files cover ~20k jobs (15,886 live
  // at time of writing) so jobs never vanish from the sitemap entirely
  // because of a transient Typesense error.
  if (total == null) return 4;
  return Math.min(
    MAX_JOB_SITEMAPS,
    Math.max(1, Math.ceil(total / JOBS_PER_SITEMAP)),
  );
}

/** Public URLs of every job sitemap file, for robots.txt. */
export async function jobSitemapUrls(): Promise<string[]> {
  const count = await jobSitemapCount();
  return Array.from(
    { length: count },
    (_, i) => `${BASE_URL}/jobs/sitemap/${i}.xml`,
  );
}

/** One chunk (JOBS_PER_SITEMAP job URLs) as sitemap entries. */
export async function jobSitemapChunk(
  chunk: number,
): Promise<MetadataRoute.Sitemap> {
  const pagesPerChunk = JOBS_PER_SITEMAP / PER_PAGE; // 20
  const firstPage = chunk * pagesPerChunk + 1;
  const jobs: any[] = [];

  for (let page = firstPage; page < firstPage + pagesPerChunk; page++) {
    try {
      const results: any = await typesenseSearchClient
        .collections('jobs')
        .documents()
        .search({
          q: '*',
          query_by: 'title',
          filter_by: JOB_FILTER,
          sort_by: JOB_SORT,
          include_fields: 'id,title,date_posted,date_posted_ts',
          per_page: PER_PAGE,
          page,
        });
      const hits = results.hits?.map((h: any) => h.document) || [];
      if (hits.length === 0) break;
      jobs.push(...hits);
      if (hits.length < PER_PAGE) break;
    } catch (err) {
      console.error(`Job sitemap chunk ${chunk} fetch error:`, err);
      break;
    }
  }

  return jobs.map((job) => {
    // lastModified = asal date_posted; invalid ho to field omit karo,
    // aaj ki date laga kar fake freshness mat dikhao.
    const posted = new Date(job.date_posted);
    const ts = job.date_posted_ts
      ? new Date(Number(job.date_posted_ts) * 1000)
      : null;
    const lastModified = !isNaN(posted.getTime())
      ? posted
      : ts && !isNaN(ts.getTime())
        ? ts
        : undefined;
    return {
      url: `${BASE_URL}/jobs/${createSlug(job.title, Number(job.id))}`,
      ...(lastModified && { lastModified }),
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    };
  });
}

// lib/companyJobCounts.ts — SINGLE SOURCE OF TRUTH for "Open Roles" counts.
//
// The denormalized companies.active_jobs_count field is stale (verified live:
// Penumbra 0 stored vs 1 live, Alan 9 stored vs 12 live), so the companies
// index badge — and the detail page Jobs tab — must use the exact live query
// the detail page runs: jobs collection, exact source filter,
// approved + active. Batch 4 (28 Dec 2026): pehle q=<company name>,
// query_by=source full-text search tha, jis se "H Company" jaisi company
// par unrelated employers ki jobs aa jati theen (Neon audit). Ab exact
// source:= filter hai; exact par 0 mile to purani search ke hits ko
// normalized exact naam par post-filter karte hain (case/punctuation
// farq sambhalne ke liye), lekin unrelated job kabhi count nahi hoti. Shared by app/companies/page.tsx (server render) and
// app/companies/CompaniesClient.tsx (client sort/filter/load-more), so it
// lives here instead of being duplicated in both files.
// A failed lookup returns -1 for that name; callers keep the stored value.
import { typesenseSearchClient } from '@/lib/typesenseClient';


// Batch 4: exact company matching helpers, detail page bhi yahi use karta hai.
export function normalizeCompanyName(name: string): string {
  return String(name || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

export function exactSourceFilter(name: string): string {
  // Typesense filter values with spaces/special chars backtick mein band hoti hain.
  return 'source:=`' + String(name || '').replace(/`/g, '') + '`';
}

export function isExactCompanyJob(job: any, companyName: string): boolean {
  return normalizeCompanyName(job?.source) === normalizeCompanyName(companyName);
}

export async function getLiveActiveJobCounts(names: string[]): Promise<Record<string, number>> {
  const entries = await Promise.all(
    names.map(async (name) => {
      try {
        const exact: any = await typesenseSearchClient
          .collections('jobs')
          .documents()
          .search({
            q: '*',
            query_by: 'title',
            filter_by: `approved:=true && active:=true && ${exactSourceFilter(name)}`,
            per_page: 1,
            include_fields: 'id',
          });
        if ((exact.found || 0) > 0) return [name, exact.found] as const;
        // Exact source spelling na mile to purani search, lekin sirf
        // normalized exact naam wali jobs count hongi.
        const res: any = await typesenseSearchClient
          .collections('jobs')
          .documents()
          .search({
            q: name,
            query_by: 'source',
            num_typos: 0,
            filter_by: 'approved:=true && active:=true',
            per_page: 250,
            include_fields: 'id,source',
          });
        const count = (res.hits || []).filter((h: any) => isExactCompanyJob(h.document, name)).length;
        return [name, count] as const;
      } catch {
        return [name, -1] as const; // lookup failed — caller keeps the stored value
      }
    })
  );
  const counts: Record<string, number> = {};
  for (const [name, count] of entries) counts[name] = count;
  return counts;
}

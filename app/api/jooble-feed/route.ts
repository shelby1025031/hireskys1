import { NextResponse } from 'next/server';
import {
  fetchFeedJobs,
  jobUrl,
  postedDate,
  expireDate,
  hasSalary,
  cdata,
  formatDotDate,
  FEED_CACHE_HEADERS,
} from '@/lib/aggregatorFeed';

// Route hamesha dynamically render ho; CDN cache headers se sambhalta hai.
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  try {
    // Sirf last 45 din ki newest jobs (Jooble 45 din se purani index
    // nahi karta), cap 5,000 — purana export() saari ~15,887 jobs
    // bhejta tha aur feed timeout ho jati thi.
    const jobs = await fetchFeedJobs();

    let xmlItems = '';
    for (const job of jobs) {
      // Location: Remote (Global) ko United States map karo (purana rule)
      const xmlLocation =
        job.location === 'Remote (Global)' ? 'United States' : job.location;
      const posted = postedDate(job);

      xmlItems += `
  <job id="${job.id}">
    <link>${cdata(jobUrl(job, 'jooble'))}</link>
    <name>${cdata(job.title)}</name>
    <region>${cdata(xmlLocation)}</region>
    <description>${cdata(job.description)}</description>
    <pubdate>${formatDotDate(posted)}</pubdate>
    <updated>${formatDotDate(posted)}</updated>
    <company>${cdata(job.company || job.source)}</company>
    <expire>${formatDotDate(expireDate(job))}</expire>
    <jobtype>${cdata(job.job_type)}</jobtype>
    ${hasSalary(job) ? `<salary>${cdata(job.salary_range)}</salary>` : ''}
    ${job.company_logo_url ? `<company_logo>${cdata(job.company_logo_url)}</company_logo>` : ''}
  </job>`;
    }

    const fullXml = `<?xml version="1.0" encoding="utf-8"?>\n<jobs>${xmlItems}\n</jobs>`;
    return new NextResponse(fullXml, { headers: FEED_CACHE_HEADERS });
  } catch (error) {
    console.error('Jooble XML Feed Error:', error);
    // Silent fail fallback for bots: valid empty XML, kabhi fake jobs nahi.
    return new NextResponse(
      `<?xml version="1.0" encoding="utf-8"?><jobs></jobs>`,
      {
        status: 500,
        headers: { 'Content-Type': 'application/xml', 'Cache-Control': 'no-store' },
      }
    );
  }
}

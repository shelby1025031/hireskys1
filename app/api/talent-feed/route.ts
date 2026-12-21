import { NextResponse } from 'next/server';
import {
  fetchFeedJobs,
  jobUrl,
  postedDate,
  expireDate,
  hasSalary,
  cdata,
  parseLocation,
  FEED_CACHE_HEADERS,
} from '@/lib/aggregatorFeed';

// Route hamesha dynamically render ho; CDN cache headers se sambhalta hai.
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  try {
    // Sirf last 45 din ki newest jobs, cap 5,000 — purana export()
    // saari ~15,887 jobs bhejta tha aur feed timeout ho jati thi.
    const jobs = await fetchFeedJobs();

    let xmlItems = '';
    for (const job of jobs) {
      const loc = parseLocation(job.location);

      xmlItems += `
  <job>
    <referencenumber>${cdata(job.id)}</referencenumber>
    <title>${cdata(job.title)}</title>
    <url>${cdata(jobUrl(job, 'talent'))}</url>
    ${job.link ? `<original_url>${cdata(job.link)}</original_url>` : ''}
    <company>${cdata(job.company || job.source)}</company>
    <city>${cdata(loc.city)}</city>
    <country>${cdata(loc.country)}</country>
    <description>${cdata(job.description)}</description>
    <date>${cdata(postedDate(job).toISOString())}</date>
    <expiration_date>${cdata(expireDate(job).toISOString())}</expiration_date>
    <jobtype>${cdata(job.job_type)}</jobtype>
    ${hasSalary(job) ? `<salary>${cdata(job.salary_range)}</salary>` : ''}
    ${job.company_logo_url ? `<logo>${cdata(job.company_logo_url)}</logo>` : ''}
  </job>`;
    }

    const fullXml = `<?xml version="1.0" encoding="utf-8"?>\n<jobs>${xmlItems}\n</jobs>`;
    return new NextResponse(fullXml, { headers: FEED_CACHE_HEADERS });
  } catch (error) {
    console.error('Talent.com XML Feed Error:', error);
    // Valid empty XML, kabhi fake jobs nahi.
    return new NextResponse(
      `<?xml version="1.0" encoding="utf-8"?><jobs></jobs>`,
      {
        status: 500,
        headers: { 'Content-Type': 'application/xml', 'Cache-Control': 'no-store' },
      }
    );
  }
}

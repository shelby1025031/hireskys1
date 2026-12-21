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

// Jora XML feed (free integration per support.jora.com).
// Mandatory tags: title, id, description (HTML), url.
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  try {
    const jobs = await fetchFeedJobs();

    let xmlItems = '';
    for (const job of jobs) {
      const loc = parseLocation(job.location);

      xmlItems += `
  <job>
    <title>${cdata(job.title)}</title>
    <id>${cdata(job.id)}</id>
    <description>${cdata(job.description)}</description>
    <url>${cdata(jobUrl(job, 'jora'))}</url>
    <company>${cdata(job.company || job.source)}</company>
    <country>${cdata(loc.country)}</country>
    <city>${cdata(loc.city)}</city>
    <date>${cdata(postedDate(job).toISOString())}</date>
    <expiration_date>${cdata(expireDate(job).toISOString())}</expiration_date>
    <jobtype>${cdata(job.job_type)}</jobtype>
    ${hasSalary(job) ? `<salary>${cdata(job.salary_range)}</salary>` : ''}
  </job>`;
    }

    const fullXml = `<?xml version="1.0" encoding="utf-8"?>\n<jobs>${xmlItems}\n</jobs>`;
    return new NextResponse(fullXml, { headers: FEED_CACHE_HEADERS });
  } catch (error) {
    console.error('Jora XML Feed Error:', error);
    return new NextResponse(
      `<?xml version="1.0" encoding="utf-8"?><jobs></jobs>`,
      {
        status: 500,
        headers: { 'Content-Type': 'application/xml', 'Cache-Control': 'no-store' },
      }
    );
  }
}

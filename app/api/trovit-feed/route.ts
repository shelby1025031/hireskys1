import { NextResponse } from 'next/server';
import {
  fetchFeedJobs,
  jobUrl,
  postedDate,
  expireDate,
  hasSalary,
  cdata,
  parseLocation,
  formatSlashDate,
  FEED_CACHE_HEADERS,
} from '@/lib/aggregatorFeed';

// Trovit / Mitula XML feed (format per help.thribee.com).
// Root <trovit>, each listing an <ad>; date format DD/MM/YYYY.
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  try {
    const jobs = await fetchFeedJobs();

    let xmlItems = '';
    for (const job of jobs) {
      const loc = parseLocation(job.location);

      xmlItems += `
  <ad>
    <id>${cdata(job.id)}</id>
    <url>${cdata(jobUrl(job, 'trovit'))}</url>
    <title>${cdata(job.title)}</title>
    <content>${cdata(job.description)}</content>
    <company>${cdata(job.company || job.source)}</company>
    <city>${cdata(loc.city)}</city>
    <region>${cdata(loc.country)}</region>
    ${hasSalary(job) ? `<salary>${cdata(job.salary_range)}</salary>` : ''}
    <contract>${cdata(job.job_type)}</contract>
    <date>${formatSlashDate(postedDate(job))}</date>
    <expiration_date>${formatSlashDate(expireDate(job))}</expiration_date>
  </ad>`;
    }

    const fullXml = `<?xml version="1.0" encoding="utf-8"?>\n<trovit>${xmlItems}\n</trovit>`;
    return new NextResponse(fullXml, { headers: FEED_CACHE_HEADERS });
  } catch (error) {
    console.error('Trovit XML Feed Error:', error);
    return new NextResponse(
      `<?xml version="1.0" encoding="utf-8"?><trovit></trovit>`,
      {
        status: 500,
        headers: { 'Content-Type': 'application/xml', 'Cache-Control': 'no-store' },
      }
    );
  }
}

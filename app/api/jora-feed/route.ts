import { NextResponse } from 'next/server';
import {
  fetchFeedJobs,
  jobUrl,
  postedDate,
  expireDate,
  cdata,
  parseLocation,
  FEED_CACHE_HEADERS,
} from '@/lib/aggregatorFeed';

// Jora XML feed (free integration per support.jora.com).
// Official spec tags: title, id, description, url, location (mandatory);
// organisation, listed_date, closing_date, job_type (highly preferable).
// Salary omitted: our salary_range is free text, Jora wants a structured
// type/min/max/currency block — a wrong block is worse than none.
export const dynamic = 'force-dynamic';
export const revalidate = 0;

// Map our job_type values to Jora's accepted job_type values.
function joraJobType(value: unknown): string {
  const v = String(value || '').toLowerCase();
  if (v.includes('part')) return 'Part time';
  if (v.includes('contract')) return 'Contract';
  if (v.includes('intern')) return 'Internship';
  if (v.includes('freelance')) return 'Freelance';
  if (v.includes('temporary') || v.includes('temp')) return 'Casual/Temporary';
  if (v.includes('full')) return 'Full time';
  return '';
}

export async function GET() {
  try {
    const jobs = await fetchFeedJobs();

    let xmlItems = '';
    for (const job of jobs) {
      const loc = parseLocation(job.location);
      const jobType = joraJobType(job.job_type);

      xmlItems += `
  <job>
    <title>${cdata(job.title)}</title>
    <id>${cdata(job.id)}</id>
    <listed_date>${cdata(postedDate(job).toISOString())}</listed_date>
    <closing_date>${cdata(expireDate(job).toISOString())}</closing_date>
    <organisation>${cdata(job.company || job.source)}</organisation>
    <location>${cdata(job.location)}</location>
    ${loc.city ? `<city>${cdata(loc.city)}</city>` : ''}
    ${loc.country ? `<country>${cdata(loc.country)}</country>` : ''}
    <description>${cdata(job.description)}</description>
    ${jobType ? `<job_type>${cdata(jobType)}</job_type>` : ''}
    <url>${cdata(jobUrl(job, 'jora'))}</url>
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

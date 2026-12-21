// app/jobs/sitemap.ts — chunked job sitemaps: /jobs/sitemap/0.xml,
// /jobs/sitemap/1.xml, ... (5,000 job URLs each, newest first).
//
// Nested under /jobs on purpose: putting generateSitemaps in the root
// app/sitemap.ts would retire /sitemap.xml itself (Next.js serves only
// /sitemap/N.xml then), breaking the URL already submitted in GSC.
// Here the main /sitemap.xml is untouched and jobs get their own files,
// listed in robots.txt and submittable in GSC one by one.
import type { MetadataRoute } from 'next';
import { jobSitemapCount, jobSitemapChunk } from '@/lib/jobSitemaps';

export const revalidate = 86400;

export async function generateSitemaps() {
  const count = await jobSitemapCount();
  return Array.from({ length: count }, (_, id) => ({ id }));
}

// Next.js 16: id Promise<string> mein aata hai, await zaroori hai.
export default async function sitemap(props: {
  id: Promise<string>;
}): Promise<MetadataRoute.Sitemap> {
  const chunk = Number(await props.id);
  if (!Number.isInteger(chunk) || chunk < 0) return [];
  return jobSitemapChunk(chunk);
}

import { NextResponse } from 'next/server';

// 🌍 TUMHARI SARI COUNTRIES KI PUBLISHER IDs
const PUBLISHER_MAP: Record<string, string> = {
  'pakistan': '6975', 'pk': '6975',
  'india': '6976', 'in': '6976',
  'philippines': '6977', 'ph': '6977',
  'united kingdom': '6978', 'uk': '6978', 'gb': '6978',
  'united states': '6979', 'usa': '6979', 'us': '6979',
  'singapore': '6980', 'sg': '6980',
  'default': '6979' // Agar in mein se koi nahi, toh default US
};

// 🎯 CATEGORY → KEYWORD MAPPING (HireSkys categories ke liye saaf keywords)
const CATEGORY_KEYWORDS: Record<string, string> = {
  'development': 'software developer',
  'mobile app': 'mobile developer',
  'ai & machine learning': 'machine learning engineer',
  'design & creative': 'graphic designer',
  'video & animation': 'video editor',
  'audio & voice': 'voice over',
  'writing & translation': 'content writer',
  'marketing & sales': 'digital marketing',
  'admin & support': 'virtual assistant',
  'customer service': 'customer support',
  'finance & accounting': 'accountant',
  'legal & hr': 'recruiter',
  'education & coaching': 'online tutor',
  'data science & analytics': 'data analyst',
  'engineering & architecture': 'cad designer',
};

// 🔍 REMOTE / ON-SITE SIGNALS (post-filter ke liye)
// Strong remote signal lazmi hai: title mein remote/WFH, ya snippet mein strong
// phrase. Sirf "remote opportunities available" / "anywhere" / "distributed"
// akela pass nahi karega (27 Dec 2026 live quality check).
const REMOTE_RE = /\b(remote|work from home|wfh|fully remote|remote-first)\b/i;
const STRONG_REMOTE_RE = /(fully remote|remote-first|work from home|remote (position|role|opportunity|job)|location:\s*remote|100% remote)/i;
const ONSITE_RE = /\b(on-site|onsite|in-office|hybrid|must relocate)\b/i;
const TEST_TITLE_RE = /\b(test|do not apply|sample|dummy)\b/i;
const MAX_AGE_DAYS = 45;
const GENERIC_WORDS = new Set(['remote', 'developer', 'engineer', 'specialist', 'the', 'and', 'for']);

// 💾 10-minute cache (publisher + keyword) — API calls kam, homepage tez
const cache = new Map<string, { at: number; jobs: unknown[] }>();
const CACHE_MS = 10 * 60 * 1000;

type WhatJobsJob = {
  title?: string;
  company?: string;
  location?: string;
  snippet?: string;
  description?: string;
  url?: string;
  age_days?: number;
  [key: string]: unknown;
};

function jobText(job: WhatJobsJob): string {
  return [job.title, job.snippet, job.description, job.location, job.company]
    .filter(Boolean)
    .join(' ');
}

function filterJobs(jobs: WhatJobsJob[], keywordTerms: string[], count: number): WhatJobsJob[] {
  const seenCompanies = new Set<string>();
  const seenTitles = new Set<string>();
  const scored: { job: WhatJobsJob; score: number }[] = [];

  for (const job of jobs) {
    const text = jobText(job);
    const title = (job.title || '').toLowerCase();

    // Hard filter 0: test/sample jobs aur 45 din se purani jobs reject
    if (TEST_TITLE_RE.test(job.title || '')) continue;
    if (typeof job.age_days === 'number' && job.age_days > MAX_AGE_DAYS) continue;

    // Hard filter 1: strong remote signal lazmi, on-site/hybrid reject
    const strongRemote = REMOTE_RE.test(job.title || '') || STRONG_REMOTE_RE.test(text);
    if (!strongRemote || ONSITE_RE.test(text)) continue;

    // Hard filter 2: category ka koi non-generic term title/snippet mein ho
    const terms = keywordTerms.filter((t) => !GENERIC_WORDS.has(t));
    if (terms.length > 0 && !terms.some((t) => text.toLowerCase().includes(t))) continue;

    // Dedupe: ek company ek slot, same title dobara nahi
    const company = (job.company || '').toLowerCase().trim();
    const normTitle = title.replace(/[^a-z0-9]+/g, ' ').trim();
    if (company && seenCompanies.has(company)) continue;
    if (normTitle && seenTitles.has(normTitle)) continue;
    if (company) seenCompanies.add(company);
    if (normTitle) seenTitles.add(normTitle);

    // Score: remote title mein > snippet mein, category title mein > snippet mein, fresh pehle
    let score = 0;
    if (REMOTE_RE.test(job.title || '')) score += 3;
    if (terms.some((t) => title.includes(t))) score += 2;
    if (typeof job.age_days === 'number') score += Math.max(0, 1 - job.age_days / 30);
    scored.push({ job, score });
  }

  return scored.sort((a, b) => b.score - a.score).slice(0, count).map((s) => s.job);
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);

  // Frontend se aane wale params
  const query = searchParams.get('query') || '';
  const location = searchParams.get('location') || '';
  // Kitni Promoted jobs chahiye (listing 5, job detail 2, default 3, max 5)
  const count = Math.min(5, Math.max(1, parseInt(searchParams.get('count') || '3', 10) || 3));

  // 🕵️ IP & User Agent (pehla IP sirf; UA se slash hatao — slash feed request corrupt karta hai)
  const user_ip = (request.headers.get('x-forwarded-for') || '127.0.0.1').split(',')[0].trim();
  const user_agent = (request.headers.get('user-agent') || 'Mozilla').replace(/\//g, ' ');

  // 🚀 THE MAGIC HEADER (Vercel automatically adds this based on user's real IP)
  const vercelCountryCode = request.headers.get('x-vercel-ip-country') || '';

  let publisherId = PUBLISHER_MAP['default'];

  // 🧠 SMART PRIORITY LOGIC (The Geo-Targeting Brain)
  // NOTE: location param API ko NAHI bhejte — publisher ID pehle hi country select
  // karta hai, aur API ka location shehar ke liye hai. Country code bhejne se
  // ranking on-site city jobs ki taraf chali jati thi (27 Dec 2026 pre-check).
  if (location && location.toLowerCase() !== 'worldwide' && location.toLowerCase() !== 'global') {
      // Priority 1: Agar user ne khud filter dropdown se koi location select ki hai
      const locKey = location.toLowerCase();
      if (PUBLISHER_MAP[locKey]) publisherId = PUBLISHER_MAP[locKey];
  } else if (vercelCountryCode) {
      // Priority 2: Agar filter khali hai, toh automatically IP se country code (e.g., 'PK', 'IN') uthao
      const codeKey = vercelCountryCode.toLowerCase();
      if (PUBLISHER_MAP[codeKey]) publisherId = PUBLISHER_MAP[codeKey];
  }

  // 🎯 KEYWORDS SETTING (STRICTLY REMOTE)
  let finalKeyword = "remote"; // Base keyword hamesha remote rahega

  if (query) {
      // Category hai toh mapped keyword, warna user ki search (e.g. "react")
      const mapped = CATEGORY_KEYWORDS[query.toLowerCase()];
      finalKeyword = `remote ${mapped || query}`;
  } else {
      // Agar koi search nahi hai, toh in high-paying roles ke sath remote lag kar jayega
      const rotationQueries = [
          "software developer", "customer support", "data analyst", "content writer", "virtual assistant"
      ];
      const randomQuery = rotationQueries[Math.floor(Math.random() * rotationQueries.length)];
      finalKeyword = `remote ${randomQuery}`;
  }

  // 💾 Cache check
  const cacheKey = `${publisherId}:${finalKeyword}:${count}`;
  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.at < CACHE_MS) {
    return NextResponse.json({
      jobs: cached.jobs,
      publisher_used: publisherId,
      auto_detected_country: vercelCountryCode || 'Localhost (No IP)'
    });
  }

  // 🔗 WHATJOBS API URL BUILDER (limit 50: filter karne ki gunjaish ke liye)
  const apiUrl = new URL("https://api.whatjobs.com/api/v1/jobs.json");
  apiUrl.searchParams.append("publisher", publisherId);
  apiUrl.searchParams.append("user_ip", user_ip);
  apiUrl.searchParams.append("user_agent", user_agent);
  apiUrl.searchParams.append("limit", "50");
  apiUrl.searchParams.append("keyword", finalKeyword);

  try {
    const response = await fetch(apiUrl.toString());
    const data = await response.json();

    if (data && data.data) {
        // Sirf remote + category-matched jobs, top 3. Kam pass hon toh kam hi
        // dikhao — on-site jobs se padding nahi (invalid clicks + trust loss).
        const terms = finalKeyword.toLowerCase().split(/\s+/);
        const jobs = filterJobs(data.data, terms, count);
        cache.set(cacheKey, { at: Date.now(), jobs });
        return NextResponse.json({
            jobs,
            publisher_used: publisherId,
            auto_detected_country: vercelCountryCode || 'Localhost (No IP)'
        });
    } else {
        return NextResponse.json({ jobs: [] });
    }
  } catch (error) {
    console.error("Whatjobs API Error:", error);
    // Fail soft: organic listings kabhi block na hon
    return NextResponse.json({ jobs: [] });
  }
}

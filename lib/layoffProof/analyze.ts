// Layoff-Proof Career Check — analysis engine (28 Dec 2026).
// Every number in the report comes from the live HireSkys jobs table or the
// December 2026 salary study (see core.ts). When data is missing the report
// says so and the score is rescaled over the parts that do have data.
// No estimated demand, salary or AI-risk figures anywhere in this file.

import { createClient } from '@supabase/supabase-js';
import { createSlug } from '@/lib/utils';
import {
  CATEGORIES,
  SALARY_STUDY,
  detectCategory,
  detectSkills,
  extractExperienceYears,
  extractTitle,
  SKILL_TAXONOMY,
  type Category,
  type ReportData,
} from './core';

// Lazy, never module-level: a missing env var must surface as a handled
// error inside analyzeCv, not crash the importing route at load time.
function supabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error('Supabase env vars missing (NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY)');
  }
  return createClient(url, anonKey);
}

const AI_SIGNALS = [
  'ai', 'artificial intelligence', 'machine learning', 'chatgpt', 'prompt engineering',
  'automation', 'llm', 'generative ai', 'openai',
];
const GENERIC_TAGS = new Set([
  'remote', 'global', 'worldwide', 'anywhere', 'full-time', 'part-time', 'contract',
  'freelance', 'entry-level', 'mid-level', 'senior', 'senior-level', 'full time',
  'part time', 'urgent', 'hiring', 'job', 'work from home',
]);

type JobRow = {
  id: number;
  title: string;
  source: string | null;
  location: string | null;
  salary_range: string | null;
  date_posted: string | null;
  tags: string[] | null;
  category: string | null;
};

async function activeCount(category?: string): Promise<number> {
  let q = supabaseClient()
    .from('jobs')
    .select('id', { count: 'exact', head: true })
    .eq('active', true)
    .eq('approved', true);
  if (category) q = q.eq('category', category);
  const { count, error } = await q;
  if (error || typeof count !== 'number') return 0;
  return count;
}

async function skillDemand(skill: string): Promise<number> {
  const { count, error } = await supabaseClient()
    .from('jobs')
    .select('id', { count: 'exact', head: true })
    .eq('active', true)
    .eq('approved', true)
    .contains('tags', [skill]);
  if (error || typeof count !== 'number') return 0;
  return count;
}

function logPoints(value: number, fullAt: number, max: number): number {
  if (value <= 0) return 0;
  const ratio = Math.log10(value + 1) / Math.log10(fullAt + 1);
  return Math.round(Math.min(1, ratio) * max * 10) / 10;
}

async function categoryTagSample(category: string, limit: number): Promise<JobRow[]> {
  const { data, error } = await supabaseClient()
    .from('jobs')
    .select('id,title,source,location,salary_range,date_posted,tags,category')
    .eq('active', true)
    .eq('approved', true)
    .eq('category', category)
    .order('date_posted', { ascending: false })
    .limit(limit);
  if (error || !data) return [];
  return data as JobRow[];
}

function postedAgeDays(datePosted: string | null): number | null {
  if (!datePosted) return null;
  const t = new Date(datePosted).getTime();
  if (Number.isNaN(t)) return null;
  return Math.floor((Date.now() - t) / 86400000);
}

async function matchingJobs(
  category: string,
  skillNames: string[]
): Promise<ReportData['matchingJobs']> {
  const rows = await categoryTagSample(category, 120);
  const skillSet = new Set(skillNames.map((s) => s.toLowerCase()));
  const scored = rows
    .map((job) => {
      const tags = (job.tags || []).filter((t) => typeof t === 'string');
      const matched = tags.filter((t) => skillSet.has(t.toLowerCase()));
      const age = postedAgeDays(job.date_posted);
      const recent = age !== null && age <= 45;
      return { job, matched, age, recent, score: matched.length * 10 + (recent ? 5 : 0) - Math.min(age ?? 999, 999) / 100 };
    })
    .sort((a, b) => b.score - a.score);
  // Recent listings first when there are enough of them; older ones are only
  // used to fill the list and always carry their real posting date.
  const recentPool = scored.filter((s) => s.recent);
  const pool = recentPool.length >= 5 ? recentPool : scored;
  return pool.slice(0, 8).map(({ job, matched }) => ({
    id: String(job.id),
    title: job.title,
    company: job.source || 'Employer on HireSkys',
    location: job.location || 'Remote',
    salaryRange:
      job.salary_range && !/not disclosed/i.test(job.salary_range) ? job.salary_range : null,
    datePosted: job.date_posted || '',
    url: `https://www.hireskys.com/jobs/${createSlug(job.title, job.id)}`,
    matchedSkills: matched,
  }));
}

async function youtubeSuggestions(
  gapSkills: string[]
): Promise<ReportData['videos']> {
  // Real videos only, with the title and channel the API returned. Without
  // an API key this returns nothing: a search-results link is not a video
  // suggestion, and the assistant-written final report verifies its own
  // videos by search before they are saved through the worker API.
  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) return [];
  const out: ReportData['videos'] = [];
  for (const skill of gapSkills.slice(0, 3)) {
    const query = `learn ${skill} tutorial for beginners`;
    try {
      const url =
        'https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=2&order=relevance&q=' +
        encodeURIComponent(query) +
        '&key=' + encodeURIComponent(apiKey);
      const res = await fetch(url);
      if (!res.ok) continue;
      const json = (await res.json()) as {
        items?: Array<{ id?: { videoId?: string }; snippet?: { title?: string; channelTitle?: string } }>;
      };
      for (const item of json.items || []) {
        if (item.id?.videoId && item.snippet?.title && item.snippet?.channelTitle) {
          out.push({
            skill,
            title: item.snippet.title,
            url: `https://www.youtube.com/watch?v=${item.id.videoId}`,
            channel: item.snippet.channelTitle,
          });
        }
      }
    } catch {
      // No video for this skill rather than a search link dressed as one.
    }
  }
  return out;
}

export async function analyzeCv(input: {
  text: string;
  declaredField?: string | null;
}): Promise<ReportData> {
  const text = input.text;
  const detected = detectSkills(text);
  const skillNames = detected.map((d) => d.skill);
  const detection = detectCategory(text, detected, input.declaredField);
  const confidence = detection.confidence;
  let category: Category | null = detection.category;
  if (!category && detected.length > 0) {
    const counts = new Map<string, number>();
    for (const d of detected) counts.set(d.category, (counts.get(d.category) || 0) + 1);
    category = Array.from(counts.entries()).sort((a, b) => b[1] - a[1])[0][0] as Category;
  }
  if (!category) {
    throw new Error(
      'We could not tell which field this CV belongs to. Please select your current field in the form and submit again.'
    );
  }
  const title = extractTitle(text);
  const years = extractExperienceYears(text);

  const [categoryListings, totalListings, sample] = await Promise.all([
    activeCount(category),
    activeCount(),
    categoryTagSample(category, 500),
  ]);

  // --- Demand (40) ---
  const topSkills = skillNames.slice(0, 12);
  const demandCounts = await Promise.all(topSkills.map((s) => skillDemand(s)));
  const strengths = topSkills
    .map((skill, i) => ({ skill, activeListings: demandCounts[i] }))
    .filter((s) => s.activeListings > 0)
    .sort((a, b) => b.activeListings - a.activeListings);
  const skillDemandTotal = strengths.reduce((sum, s) => sum + s.activeListings, 0);
  const avgTopDemand = strengths.length
    ? strengths.slice(0, 5).reduce((sum, s) => sum + s.activeListings, 0) /
      Math.min(5, strengths.length)
    : 0;
  const demandPoints =
    logPoints(categoryListings, 3000, 25) + logPoints(avgTopDemand, 800, 15);

  // --- Gaps from the live category sample ---
  const tagCounts = new Map<string, number>();
  for (const job of sample) {
    for (const tag of job.tags || []) {
      if (typeof tag !== 'string') continue;
      const clean = tag.trim();
      if (clean.length < 2 || clean.length > 40) continue;
      if (GENERIC_TAGS.has(clean.toLowerCase())) continue;
      tagCounts.set(clean, (tagCounts.get(clean) || 0) + 1);
    }
  }
  const ownSet = new Set(skillNames.map((s) => s.toLowerCase()));
  // Relevance filter: a gap must be a taxonomy skill of this category.
  // Raw listing tags also carry industries (Healthcare, Fintech) and other
  // fields' skills (Go on a Marketing CV) — those are not gaps, and putting
  // them in a report is what made the template read like a prediction.
  const relevant = new Map<string, string>();
  for (const def of SKILL_TAXONOMY) {
    if (def.category !== category) continue;
    relevant.set(def.name.toLowerCase(), def.name);
    for (const alias of def.aliases) relevant.set(alias.toLowerCase(), def.name);
  }
  const gapCounts = new Map<string, number>();
  for (const [tag, count] of tagCounts.entries()) {
    const canonical = relevant.get(tag.toLowerCase());
    if (!canonical || ownSet.has(canonical.toLowerCase())) continue;
    gapCounts.set(canonical, (gapCounts.get(canonical) || 0) + count);
  }
  const gaps = Array.from(gapCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([skill, activeListings]) => ({ skill, activeListings }));

  // --- Salary (30), December 2026 study ---
  const studyRow = SALARY_STUDY.byCategory[category as keyof typeof SALARY_STUDY.byCategory] || null;
  let salaryPoints = 0;
  let salaryMax = 30;
  if (studyRow) {
    const ratio = studyRow.medianUsd / SALARY_STUDY.overall.medianUsd;
    const clamped = Math.max(0.5, Math.min(1.4, ratio));
    salaryPoints = Math.round(((clamped - 0.5) / 0.9) * 30 * 10) / 10;
  } else {
    salaryMax = 0; // no study row: excluded, score rescaled, said out loud
  }

  // --- AI exposure (30), from our own listings only ---
  const aiInSample = sample.filter((job) => {
    const hay = `${job.title} ${(job.tags || []).join(' ')}`.toLowerCase();
    return AI_SIGNALS.some((signal) => hay.includes(signal));
  }).length;
  const aiShare = sample.length ? aiInSample / sample.length : 0;
  const userHasAiSkill = skillNames.some((s) =>
    AI_SIGNALS.some((signal) => s.toLowerCase().includes(signal))
  );
  // Reading: a field where employers already ask for AI skills is changing.
  // Having those skills protects you; not having them is the risk. A field
  // with almost no AI signal in listings is not automatically safe either —
  // it may simply not have changed yet — so it earns middle points, not full.
  let aiPoints: number;
  if (userHasAiSkill) aiPoints = 22 + Math.round(aiShare * 8);
  else if (aiShare >= 0.25) aiPoints = 8;
  else if (aiShare >= 0.1) aiPoints = 14;
  else aiPoints = 18;

  const rawPoints = demandPoints + salaryPoints + aiPoints;
  const rawMax = 40 + salaryMax + 30;
  const score = rawMax > 0 ? Math.round((rawPoints / rawMax) * 100) : 0;

  // --- Shift target when the score is weak ---
  let shift: ReportData['shift'] = null;
  if (score < 55 && detected.length > 0) {
    const byCategory = new Map<string, string[]>();
    for (const d of detected) {
      if (d.category === category) continue;
      const list = byCategory.get(d.category) || [];
      list.push(d.skill);
      byCategory.set(d.category, list);
    }
    const ranked = Array.from(byCategory.entries()).sort((a, b) => b[1].length - a[1].length);
    if (ranked.length > 0) {
      const [targetCategoryRaw, overlapSkills] = ranked[0];
      const targetCategory = targetCategoryRaw as Category;
      const targetActive = await activeCount(targetCategory);
      const targetStudy = SALARY_STUDY.byCategory[targetCategory as keyof typeof SALARY_STUDY.byCategory] || null;
      shift = {
        targetCategory,
        overlapSkills,
        overlapPct: Math.round((overlapSkills.length / detected.length) * 100),
        targetActiveListings: targetActive,
        targetMedianUsd: targetStudy ? targetStudy.medianUsd : null,
        targetSampleSize: targetStudy ? targetStudy.sampleSize : null,
      };
    }
  }

  const jobs = await matchingJobs(shift && score < 40 ? shift.targetCategory : category, skillNames);
  const videos = await youtubeSuggestions(gaps.map((g) => g.skill));

  const verdict =
    score >= 70
      ? `Your field, ${category}, is in comparatively strong shape on live remote listings. That is not a guarantee against layoffs — no score can promise that — but employers are actively hiring for skills like yours right now.`
      : score >= 55
        ? `Your field, ${category}, is holding up, but the margin is thin. The numbers below show where demand is real and where your CV is exposed. Treat the next 90 days as insurance, not panic.`
        : score >= 40
          ? `Straight answer: ${category} is under pressure on live remote listings, and your current skill set does not yet cover what employers in adjacent, healthier fields are asking for. The roadmap below is the shift, step by step.`
          : `Straight answer: on live remote listings, ${category} with your current skill set is high-risk. We will not dress that up. What we can do is show you the nearest field where your existing skills already count, and the exact skills to add first.`;

  const gapNames = gaps.map((g) => g.skill);
  const roadmap: ReportData['roadmap'] = [
    {
      window: 'Days 1-30',
      title: gapNames[0] ? `Start with ${gapNames[0]}` : 'Tighten your strongest skills',
      detail: gapNames[0]
        ? `${gapNames[0]} appears in ${gaps[0].activeListings} of the latest ${sample.length} ${category} listings we sampled, and it is not on your CV. One focused course or project beats five half-finished ones. Put a real project using it at the top of your CV.`
        : 'Your CV already covers the skills employers ask for most in this field. Spend this month making that evidence impossible to miss: quantified results at the top of every role.',
    },
    {
      window: 'Days 31-60',
      title: gapNames[1] ? `Add ${gapNames[1]}` : 'Apply where your skills already match',
      detail: gapNames[1]
        ? `${gapNames[1]} appears in ${gaps[1].activeListings} of the latest ${sample.length} sampled listings. Learn it to working level, then apply to roles that ask for it alongside skills you already have.`
        : 'Apply to the matching roles in this report and similar ones. Your overlap is already there; volume and targeting are the lever now.',
    },
    {
      window: 'Days 61-90',
      title: shift
        ? `Test the shift toward ${shift.targetCategory}`
        : 'Make the AI skills on your CV explicit',
      detail: shift
        ? `${shift.overlapSkills.length} of your ${detected.length} detected skills (${shift.overlapPct}%) already transfer to ${shift.targetCategory}, which has ${shift.targetActiveListings.toLocaleString('en-US')} active listings on HireSkys. Apply to a small batch of those roles while still employed or searching in ${category} — real responses beat theory.`
        : userHasAiSkill
          ? 'You already list AI-related skills. Name the tools, the workflow and the result in each role so a hiring manager sees applied skill, not a keyword.'
          : `Employers in ${category} mentioned AI-related skills in ${aiInSample} of the latest ${sample.length} sampled listings. Pick one AI tool used in your actual work, use it on a real task, and write the result on your CV.`,
    },
  ];

  return {
    verdict,
    score,
    scoreParts: {
      demand: {
        points: Math.round(demandPoints * 10) / 10,
        max: 40,
        activeListings: categoryListings,
        skillDemandTotal,
        note: `${category} has ${categoryListings.toLocaleString('en-US')} active approved listings on HireSkys out of ${totalListings.toLocaleString('en-US')} across the board. Your detected skills appear in ${skillDemandTotal.toLocaleString('en-US')} active listings combined (a listing asking for two of your skills counts twice).`,
      },
      salary: {
        points: salaryPoints,
        max: salaryMax,
        medianUsd: studyRow ? studyRow.medianUsd : null,
        sampleSize: studyRow ? studyRow.sampleSize : null,
        overallMedianUsd: SALARY_STUDY.overall.medianUsd,
        note: studyRow
          ? `December 2026 HireSkys salary study: ${category} median disclosed salary $${studyRow.medianUsd.toLocaleString('en-US')} based on ${studyRow.sampleSize} clean USD annual ranges, versus $${SALARY_STUDY.overall.medianUsd.toLocaleString('en-US')} overall across ${SALARY_STUDY.overall.sampleSize.toLocaleString('en-US')} ranges. Disclosed-pay listings skew senior and US-based.`
          : `Our December 2026 salary study does not have a reliable median for ${category}, so salary is excluded from your score instead of estimated. The score is rescaled over demand and AI exposure only.`,
      },
      aiExposure: {
        points: aiPoints,
        max: 30,
        aiSkillListings: aiInSample,
        categoryListings: sample.length,
        note: `In the latest ${sample.length} ${category} listings we sampled, ${aiInSample} mention AI-related skills in the title or tags. ${userHasAiSkill ? 'Your CV already lists AI-related skills, which is the protective side of that change.' : 'Your CV does not list AI-related skills yet, which is where the exposure sits.'} This measures what employers ask for, not a prediction about your specific job.`,
      },
    },
    category,
    detectedSkills: detected,
    strengths: strengths.slice(0, 8),
    gaps,
    roadmap,
    shift,
    matchingJobs: jobs,
    videos,
    dataDate: new Date().toISOString().slice(0, 10),
    listingsAnalyzedNote: `Score based on live HireSkys listings on ${new Date().toISOString().slice(0, 10)} (${totalListings.toLocaleString('en-US')} active approved listings) and the December 2026 salary study (${SALARY_STUDY.analysedListings.toLocaleString('en-US')} listings analysed, ${SALARY_STUDY.overall.sampleSize.toLocaleString('en-US')} with clean USD annual ranges). Category detection confidence: ${confidence}${title ? `; CV title read as "${title}"` : ''}${years ? `; experience read as about ${years} years` : ''}. This is an evidence-based estimate, not a guarantee.`,
    parseNote:
      detected.length === 0
        ? 'We could not detect known skills in your CV text. The score leans on your field only — a skills section with exact tool and skill names will make the next report sharper.'
        : `Detected ${detected.length} known skills in your CV text.`,
  };
}

export { CATEGORIES };

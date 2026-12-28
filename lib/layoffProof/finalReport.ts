// Layoff-Proof Career Check — assistant-written final report (28 Dec 2026).
//
// The template analysis in analyze.ts is only a data pack (score numbers,
// demand counts, salary median). The report a person receives is written by
// the assistant after reading the full CV, and saved through the worker API
// in this structured shape. The server renders email HTML from it, so the
// design is always the same and no raw HTML ever arrives from outside.
//
// Validation here is the anti-slop gate: a report cannot be saved with
// YouTube search-result links, invented-looking video entries without a
// channel, or empty sections. What cannot be verified does not get saved.
//
// Courses (28 Dec 2026): Udemy courses matched to the person's gaps, each
// with its own Impact affiliate tracking link (trk.udemy.com/<code>).
// Optional — reports saved before courses existed have no courses field
// and must keep validating.

export interface FinalReport {
  /** First line of the report: straight answer, no false reassurance. */
  verdict: string;
  category: string;
  score: number;
  /** Score explanation with sample sizes, written from the data pack. */
  scoreSummary: string;
  strengths: { skill: string; evidence: string; demand: string }[];
  gaps: { skill: string; demand: string; whyItMatters: string }[];
  roadmap: { window: string; title: string; detail: string }[];
  shift: { targetCategory: string; detail: string } | null;
  matchingJobs: {
    title: string;
    company: string;
    location: string;
    salaryRange: string | null;
    datePosted: string;
    url: string;
    whyYou: string;
  }[];
  videos: {
    skill: string;
    title: string;
    channel: string;
    url: string;
    why: string;
  }[];
  courses: {
    skill: string;
    title: string;
    instructor: string;
    /** Affiliate tracking link the reader clicks (trk.udemy.com/<code>). */
    url: string;
    /** The real Udemy course page, kept for admin verification. */
    courseUrl: string;
    why: string;
  }[];
  closingNote: string;
  /** ISO date the numbers were verified. */
  dataDate: string;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}

function str(v: unknown, max = 4000): string | null {
  if (typeof v !== 'string') return null;
  const t = v.trim();
  if (!t || t.length > max) return null;
  return t;
}

function isHttpUrl(v: string): boolean {
  try {
    const u = new URL(v);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * A real video page only. Search-results links are rejected outright —
 * they are what made the template report look like a prediction.
 */
function isRealVideoUrl(v: string): boolean {
  try {
    const u = new URL(v);
    if (u.protocol !== 'https:') return false;
    if (u.hostname === 'youtu.be') return u.pathname.length > 1;
    if (
      u.hostname === 'www.youtube.com' ||
      u.hostname === 'youtube.com' ||
      u.hostname === 'm.youtube.com'
    ) {
      return u.pathname === '/watch' && !!u.searchParams.get('v');
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * A course link must be the affiliate tracking link generated for that
 * exact course (trk.udemy.com/<code>), or a plain Udemy course page.
 * Anything else — a search page, a shortener, another store — is not a
 * verified course recommendation.
 */
function isUdemyCourseLink(v: string): boolean {
  try {
    const u = new URL(v);
    if (u.protocol !== 'https:') return false;
    if (u.hostname === 'trk.udemy.com') return u.pathname.length > 1;
    if (u.hostname === 'www.udemy.com' || u.hostname === 'udemy.com') {
      return u.pathname.startsWith('/course/');
    }
    return false;
  } catch {
    return false;
  }
}

export type FinalReportCheck =
  | { ok: true; report: FinalReport }
  | { ok: false; error: string };

export function validateFinalReport(input: unknown): FinalReportCheck {
  if (!isRecord(input)) return { ok: false, error: 'final_report must be an object.' };

  const verdict = str(input.verdict, 1200);
  const category = str(input.category, 80);
  const scoreSummary = str(input.scoreSummary, 3000);
  const closingNote = str(input.closingNote, 2000);
  const dataDate = str(input.dataDate, 20);
  const score = input.score;
  if (!verdict) return { ok: false, error: 'verdict is required.' };
  if (!category) return { ok: false, error: 'category is required.' };
  if (!scoreSummary) return { ok: false, error: 'scoreSummary is required.' };
  if (!closingNote) return { ok: false, error: 'closingNote is required.' };
  if (!dataDate || !/^\d{4}-\d{2}-\d{2}$/.test(dataDate)) {
    return { ok: false, error: 'dataDate must be YYYY-MM-DD.' };
  }
  if (typeof score !== 'number' || !Number.isFinite(score) || score < 0 || score > 100) {
    return { ok: false, error: 'score must be a number between 0 and 100.' };
  }

  const strengthsRaw = Array.isArray(input.strengths) ? input.strengths : null;
  if (!strengthsRaw || strengthsRaw.length === 0 || strengthsRaw.length > 10) {
    return { ok: false, error: 'strengths must list 1-10 items with CV evidence.' };
  }
  const strengths: FinalReport['strengths'] = [];
  for (const item of strengthsRaw) {
    if (!isRecord(item)) return { ok: false, error: 'strengths items must be objects.' };
    const skill = str(item.skill, 80);
    const evidence = str(item.evidence, 800);
    const demand = str(item.demand, 400);
    if (!skill || !evidence || !demand) {
      return { ok: false, error: 'each strength needs skill, evidence and demand.' };
    }
    strengths.push({ skill, evidence, demand });
  }

  const gapsRaw = Array.isArray(input.gaps) ? input.gaps : null;
  if (!gapsRaw || gapsRaw.length > 8) {
    return { ok: false, error: 'gaps must list at most 8 items.' };
  }
  const gaps: FinalReport['gaps'] = [];
  for (const item of gapsRaw) {
    if (!isRecord(item)) return { ok: false, error: 'gaps items must be objects.' };
    const skill = str(item.skill, 80);
    const demand = str(item.demand, 400);
    const whyItMatters = str(item.whyItMatters, 800);
    if (!skill || !demand || !whyItMatters) {
      return { ok: false, error: 'each gap needs skill, demand and whyItMatters.' };
    }
    gaps.push({ skill, demand, whyItMatters });
  }

  const roadmapRaw = Array.isArray(input.roadmap) ? input.roadmap : null;
  if (!roadmapRaw || roadmapRaw.length === 0 || roadmapRaw.length > 6) {
    return { ok: false, error: 'roadmap must list 1-6 steps.' };
  }
  const roadmap: FinalReport['roadmap'] = [];
  for (const item of roadmapRaw) {
    if (!isRecord(item)) return { ok: false, error: 'roadmap items must be objects.' };
    const window = str(item.window, 40);
    const title = str(item.title, 160);
    const detail = str(item.detail, 1500);
    if (!window || !title || !detail) {
      return { ok: false, error: 'each roadmap step needs window, title and detail.' };
    }
    roadmap.push({ window, title, detail });
  }

  let shift: FinalReport['shift'] = null;
  if (input.shift !== null && input.shift !== undefined) {
    if (!isRecord(input.shift)) return { ok: false, error: 'shift must be an object or null.' };
    const targetCategory = str(input.shift.targetCategory, 80);
    const detail = str(input.shift.detail, 2000);
    if (!targetCategory || !detail) {
      return { ok: false, error: 'shift needs targetCategory and detail.' };
    }
    shift = { targetCategory, detail };
  }

  const jobsRaw = Array.isArray(input.matchingJobs) ? input.matchingJobs : null;
  if (!jobsRaw || jobsRaw.length > 10) {
    return { ok: false, error: 'matchingJobs must list at most 10 jobs.' };
  }
  const matchingJobs: FinalReport['matchingJobs'] = [];
  for (const item of jobsRaw) {
    if (!isRecord(item)) return { ok: false, error: 'matchingJobs items must be objects.' };
    const title = str(item.title, 200);
    const company = str(item.company, 120);
    const location = str(item.location, 160);
    const datePosted = str(item.datePosted, 40);
    const url = str(item.url, 500);
    const whyYou = str(item.whyYou, 600);
    const salaryRange =
      item.salaryRange === null || item.salaryRange === undefined
        ? null
        : str(item.salaryRange, 120);
    if (!title || !company || !location || !datePosted || !url || !whyYou) {
      return {
        ok: false,
        error: 'each job needs title, company, location, datePosted, url and whyYou.',
      };
    }
    if (!isHttpUrl(url)) return { ok: false, error: `job url is not a valid URL: ${url}` };
    matchingJobs.push({ title, company, location, salaryRange, datePosted, url, whyYou });
  }

  const videosRaw = Array.isArray(input.videos) ? input.videos : null;
  if (!videosRaw || videosRaw.length > 10) {
    return { ok: false, error: 'videos must list at most 10 videos.' };
  }
  const videos: FinalReport['videos'] = [];
  for (const item of videosRaw) {
    if (!isRecord(item)) return { ok: false, error: 'videos items must be objects.' };
    const skill = str(item.skill, 80);
    const title = str(item.title, 300);
    const channel = str(item.channel, 160);
    const url = str(item.url, 500);
    const why = str(item.why, 600);
    if (!skill || !title || !channel || !url || !why) {
      return { ok: false, error: 'each video needs skill, title, channel, url and why.' };
    }
    if (/youtube search/i.test(title) || /search results/i.test(channel)) {
      return { ok: false, error: 'search-result entries are not videos; verify a real video.' };
    }
    if (!isRealVideoUrl(url)) {
      return { ok: false, error: `video url must be a real YouTube watch page: ${url}` };
    }
    videos.push({ skill, title, channel, url, why });
  }

  // Courses are optional: reports saved before 28 Dec 2026 have no
  // courses field and must still validate and send.
  const coursesRaw =
    input.courses === undefined || input.courses === null
      ? []
      : Array.isArray(input.courses)
        ? input.courses
        : null;
  if (!coursesRaw || coursesRaw.length > 5) {
    return { ok: false, error: 'courses must list at most 5 courses.' };
  }
  const courses: FinalReport['courses'] = [];
  for (const item of coursesRaw) {
    if (!isRecord(item)) return { ok: false, error: 'courses items must be objects.' };
    const skill = str(item.skill, 80);
    const title = str(item.title, 300);
    const instructor = str(item.instructor, 160);
    const url = str(item.url, 500);
    const courseUrl = str(item.courseUrl, 500);
    const why = str(item.why, 600);
    if (!skill || !title || !instructor || !url || !courseUrl || !why) {
      return {
        ok: false,
        error: 'each course needs skill, title, instructor, url, courseUrl and why.',
      };
    }
    if (!isUdemyCourseLink(url)) {
      return {
        ok: false,
        error: `course url must be its trk.udemy.com affiliate link or Udemy course page: ${url}`,
      };
    }
    if (!isUdemyCourseLink(courseUrl) || courseUrl.includes('trk.udemy.com')) {
      return {
        ok: false,
        error: `courseUrl must be the real Udemy course page: ${courseUrl}`,
      };
    }
    courses.push({ skill, title, instructor, url, courseUrl, why });
  }

  return {
    ok: true,
    report: {
      verdict,
      category,
      score: Math.round(score),
      scoreSummary,
      strengths,
      gaps,
      roadmap,
      shift,
      matchingJobs,
      videos,
      courses,
      closingNote,
      dataDate,
    },
  };
}

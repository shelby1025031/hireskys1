/**
 * Layoff-Proof Career Check — core taxonomy, CV signal detection and the
 * December 2026 salary-study constants.
 *
 * Pure module: no I/O, no database, safe to import from server code.
 * Every number shown to a user must come from real HireSkys data and be
 * presented with its sample size — nothing here invents figures.
 */

/** The 15 values used in `jobs.category`. Order matches the site taxonomy. */
export const CATEGORIES = [
  'Development',
  'Mobile App',
  'AI & Machine Learning',
  'Design & Creative',
  'Video & Animation',
  'Audio & Voice',
  'Writing & Translation',
  'Marketing & Sales',
  'Admin & Support',
  'Customer Service',
  'Finance & Accounting',
  'Legal & HR',
  'Education & Coaching',
  'Data Science & Analytics',
  'Engineering & Architecture',
] as const;

export type Category = (typeof CATEGORIES)[number];

export function isCategory(value: unknown): value is Category {
  return typeof value === 'string' && (CATEGORIES as readonly string[]).includes(value);
}

/**
 * Title / role phrases that signal a category in CV text. Matched
 * case-insensitively on word boundaries; phrases found in the CV title or
 * opening lines weigh more than phrases buried in the body.
 */
export const CATEGORY_KEYWORDS: Record<Category, string[]> = {
  Development: [
    'software engineer',
    'software developer',
    'web developer',
    'frontend developer',
    'front-end developer',
    'backend developer',
    'back-end developer',
    'full stack developer',
    'full-stack developer',
    'fullstack developer',
    'web engineer',
    'application developer',
    'programmer',
    'devops engineer',
    'site reliability engineer',
    'qa engineer',
    'quality assurance engineer',
    'security engineer',
    'systems engineer',
    'cloud engineer',
    'platform engineer',
    'wordpress developer',
    'shopify developer',
  ],
  'Mobile App': [
    'mobile developer',
    'mobile app developer',
    'mobile engineer',
    'android developer',
    'ios developer',
    'android engineer',
    'ios engineer',
    'flutter developer',
    'react native developer',
    'mobile application developer',
  ],
  'AI & Machine Learning': [
    'machine learning engineer',
    'ml engineer',
    'ai engineer',
    'artificial intelligence engineer',
    'deep learning engineer',
    'nlp engineer',
    'computer vision engineer',
    'ai specialist',
    'prompt engineer',
    'research scientist',
    'applied scientist',
    'ai consultant',
    'automation specialist',
  ],
  'Design & Creative': [
    'graphic designer',
    'ui designer',
    'ux designer',
    'ui/ux designer',
    'product designer',
    'visual designer',
    'brand designer',
    'web designer',
    'interaction designer',
    'creative designer',
    'illustrator',
    'art director',
    'design lead',
    'ux researcher',
  ],
  'Video & Animation': [
    'video editor',
    'video producer',
    'motion graphics designer',
    'motion designer',
    'animator',
    '2d animator',
    '3d animator',
    'videographer',
    'video production specialist',
    'multimedia specialist',
    'content creator',
  ],
  'Audio & Voice': [
    'voice over artist',
    'voice-over artist',
    'voice actor',
    'voice artist',
    'audio editor',
    'audio engineer',
    'sound designer',
    'podcast producer',
    'podcast editor',
    'audio producer',
    'music producer',
  ],
  'Writing & Translation': [
    'content writer',
    'copywriter',
    'technical writer',
    'blog writer',
    'ghostwriter',
    'translator',
    'proofreader',
    'editor',
    'content strategist',
    'seo writer',
    'resume writer',
    'medical writer',
    'grant writer',
  ],
  'Marketing & Sales': [
    'digital marketer',
    'marketing manager',
    'marketing specialist',
    'seo specialist',
    'seo expert',
    'social media manager',
    'social media specialist',
    'growth marketer',
    'performance marketer',
    'sales representative',
    'sales executive',
    'sales manager',
    'account executive',
    'business development representative',
    'business development manager',
    'lead generation specialist',
    'email marketer',
    'ppc specialist',
    'media buyer',
    'brand manager',
  ],
  'Admin & Support': [
    'virtual assistant',
    'executive assistant',
    'administrative assistant',
    'admin assistant',
    'office administrator',
    'data entry specialist',
    'data entry operator',
    'operations manager',
    'operations specialist',
    'project manager',
    'project coordinator',
    'business analyst',
    'supply chain specialist',
    'logistics coordinator',
    'research assistant',
    'transcriptionist',
    'office manager',
  ],
  'Customer Service': [
    'customer support specialist',
    'customer support representative',
    'customer service representative',
    'customer service specialist',
    'customer success manager',
    'customer success specialist',
    'support specialist',
    'support agent',
    'chat support agent',
    'call center agent',
    'technical support specialist',
    'help desk specialist',
    'community manager',
    'client support specialist',
  ],
  'Finance & Accounting': [
    'accountant',
    'bookkeeper',
    'financial analyst',
    'finance manager',
    'accounts payable specialist',
    'accounts receivable specialist',
    'payroll specialist',
    'tax preparer',
    'tax consultant',
    'auditor',
    'financial controller',
    'staff accountant',
    'senior accountant',
    'billing specialist',
  ],
  'Legal & HR': [
    'paralegal',
    'legal assistant',
    'legal researcher',
    'attorney',
    'lawyer',
    'recruiter',
    'talent acquisition specialist',
    'hr manager',
    'human resources manager',
    'hr specialist',
    'human resources specialist',
    'hr generalist',
    'people operations specialist',
    'contract specialist',
    'compliance officer',
  ],
  'Education & Coaching': [
    'teacher',
    'tutor',
    'online tutor',
    'instructor',
    'curriculum designer',
    'instructional designer',
    'education specialist',
    'academic coach',
    'career coach',
    'life coach',
    'esl teacher',
    'professor',
    'lecturer',
    'training specialist',
  ],
  'Data Science & Analytics': [
    'data analyst',
    'data scientist',
    'business intelligence analyst',
    'bi analyst',
    'analytics manager',
    'data engineer',
    'analytics engineer',
    'statistician',
    'reporting analyst',
    'insights analyst',
    'data visualization specialist',
  ],
  'Engineering & Architecture': [
    'civil engineer',
    'mechanical engineer',
    'electrical engineer',
    'structural engineer',
    'architect',
    'architectural designer',
    'cad designer',
    'cad technician',
    'design engineer',
    'industrial engineer',
    'chemical engineer',
    'environmental engineer',
    'urban planner',
    'draftsman',
    'drafter',
  ],
};

export interface SkillDef {
  /** Canonical display name, as it appears in remote-job skill tags. */
  name: string;
  /** Spellings searched for in CV text (the name itself is always included). */
  aliases: string[];
  category: Category;
}

function skill(name: string, category: Category, aliases: string[] = []): SkillDef {
  return { name, category, aliases: Array.from(new Set([name, ...aliases])) };
}

/**
 * Skills that actually appear as tags on remote job listings, grouped by the
 * category they most often belong to. Used to detect what a CV evidences and
 * to compare against live listing demand per skill.
 */
export const SKILL_TAXONOMY: SkillDef[] = [
  // Development
  skill('React', 'Development', ['React.js', 'ReactJS']),
  skill('Next.js', 'Development', ['NextJS', 'Next js']),
  skill('Node.js', 'Development', ['NodeJS', 'Node js', 'Node']),
  skill('TypeScript', 'Development'),
  skill('JavaScript', 'Development', ['JS', 'ECMAScript']),
  skill('Python', 'Development'),
  skill('PHP', 'Development'),
  skill('Laravel', 'Development'),
  skill('Java', 'Development'),
  skill('C#', 'Development', ['CSharp', 'C Sharp']),
  skill('C++', 'Development', ['CPP']),
  skill('.NET', 'Development', ['dotnet', 'ASP.NET', '.NET Core', 'Dot Net']),
  // Bare "Go" is not searched: it false-matches "go-getter" / "go-to-market".
  { name: 'Go', category: 'Development', aliases: ['Golang'] },
  skill('Rust', 'Development'),
  skill('HTML', 'Development', ['HTML5']),
  skill('CSS', 'Development', ['CSS3']),
  skill('Vue.js', 'Development', ['VueJS', 'Vue']),
  skill('Angular', 'Development', ['AngularJS']),
  skill('Django', 'Development'),
  skill('WordPress', 'Development'),
  skill('Shopify', 'Development'),
  skill('PostgreSQL', 'Development', ['Postgres']),
  skill('MySQL', 'Development'),
  skill('MongoDB', 'Development', ['Mongo']),
  skill('GraphQL', 'Development'),
  skill('REST API', 'Development', ['REST APIs', 'RESTful', 'RESTful API']),
  skill('Git', 'Development', ['GitHub', 'GitLab']),
  skill('Linux', 'Development'),
  skill('AWS', 'Development', ['Amazon Web Services']),
  skill('Azure', 'Development', ['Microsoft Azure']),
  skill('Google Cloud', 'Development', ['GCP', 'Google Cloud Platform']),
  skill('Docker', 'Development'),
  skill('Kubernetes', 'Development', ['K8s']),
  skill('DevOps', 'Development'),
  skill('Cybersecurity', 'Development', ['Cyber Security', 'Information Security', 'InfoSec']),
  skill('QA Testing', 'Development', ['Quality Assurance', 'Software Testing', 'QA', 'Test Automation']),
  skill('Product Management', 'Development', ['Product Manager']),
  skill('Agile', 'Development'),
  skill('Scrum', 'Development'),

  // Mobile App
  skill('Flutter', 'Mobile App'),
  skill('React Native', 'Mobile App'),
  skill('Swift', 'Mobile App', ['SwiftUI']),
  skill('Kotlin', 'Mobile App'),
  skill('Dart', 'Mobile App'),
  skill('Android Development', 'Mobile App', ['Android SDK', 'Android Studio']),
  skill('iOS Development', 'Mobile App', ['iOS SDK', 'Xcode']),

  // AI & Machine Learning
  skill('Machine Learning', 'AI & Machine Learning', ['ML']),
  skill('Deep Learning', 'AI & Machine Learning'),
  skill('Prompt Engineering', 'AI & Machine Learning', ['Prompt Engineer']),
  skill('TensorFlow', 'AI & Machine Learning'),
  skill('PyTorch', 'AI & Machine Learning'),
  skill('NLP', 'AI & Machine Learning', ['Natural Language Processing']),
  skill('Computer Vision', 'AI & Machine Learning'),
  skill('Large Language Models', 'AI & Machine Learning', ['LLM', 'LLMs']),
  skill('ChatGPT', 'AI & Machine Learning', ['GPT-4', 'GPT']),
  skill('AI Tools', 'AI & Machine Learning', ['Generative AI', 'GenAI', 'AI-powered tools']),

  // Design & Creative
  skill('Figma', 'Design & Creative'),
  skill('UI Design', 'Design & Creative', ['User Interface Design', 'UI/UX', 'UI UX']),
  skill('UX Design', 'Design & Creative', ['User Experience Design', 'UI/UX', 'UI UX', 'UX Research']),
  skill('Graphic Design', 'Design & Creative'),
  skill('Photoshop', 'Design & Creative', ['Adobe Photoshop']),
  skill('Illustrator', 'Design & Creative', ['Adobe Illustrator']),
  skill('Brand Design', 'Design & Creative', ['Branding', 'Brand Identity']),
  skill('Logo Design', 'Design & Creative'),
  skill('Web Design', 'Design & Creative'),
  skill('Mobile Design', 'Design & Creative', ['App Design']),
  skill('Adobe XD', 'Design & Creative'),
  skill('InDesign', 'Design & Creative', ['Adobe InDesign']),
  skill('Canva', 'Design & Creative'),

  // Video & Animation
  skill('Video Editing', 'Video & Animation'),
  skill('Premiere Pro', 'Video & Animation', ['Adobe Premiere', 'Adobe Premiere Pro']),
  skill('After Effects', 'Video & Animation', ['Adobe After Effects']),
  skill('Video Production', 'Video & Animation'),
  skill('Motion Graphics', 'Video & Animation'),
  skill('Animation', 'Video & Animation', ['2D Animation', '3D Animation']),
  skill('DaVinci Resolve', 'Video & Animation'),

  // Audio & Voice
  skill('Voice Over', 'Audio & Voice', ['Voiceover', 'Voice-Over']),
  skill('Audio Editing', 'Audio & Voice'),
  skill('Audio Production', 'Audio & Voice'),
  skill('Sound Design', 'Audio & Voice'),
  skill('Podcast Production', 'Audio & Voice', ['Podcast Editing']),

  // Writing & Translation
  skill('Copywriting', 'Writing & Translation'),
  skill('Content Writing', 'Writing & Translation'),
  skill('Technical Writing', 'Writing & Translation'),
  skill('Translation', 'Writing & Translation', ['Translator']),
  skill('Proofreading', 'Writing & Translation'),
  skill('Editing', 'Writing & Translation'),
  skill('Blog Writing', 'Writing & Translation'),
  skill('Resume Writing', 'Writing & Translation', ['CV Writing']),
  skill('Ghostwriting', 'Writing & Translation'),

  // Marketing & Sales
  skill('SEO', 'Marketing & Sales', ['Search Engine Optimization']),
  skill('Social Media', 'Marketing & Sales', ['Social Media Marketing', 'Social Media Management']),
  skill('Google Ads', 'Marketing & Sales', ['Google AdWords', 'PPC']),
  skill('Facebook Ads', 'Marketing & Sales', ['Meta Ads', 'Facebook Advertising']),
  skill('Email Marketing', 'Marketing & Sales', ['Mailchimp', 'Klaviyo']),
  skill('Lead Generation', 'Marketing & Sales'),
  skill('Sales', 'Marketing & Sales'),
  skill('Cold Calling', 'Marketing & Sales'),
  skill('Salesforce', 'Marketing & Sales'),
  skill('HubSpot', 'Marketing & Sales'),

  // Admin & Support
  skill('Excel', 'Admin & Support', ['Microsoft Excel', 'MS Excel']),
  skill('Data Entry', 'Admin & Support'),
  skill('Virtual Assistance', 'Admin & Support', ['Virtual Assistant']),
  skill('Executive Assistance', 'Admin & Support', ['Executive Assistant']),
  skill('Research', 'Admin & Support'),
  skill('Transcription', 'Admin & Support'),
  skill('Project Management', 'Admin & Support'),
  skill('Automation', 'Admin & Support', ['Workflow Automation']),
  skill('Zapier', 'Admin & Support'),
  skill('Notion', 'Admin & Support'),
  skill('Slack', 'Admin & Support'),
  skill('Jira', 'Admin & Support'),
  skill('Asana', 'Admin & Support'),
  skill('Trello', 'Admin & Support'),
  skill('Communication', 'Admin & Support', ['Communication Skills']),
  skill('Microsoft Office', 'Admin & Support', ['MS Office', 'Office 365', 'Microsoft 365']),
  skill('Google Workspace', 'Admin & Support', ['G Suite', 'Google Sheets', 'Google Docs']),
  skill('Business Analysis', 'Admin & Support'),
  skill('Operations', 'Admin & Support', ['Operations Management']),
  skill('Supply Chain', 'Admin & Support'),
  skill('Logistics', 'Admin & Support'),

  // Customer Service
  skill('Zendesk', 'Customer Service'),
  skill('Customer Support', 'Customer Service', ['Customer Service']),
  skill('Chat Support', 'Customer Service', ['Live Chat']),
  skill('Call Center', 'Customer Service', ['Call Centre']),
  skill('Community Management', 'Customer Service'),
  skill('Intercom', 'Customer Service'),
  skill('Freshdesk', 'Customer Service'),

  // Finance & Accounting
  skill('QuickBooks', 'Finance & Accounting'),
  skill('Bookkeeping', 'Finance & Accounting'),
  skill('Accounting', 'Finance & Accounting'),
  skill('Tax Preparation', 'Finance & Accounting', ['Tax Filing']),
  skill('Xero', 'Finance & Accounting'),
  skill('Financial Analysis', 'Finance & Accounting'),
  skill('Financial Modeling', 'Finance & Accounting', ['Financial Modelling']),
  skill('Forecasting', 'Finance & Accounting'),
  skill('Payroll', 'Finance & Accounting'),

  // Legal & HR
  skill('Recruitment', 'Legal & HR', ['Recruiting']),
  skill('Talent Acquisition', 'Legal & HR'),
  skill('Legal Research', 'Legal & HR'),
  skill('Paralegal', 'Legal & HR'),
  skill('HR Management', 'Legal & HR', ['Human Resources']),
  skill('Onboarding', 'Legal & HR'),
  skill('Contract Review', 'Legal & HR', ['Contract Drafting']),

  // Education & Coaching
  skill('Tutoring', 'Education & Coaching', ['Tutor']),
  skill('Curriculum Design', 'Education & Coaching', ['Curriculum Development']),
  skill('Instructional Design', 'Education & Coaching'),
  skill('Online Teaching', 'Education & Coaching', ['ESL Teaching', 'Teaching']),
  skill('Lesson Planning', 'Education & Coaching'),

  // Data Science & Analytics
  skill('SQL', 'Data Science & Analytics'),
  skill('Power BI', 'Data Science & Analytics'),
  skill('Tableau', 'Data Science & Analytics'),
  skill('Data Analysis', 'Data Science & Analytics'),
  skill('Statistics', 'Data Science & Analytics', ['Statistical Analysis']),
  skill('Data Visualization', 'Data Science & Analytics', ['Data Visualisation']),
  skill('Google Analytics', 'Data Science & Analytics', ['GA4']),

  // Engineering & Architecture
  skill('CAD', 'Engineering & Architecture'),
  skill('AutoCAD', 'Engineering & Architecture'),
  skill('SolidWorks', 'Engineering & Architecture'),
  skill('Revit', 'Engineering & Architecture'),
  skill('Architectural Design', 'Engineering & Architecture'),
  skill('Civil Engineering', 'Engineering & Architecture'),
  skill('Mechanical Engineering', 'Engineering & Architecture'),
  skill('Electrical Engineering', 'Engineering & Architecture'),
  skill('Structural Engineering', 'Engineering & Architecture'),
];

/**
 * Skill names that count as "AI-adjacent" when measuring how much of a
 * category's live demand already asks for AI skills. Derived from the
 * taxonomy so the list cannot drift from it.
 */
export const AI_RELATED_SKILLS: string[] = SKILL_TAXONOMY.filter(
  (s) =>
    s.category === 'AI & Machine Learning' ||
    s.name === 'Automation' ||
    s.name === 'Zapier',
).map((s) => s.name);

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Word-boundary pattern that also behaves for names like C++, C#, .NET and
 * Node.js, where \b is unreliable:
 * - the character before the match may not be a letter, digit, "+", "#" or "."
 *   (so "Java" does not match inside "JavaScript", "SQL" not inside "MySQL",
 *   and ".NET" not inside "ASP.NET" — that spelling is its own alias);
 * - the character after the match may not be a letter, digit, "+" or "#"
 *   (so "C" style prefixes and "Sales" inside "Salesforce" do not match,
 *   while a sentence-ending "." after "C#." still counts).
 */
function aliasPattern(alias: string): RegExp {
  return new RegExp(`(?<![A-Za-z0-9+#.])${escapeRegExp(alias)}(?![A-Za-z0-9+#])`, 'i');
}

const SKILL_PATTERNS: { def: SkillDef; patterns: RegExp[] }[] = SKILL_TAXONOMY.map((def) => ({
  def,
  patterns: def.aliases.map(aliasPattern),
}));

export interface DetectedSkill {
  skill: string;
  category: Category;
}

/**
 * Detect taxonomy skills evidenced in CV text. Case-insensitive,
 * word-boundary alias matching, each skill returned at most once,
 * in taxonomy order.
 */
export function detectSkills(text: string): DetectedSkill[] {
  if (!text) return [];
  const found: DetectedSkill[] = [];
  for (const { def, patterns } of SKILL_PATTERNS) {
    if (patterns.some((pattern) => pattern.test(text))) {
      found.push({ skill: def.name, category: def.category });
    }
  }
  return found;
}

const TITLE_SIGNAL_WORDS = [
  'engineer',
  'developer',
  'designer',
  'manager',
  'analyst',
  'specialist',
  'consultant',
  'writer',
  'editor',
  'accountant',
  'bookkeeper',
  'teacher',
  'tutor',
  'instructor',
  'assistant',
  'representative',
  'executive',
  'lead',
  'architect',
  'scientist',
  'marketer',
  'recruiter',
  'paralegal',
  'attorney',
  'lawyer',
  'administrator',
  'coordinator',
  'producer',
  'animator',
  'illustrator',
  'translator',
  'copywriter',
  'programmer',
  'strategist',
  'officer',
  'director',
  'agent',
  'support',
  'coach',
  'professor',
  'lecturer',
  'auditor',
  'controller',
  'generalist',
  'technician',
  'drafter',
  'videographer',
  'creator',
];

/**
 * Best-effort job title from the opening lines of a CV. Returns the first
 * short line that reads like a role title, or null when nothing qualifies —
 * never guesses a title out of body text.
 */
export function extractTitle(text: string): string | null {
  if (!text) return null;
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .slice(0, 15);

  for (const rawLine of lines) {
    // "Senior React Developer | Berlin" — the title is the first segment.
    const line = rawLine.split('|')[0].trim();
    if (line.length < 3 || line.length > 80) continue;
    if (line.includes('@') || /https?:\/\//i.test(line) || /www\./i.test(line)) continue;
    if (/^(curriculum vitae|resume|cv|profile|summary|about me|objective|contact)$/i.test(line)) {
      continue;
    }
    const letters = line.replace(/[^A-Za-z]/g, '').length;
    if (letters < line.length * 0.5) continue; // phone numbers, dates, rules
    const lower = ` ${line.toLowerCase()} `;
    const hasSignal = TITLE_SIGNAL_WORDS.some((word) =>
      new RegExp(`(?<![a-z])${escapeRegExp(word)}(?![a-z])`).test(lower),
    );
    if (hasSignal) return line;
  }
  return null;
}

export interface CategoryDetection {
  category: Category | null;
  confidence: 'high' | 'medium' | 'low';
  signals: string[];
}

/**
 * Decide which job category a CV belongs to.
 * A valid declared category (the user picked it in the form) always wins
 * with high confidence. Otherwise title keywords weigh most, then category
 * keywords anywhere in the text, then the category mix of detected skills.
 */
export function detectCategory(
  text: string,
  skills: DetectedSkill[],
  declared?: string | null,
): CategoryDetection {
  if (isCategory(declared)) {
    return {
      category: declared,
      confidence: 'high',
      signals: [`You selected "${declared}" as your field.`],
    };
  }

  const title = extractTitle(text);
  const head = text.slice(0, 600);
  const scores = new Map<Category, number>();
  const evidence = new Map<Category, string[]>();
  const add = (category: Category, points: number, signal: string) => {
    scores.set(category, (scores.get(category) ?? 0) + points);
    const list = evidence.get(category) ?? [];
    if (list.length < 4) list.push(signal);
    evidence.set(category, list);
  };

  for (const category of CATEGORIES) {
    for (const keyword of CATEGORY_KEYWORDS[category]) {
      const pattern = aliasPattern(keyword);
      if (title && pattern.test(title)) {
        add(category, 4, `Your CV title mentions "${keyword}".`);
      } else if (pattern.test(head)) {
        add(category, 2, `Your CV opening mentions "${keyword}".`);
      } else if (pattern.test(text)) {
        add(category, 1, `Your CV mentions "${keyword}".`);
      }
    }
  }

  const skillCounts = new Map<Category, number>();
  for (const detected of skills) {
    skillCounts.set(detected.category, (skillCounts.get(detected.category) ?? 0) + 1);
  }
  for (const [category, count] of skillCounts) {
    add(
      category,
      Math.min(count, 6),
      `${count} detected skill${count === 1 ? '' : 's'} belong${count === 1 ? 's' : ''} to ${category}.`,
    );
  }

  const ranked = [...scores.entries()].sort((a, b) => b[1] - a[1]);
  if (ranked.length === 0 || ranked[0][1] === 0) {
    return { category: null, confidence: 'low', signals: [] };
  }

  const [topCategory, topScore] = ranked[0];
  const runnerUpScore = ranked[1]?.[1] ?? 0;
  const margin = topScore - runnerUpScore;

  let confidence: CategoryDetection['confidence'] = 'low';
  if (topScore >= 7 && margin >= 3) confidence = 'high';
  else if (topScore >= 4 && margin >= 1) confidence = 'medium';

  return {
    category: topCategory,
    confidence,
    signals: evidence.get(topCategory) ?? [],
  };
}

/**
 * Years of experience, only when the CV states it or dated roles make it
 * unambiguous. Explicit "X years of experience" wins; otherwise the span
 * from the earliest role start year to the latest role end year (or the
 * current year for "Present") is used. Returns null when neither is solid.
 */
export function extractExperienceYears(text: string): number | null {
  if (!text) return null;

  const explicitPatterns = [
    /(\d{1,2})\s*\+?\s*(?:years?|yrs?)\.?\s+(?:of\s+)?(?:professional\s+|work\s+|industry\s+|relevant\s+)?experience/i,
    /experience\s+(?:of\s+)?(\d{1,2})\s*\+?\s*(?:years?|yrs?)/i,
    /(\d{1,2})\s*\+?\s*(?:years?|yrs?)\s+(?:in|as|working)\b/i,
  ];
  for (const pattern of explicitPatterns) {
    const match = text.match(pattern);
    if (match) {
      const years = Number.parseInt(match[1], 10);
      if (years >= 1 && years <= 50) return years;
    }
  }

  const currentYear = new Date().getFullYear();
  const rangePattern =
    /\b(19\d{2}|20\d{2})\s*(?:[-–—]|to)\s*(19\d{2}|20\d{2}|present|current|now|date)\b/gi;
  let earliestStart: number | null = null;
  let latestEnd: number | null = null;
  for (const match of text.matchAll(rangePattern)) {
    const start = Number.parseInt(match[1], 10);
    const endToken = match[2].toLowerCase();
    const end = /^\d{4}$/.test(endToken) ? Number.parseInt(endToken, 10) : currentYear;
    if (start < 1970 || start > currentYear || end < start || end > currentYear) continue;
    earliestStart = earliestStart === null ? start : Math.min(earliestStart, start);
    latestEnd = latestEnd === null ? end : Math.max(latestEnd, end);
  }
  if (earliestStart !== null && latestEnd !== null) {
    const span = latestEnd - earliestStart;
    if (span >= 1 && span <= 50) return span;
  }
  return null;
}

export interface SalaryStudyRow {
  /** Median advertised annual salary, USD. */
  medianUsd: number;
  /** Listings in the category that disclosed a salary (the sample). */
  sampleSize: number;
  /** Active listings in the category when the study ran. */
  activeListings: number;
  /** True when the published median was rounded/approximate in the study. */
  approximate: boolean;
}

/**
 * Source: HireSkys remote salary study, December 2026 (data date
 * 2026-12-20). 15,878 active remote listings analysed; 3,061 disclosed a
 * salary. Medians below are the study's published category medians with
 * their salary-disclosing sample sizes — always show the sample size next
 * to a median. Mobile App, Video & Animation and Audio & Voice had no
 * study row, so they stay null: no number is invented for them.
 */
export const SALARY_STUDY: {
  source: string;
  date: string;
  analysedListings: number;
  overall: { medianUsd: number; sampleSize: number };
  byCategory: Record<Category, SalaryStudyRow | null>;
} = {
  source: 'HireSkys remote salary study, December 2026',
  date: '2026-12-20',
  analysedListings: 15878,
  overall: { medianUsd: 140000, sampleSize: 3061 },
  byCategory: {
    Development: { medianUsd: 165800, sampleSize: 340, activeListings: 1478, approximate: true },
    'Mobile App': null,
    'AI & Machine Learning': {
      medianUsd: 186250,
      sampleSize: 164,
      activeListings: 1552,
      approximate: false,
    },
    'Design & Creative': { medianUsd: 142500, sampleSize: 59, activeListings: 502, approximate: false },
    'Video & Animation': null,
    'Audio & Voice': null,
    'Writing & Translation': {
      medianUsd: 95000,
      sampleSize: 35,
      activeListings: 223,
      approximate: false,
    },
    'Marketing & Sales': {
      medianUsd: 137800,
      sampleSize: 683,
      activeListings: 3397,
      approximate: true,
    },
    'Admin & Support': { medianUsd: 105000, sampleSize: 362, activeListings: 1627, approximate: false },
    'Customer Service': {
      medianUsd: 89700,
      sampleSize: 122,
      activeListings: 1221,
      approximate: true,
    },
    'Finance & Accounting': {
      medianUsd: 122200,
      sampleSize: 220,
      activeListings: 908,
      approximate: true,
    },
    'Legal & HR': { medianUsd: 143200, sampleSize: 325, activeListings: 1208, approximate: true },
    'Education & Coaching': {
      medianUsd: 85000,
      sampleSize: 47,
      activeListings: 239,
      approximate: false,
    },
    'Data Science & Analytics': {
      medianUsd: 145000,
      sampleSize: 213,
      activeListings: 801,
      approximate: false,
    },
    'Engineering & Architecture': {
      medianUsd: 157750,
      sampleSize: 412,
      activeListings: 1498,
      approximate: false,
    },
  },
};

/**
 * The full report payload produced by the analysis step and rendered into
 * the report email after manual review. Every figure carries the sample it
 * came from; null means "no real data", never a placeholder number.
 */
export interface ReportData {
  verdict: string;
  score: number;
  scoreParts: {
    demand: {
      points: number;
      max: number;
      activeListings: number;
      skillDemandTotal: number;
      note: string;
    };
    salary: {
      points: number;
      max: number;
      medianUsd: number | null;
      sampleSize: number | null;
      overallMedianUsd: number;
      note: string;
    };
    aiExposure: {
      points: number;
      max: number;
      aiSkillListings: number;
      categoryListings: number;
      note: string;
    };
  };
  category: Category;
  detectedSkills: DetectedSkill[];
  strengths: { skill: string; activeListings: number }[];
  gaps: { skill: string; activeListings: number }[];
  roadmap: { window: string; title: string; detail: string }[];
  shift: null | {
    targetCategory: Category;
    overlapSkills: string[];
    overlapPct: number;
    targetActiveListings: number;
    targetMedianUsd: number | null;
    targetSampleSize: number | null;
  };
  matchingJobs: {
    id: string;
    title: string;
    company: string;
    location: string;
    salaryRange: string | null;
    datePosted: string;
    url: string;
    matchedSkills: string[];
  }[];
  videos: { skill: string; title: string; url: string; channel: string }[];
  dataDate: string;
  listingsAnalyzedNote: string;
  parseNote: string;
}

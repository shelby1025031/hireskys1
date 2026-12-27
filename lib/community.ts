// Community Phase 1 shared constants + spam guards (27 Dec 2026)
export const TOPICS = [
  { tag: 'ScamAlerts', label: 'Scam Alerts' },
  { tag: 'InterviewExperiences', label: 'Interview Experiences' },
  { tag: 'SalaryDiscussion', label: 'Salary Discussion' },
  { tag: 'RemoteTools', label: 'Remote Tools' },
  { tag: 'SuccessStories', label: 'Success Stories' },
  { tag: 'General', label: 'General' },
] as const;

export type CommunityPost = {
  id: string; user_id: string; author_name: string | null; author_avatar: string | null;
  title: string; content: string; space_tag: string | null; is_anonymous: boolean;
  upvotes: number; views: number; slug: string; status: string;
  image_url: string | null; company_slug: string | null; created_at: string;
};

export function slugify(title: string): string {
  const base = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70);
  return `${base || 'post'}-${Math.random().toString(36).slice(2, 8)}`;
}

const SPAM_PHRASES = [/earn\s*\$?\d+\s*(daily|per day)/i, /telegram\.me\//i, /wa\.me\//i, /whatsapp\s*[:+]?\s*\d/i];

export function spamSignals(title: string, content: string): string[] {
  const text = `${title} ${content}`;
  const signals: string[] = [];
  const links = (text.match(/https?:\/\//gi) || []).length;
  if (links > 2) signals.push('too-many-links');
  for (const re of SPAM_PHRASES) if (re.test(text)) signals.push('spam-phrase');
  return signals;
}

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']; // SVG band

export function validateImage(file: File): string | null {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) return 'Only JPG, PNG, or WebP images are allowed.';
  if (file.size > MAX_IMAGE_BYTES) return 'The image must be 5MB or smaller.';
  return null;
}

// Purane posts HTML mein save thay (<p>, <strong>, &nbsp; waghera).
// Render se pehle tags/entities saaf karke plain text paragraphs banao.
// dangerouslySetInnerHTML kabhi nahi — XSS se bachao.
export function stripHtmlToText(input: string | null | undefined): string {
  if (!input) return '';
  return input
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .replace(/<\/\s*(p|div|li|h[1-6]|blockquote|tr)\s*>/gi, '\n\n')
    .replace(/<\s*li[^>]*>/gi, '• ')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;|&apos;/gi, "'")
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export type BadgeStats = { posts: number; comments: number; upvotesReceived: number; scamPosts: number; founding: boolean };
export function computeBadges(s: BadgeStats): string[] {
  const b: string[] = [];
  if (s.founding) b.push('Founding Member');
  if (s.scamPosts >= 1) b.push('Scam Spotter');
  if (s.posts >= 5) b.push('5 Posts');
  else if (s.posts >= 1) b.push('First Post');
  if (s.comments >= 10) b.push('10 Comments');
  if (s.upvotesReceived >= 50) b.push('50 Upvotes Received');
  return b;
}

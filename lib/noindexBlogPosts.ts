// Promo / expired posts jo index se bahar rehte hain (AdSense low-value
// safai, Batch 2). URL aur content waisa hi rehta hai, sirf robots
// noindex lagta hai aur sitemap/listing se nikal jate hain.
// List: expired weekly roundups (May/June/July 2026), sister-site launch
// announcements, "zero Ghost Jobs" wala post jo board se contradict
// karta hai, aur Hyrizon AI + Telegram alerts product promo posts
// (user faisla 28 Dec 2026). Kul 8.
export const NOINDEX_BLOG_SLUGS = new Set([
  'top-premium-global-remote-jobs-weekly-roundup',
  'top-6-true-borderless-remote-jobs-june-2026',
  'verified-safe-borderless-remote-jobs-july-2026',
  'introducing-visatalentusa-h1b-sponsor-database',
  'introducing-fedtalentusa-federal-contractor-database',
  'why-remote-job-boards-are-broken',
  'introducing-hyrizon-ai',
  'telegram-whatsapp-remote-job-alerts',
]);

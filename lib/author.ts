// lib/author.ts
// Single source for the blog author identity (Batch 6, 28 Dec 2026).
// Bio text is the same wording the About page already publishes — no new
// claims. Photo is the existing /founder.png already used on /about and in
// lib/blogData.ts authorImage fields.
export const AUTHOR = {
  name: 'Muhammad Talha',
  role: 'Founder, HireSkys',
  image: '/founder.png',
  url: 'https://www.hireskys.com/author/muhammad-talha',
  path: '/author/muhammad-talha',
  bio: 'The architect behind HireSkys. With a background in Shopify & Full Stack Development, he built the initial radar algorithm to solve his own frustration with finding quality remote work. Now, he leads the vision to make freelancing accessible to the elite.',
  location: 'Gojra, Punjab, Pakistan',
  sameAs: [
    'https://www.linkedin.com/in/mtalha1025031',
    'https://x.com/mtalhaexe',
    'https://www.instagram.com/mtalha.exe',
  ],
} as const;

export function authorPersonSchema() {
  return {
    '@type': 'Person',
    name: AUTHOR.name,
    jobTitle: AUTHOR.role,
    url: AUTHOR.url,
    image: `https://www.hireskys.com${AUTHOR.image}`,
    description: AUTHOR.bio,
    sameAs: [...AUTHOR.sameAs],
  };
}

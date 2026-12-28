import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import Navbar from '@/components/Navbar';
import { BLOG_POSTS } from '@/lib/blogData';
import { NOINDEX_BLOG_SLUGS } from '@/lib/noindexBlogPosts';
import { AUTHOR, authorPersonSchema } from '@/lib/author';

// Author archive (Batch 6, 28 Dec 2026): every indexable guide by the author,
// newest first. Promo/noindex posts are excluded, same rule as /blog.
export const metadata: Metadata = {
  title: `${AUTHOR.name}, ${AUTHOR.role} | HireSkys`,
  description: `Remote-work research and guides by ${AUTHOR.name}, ${AUTHOR.role}. ${AUTHOR.bio}`,
  alternates: { canonical: AUTHOR.url },
  openGraph: {
    title: `${AUTHOR.name}, ${AUTHOR.role} | HireSkys`,
    description: AUTHOR.bio,
    url: AUTHOR.url,
    type: 'profile',
    images: [{ url: `https://www.hireskys.com${AUTHOR.image}`, width: 630, height: 630 }],
  },
};

export default function AuthorPage() {
  const posts = BLOG_POSTS.filter((p) => !NOINDEX_BLOG_SLUGS.has(p.slug)).sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  );
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    mainEntity: authorPersonSchema(),
  };
  return (
    <div className="min-h-screen bg-white">
      <Navbar />
      <main className="hs-wrap py-6">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
        />
        <div className="flex gap-5 items-start flex-wrap">
          <Image
            src={AUTHOR.image}
            alt={AUTHOR.name}
            width={120}
            height={120}
            className="rounded-full object-cover shrink-0"
            style={{ width: 120, height: 120 }}
          />
          <div style={{ maxWidth: 640 }}>
            <h1 className="hs-h1 mb-2">{AUTHOR.name}</h1>
            <p className="hs-meta text-sm mb-3">
              {AUTHOR.role} · {AUTHOR.location}
            </p>
            <p style={{ color: '#555555' }}>{AUTHOR.bio}</p>
            <p className="text-sm mt-3 flex flex-wrap gap-x-4 gap-y-1">
              <a href={AUTHOR.sameAs[0]} target="_blank" rel="noopener noreferrer" className="hs-link">
                LinkedIn
              </a>
              <a href={AUTHOR.sameAs[1]} target="_blank" rel="noopener noreferrer" className="hs-link">
                X
              </a>
              <Link href="/about" className="hs-link">
                About HireSkys
              </Link>
              <Link href="/methodology" className="hs-link">
                Data methodology
              </Link>
            </p>
          </div>
        </div>

        <hr className="hs-rule my-8" />
        <h2 className="font-bold mb-4">Guides by {AUTHOR.name}</h2>
        <ul className="space-y-5">
          {posts.map((post) => (
            <li key={post.slug}>
              <p className="hs-meta text-sm">
                {post.category} · {post.date}
              </p>
              <Link href={`/blog/${post.slug}`} className="hs-job-title">
                {post.title}
              </Link>
              <p className="hs-meta text-sm mt-1">{post.excerpt}</p>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}

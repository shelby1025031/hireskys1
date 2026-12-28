import type { Metadata } from 'next';
import Link from 'next/link';
import { supabase } from '@/lib/supabaseClient';
import { TOPICS, type CommunityPost } from '@/lib/community';
import PostCard from '@/components/community/PostCard';
import Navbar from '@/components/Navbar';

// Batch 3: saaf /community listing index rehti hai (community abhi launch
// hui hai, use dabana growth rokega — plan ki tajweez). Topic/search
// filtered views thin faceted pages hain, wo noindex,follow hain.
// Thin posts (<50 words) pehle se post page par noindex hain.
export async function generateMetadata({ searchParams }: { searchParams: Promise<{ topic?: string; q?: string }> }): Promise<Metadata> {
  const { topic, q } = await searchParams;
  return {
    title: 'Remote Workers Community',
    description: 'A community for remote workers: scam alerts, interview experiences, salary discussion, and real experiences with remote tools.',
    alternates: { canonical: 'https://www.hireskys.com/community' },
    robots: { index: !topic && !q, follow: true },
  };
}
export const revalidate = 300;

export default async function CommunityPage({ searchParams }: { searchParams: Promise<{ topic?: string; q?: string }> }) {
  const { topic, q } = await searchParams;
  let query = supabase.from('community_posts').select('id,user_id,author_name,title,content,space_tag,is_anonymous,upvotes,views,slug,status,image_url,company_slug,created_at')
    .eq('status', 'approved').order('created_at', { ascending: false }).limit(50);
  if (topic) query = query.eq('space_tag', topic);
  if (q) query = query.ilike('title', `%${q}%`);
  const { data } = await query;
  const posts = ((data as CommunityPost[]) || []).map(p => p.is_anonymous ? { ...p, user_id: '', author_name: null, author_avatar: null } : p);

  return (
    <>
    <Navbar />
    <main className="hs-wrap py-6">
      <h1 className="font-bold" style={{ fontSize: 26 }}>Remote Workers Community</h1>
      <p className="hs-meta">Scam alerts, interview experiences, and salary discussion — real experiences from remote workers.</p>
      <div className="flex flex-wrap gap-3 my-4" style={{ fontSize: 15 }}>
        <Link href="/community" className="hs-link">All</Link>
        {TOPICS.map(t => (
          <Link key={t.tag} href={`/community?topic=${t.tag}`} className="hs-link">{t.label}</Link>
        ))}
        <Link href="/community/new" className="hs-btn-orange" style={{ padding: '3px 12px' }}>New Post</Link>
      </div>
      <form method="get" className="my-3">
        <input name="q" defaultValue={q || ''} placeholder="Search the community…" className="hs-input" />
      </form>
      {posts.length === 0
        ? <p className="hs-meta">No posts in this topic yet. Be the first to post.</p>
        : posts.map(p => <PostCard key={p.id} post={p} />)}
    </main>
    </>
  );
}

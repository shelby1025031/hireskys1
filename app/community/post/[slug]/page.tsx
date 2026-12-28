import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { supabase } from '@/lib/supabaseClient';
import { stripHtmlToText, type CommunityPost } from '@/lib/community';
import Navbar from '@/components/Navbar';
import VoteButton from '@/components/community/VoteButton';
import ReportButton from '@/components/community/ReportButton';
import CommentSection from './CommentSection';
import FollowButton from '@/components/community/FollowButton';
import BadgeChips from '@/components/community/BadgeChips';
import ViewCounter from '@/components/community/ViewCounter';

async function getPost(slug: string): Promise<CommunityPost | null> {
  const { data } = await supabase.from('community_posts').select('id,user_id,author_name,title,content,space_tag,is_anonymous,upvotes,views,slug,status,image_url,company_slug,created_at')
    .eq('slug', slug).eq('status', 'approved').single();
  const post = (data as CommunityPost) || null;
  if (post?.is_anonymous) { post.user_id = ''; post.author_name = null; post.author_avatar = null; }
  return post;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const post = await getPost((await params).slug);
  if (!post) return { title: 'Post not found | HireSkys Community' };
  const words = stripHtmlToText(post.content).split(/\s+/).filter(Boolean).length;
  return {
    title: `${post.title} | HireSkys Community`,
    description: stripHtmlToText(post.content).slice(0, 155),
    alternates: { canonical: `https://www.hireskys.com/community/post/${post.slug}` },
    ...(words < 50 ? { robots: { index: false, follow: true } } : {}),
  };
}
export const revalidate = 300;

export default async function PostPage({ params }: { params: Promise<{ slug: string }> }) {
  const post = await getPost((await params).slug);
  if (!post) return notFound();
  const schema = {
    '@context': 'https://schema.org', '@type': 'DiscussionForumPosting',
    headline: post.title, text: stripHtmlToText(post.content), datePublished: post.created_at,
    author: { '@type': 'Person', name: post.is_anonymous ? 'Anonymous' : post.author_name || 'Remote worker' },
    url: `https://www.hireskys.com/community/post/${post.slug}`,
    ...(post.image_url ? { image: post.image_url } : {}),
  };
  return (
    <>
    <Navbar />
    <main className="hs-wrap py-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      <div className="hs-meta flex items-center flex-wrap gap-2" style={{ fontSize: 13 }}>
        <span>{post.space_tag} ·{' '}
        {post.is_anonymous || !post.user_id ? (post.is_anonymous ? 'Anonymous' : post.author_name) : (
          <a href={`/profile/${post.user_id}`} className="hs-link">{post.author_name || 'Remote worker'}</a>
        )}
        {!post.is_anonymous && <BadgeChips userId={post.user_id} />}
        {' '}· {new Date(post.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
        {!post.is_anonymous && <FollowButton targetId={post.user_id} />}
      </div>
      <h1 className="font-bold" style={{ fontSize: 26 }}>{post.title}</h1>
      {post.image_url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={post.image_url} alt={post.title} style={{ maxWidth: '100%', margin: '12px 0' }} />
      )}
      <div style={{ whiteSpace: 'pre-wrap', marginTop: 12 }}>{stripHtmlToText(post.content)}</div>
      <div className="flex gap-4 mt-4 items-center">
        <VoteButton postId={post.id} initial={post.upvotes} />
        <ViewCounter postId={post.id} initialViews={post.views} />
        <ReportButton postId={post.id} />
      </div>
      <CommentSection postId={post.id} postAuthorId={post.is_anonymous ? null : post.user_id} />
    </main>
    </>
  );
}

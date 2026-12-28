import Link from 'next/link';
import type { CommunityPost } from '@/lib/community';
import { TOPICS, stripHtmlToText } from '@/lib/community';
import BadgeChips from './BadgeChips';

export default function PostCard({ post }: { post: CommunityPost }) {
  const topic = TOPICS.find(t => t.tag === post.space_tag)?.label || post.space_tag || 'General';
  return (
    <article className="border-b border-[#dddddd] py-4">
      <div className="hs-meta" style={{ fontSize: '13px' }}>
        {topic} · {post.is_anonymous || !post.user_id ? (post.is_anonymous ? 'Anonymous' : post.author_name || 'Remote worker') : (
          <Link href={`/profile/${post.user_id}`} className="hs-link">{post.author_name || 'Remote worker'}</Link>
        )}
        {!post.is_anonymous && <BadgeChips userId={post.user_id} max={1} />} ·{' '}
        {new Date(post.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
      </div>
      <Link href={`/community/post/${post.slug}`} className="hs-job-title" style={{ textDecoration: 'none' }}>
        {post.title}
      </Link>
      <p className="hs-meta" style={{ marginTop: 4 }}>
        {stripHtmlToText(post.content).slice(0, 180)}{stripHtmlToText(post.content).length > 180 ? '…' : ''}
      </p>
      <div className="hs-meta" style={{ fontSize: '13px' }}>
        ▲ {post.upvotes}
        {post.views > 0 && <> · {post.views.toLocaleString('en-US')} views</>}
      </div>
    </article>
  );
}

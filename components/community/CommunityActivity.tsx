'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabaseClient';
import { stripHtmlToText } from '@/lib/community';
import BadgeChips from './BadgeChips';
import FollowButton from './FollowButton';

export default function CommunityActivity({ userId }: { userId: string }) {
  const [posts, setPosts] = useState<any[]>([]);
  const [comments, setComments] = useState<any[]>([]);
  const [followers, setFollowers] = useState(0);
  const [following, setFollowing] = useState(0);
  useEffect(() => {
    (async () => {
      const [p, c, fr, fg] = await Promise.all([
        supabase.from('community_posts').select('id,title,slug,upvotes,created_at,space_tag').eq('user_id', userId).eq('status', 'approved').eq('is_anonymous', false).order('created_at', { ascending: false }).limit(10),
        supabase.from('community_comments').select('id,content,created_at,post_id').eq('user_id', userId).order('created_at', { ascending: false }).limit(10),
        supabase.from('community_follows').select('id', { count: 'exact', head: true }).eq('following_id', userId),
        supabase.from('community_follows').select('id', { count: 'exact', head: true }).eq('follower_id', userId),
      ]);
      setPosts(p.data || []); setComments(c.data || []);
      setFollowers(fr.count || 0); setFollowing(fg.count || 0);
    })();
  }, [userId]);
  return (
    <section className="bg-white p-8 rounded border border-[#dddddd]" style={{ marginTop: 24 }}>
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="font-bold text-lg">Community Activity<BadgeChips userId={userId} max={6} /></h2>
        <FollowButton targetId={userId} />
      </div>
      <p className="hs-meta" style={{ marginTop: 6 }}>{followers} followers · {following} following</p>
      <h3 className="font-bold" style={{ marginTop: 18 }}>Posts ({posts.length})</h3>
      {posts.length === 0 ? <p className="hs-meta">No community posts yet.</p> : posts.map(p => (
        <div key={p.id} className="border-b border-[#eeeeee] py-2">
          <Link href={`/community/post/${p.slug}`} className="hs-link">{p.title}</Link>
          <span className="hs-meta" style={{ fontSize: 13 }}> · ▲ {p.upvotes} · {new Date(p.created_at).toLocaleDateString('en-US')}</span>
        </div>
      ))}
      <h3 className="font-bold" style={{ marginTop: 18 }}>Recent comments ({comments.length})</h3>
      {comments.length === 0 ? <p className="hs-meta">No comments yet.</p> : comments.map(c => (
        <div key={c.id} className="border-b border-[#eeeeee] py-2">
          <span>{stripHtmlToText(c.content).slice(0, 160)}</span>
          <span className="hs-meta" style={{ fontSize: 13 }}> · {new Date(c.created_at).toLocaleDateString('en-US')}</span>
        </div>
      ))}
    </section>
  );
}

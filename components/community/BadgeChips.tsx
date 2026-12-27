'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabaseClient';
import { computeBadges } from '@/lib/community';

export default function BadgeChips({ userId, max = 2 }: { userId: string | null; max?: number }) {
  const [badges, setBadges] = useState<string[]>([]);
  useEffect(() => {
    if (!userId) return;
    (async () => {
      const [{ data: posts }, { count: comments }, { data: profile }] = await Promise.all([
        supabase.from('community_posts').select('upvotes, space_tag').eq('user_id', userId).eq('status', 'approved'),
        supabase.from('community_comments').select('id', { count: 'exact', head: true }).eq('user_id', userId),
        supabase.from('profiles').select('updated_at').eq('id', userId).single(),
      ]);
      const list = posts || [];
      setBadges(computeBadges({
        posts: list.length,
        comments: comments || 0,
        upvotesReceived: list.reduce((a: number, p: any) => a + (p.upvotes || 0), 0),
        scamPosts: list.filter((p: any) => p.space_tag === 'ScamAlerts' || p.space_tag === 'Scam Alerts').length,
        founding: !!profile?.updated_at && new Date(profile.updated_at) < new Date('2026-07-01'),
      }));
    })();
  }, [userId]);
  if (!badges.length) return null;
  return (
    <span className="inline-flex flex-wrap gap-1" style={{ marginLeft: 6, verticalAlign: 'middle' }}>
      {badges.slice(0, max).map(b => (
        <span key={b} style={{ fontSize: 11, background: '#eef4fb', color: '#0000cc', border: '1px solid #c9d9ee', borderRadius: 999, padding: '1px 7px' }}>{b}</span>
      ))}
    </span>
  );
}

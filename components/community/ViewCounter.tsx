'use client';
import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabaseClient';

// Community view counter (Batch 6, 28 Dec 2026).
// Bug being fixed: nothing ever incremented community_posts.views, so every
// post showed "0 views" forever, including upvoted ones. This component
// counts one view per browser session per post through a narrow RPC
// (see batch6/community-views.sql — must be run in Supabase before/with the
// final push). Fail-soft: if the RPC is not installed yet, nothing breaks
// and no fake number is shown; the count renders only when it is above 0.
export default function ViewCounter({
  postId,
  initialViews,
}: {
  postId: string;
  initialViews: number;
}) {
  const [views, setViews] = useState(initialViews);
  const counted = useRef(false);

  useEffect(() => {
    if (counted.current) return;
    counted.current = true;
    const key = `hs-community-viewed-${postId}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, '1');
    } catch {
      // Storage unavailable: still count once for this mount.
    }
    (async () => {
      const { data, error } = await supabase.rpc('increment_community_post_views', {
        p_post_id: postId,
      });
      if (!error && typeof data === 'number') setViews(data);
    })();
  }, [postId]);

  if (views <= 0) return null;
  return <span className="hs-meta">{views.toLocaleString('en-US')} views</span>;
}

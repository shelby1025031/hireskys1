'use client';
import { useState } from 'react';
import { supabase } from '@/lib/supabaseClient';

export default function VoteButton({ postId, initial }: { postId: string; initial: number }) {
  const [count, setCount] = useState(initial);
  const [voted, setVoted] = useState(false);
  async function vote() {
    if (voted) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { window.location.href = '/login'; return; }
    const { error } = await supabase.from('community_votes')
      .insert({ post_id: postId, user_identifier: user.id, vote_type: 'up' });
    if (!error) { setCount(c => c + 1); setVoted(true); }
  }
  return (
    <button onClick={vote} disabled={voted} className="hs-link" aria-label="Upvote">
      ▲ {count}
    </button>
  );
}

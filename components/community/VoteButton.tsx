'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabaseClient';

export default function VoteButton({ postId, initial }: { postId: string; initial: number }) {
  const [count, setCount] = useState(initial);
  const [voted, setVoted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase.from('community_votes')
        .select('id').eq('post_id', postId).eq('user_identifier', user.id).maybeSingle();
      if (data) setVoted(true);
    })();
  }, [postId]);

  async function refreshCount() {
    const { data } = await supabase.from('community_posts')
      .select('upvotes').eq('id', postId).single();
    if (data && typeof data.upvotes === 'number') setCount(data.upvotes);
  }

  async function vote() {
    if (busy) return;
    setMessage('');
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { window.location.href = '/login'; return; }
    setBusy(true);
    if (voted) {
      const { error } = await supabase.from('community_votes')
        .delete().eq('post_id', postId).eq('user_identifier', user.id);
      if (error) setMessage('Your vote could not be removed. Please try again.');
      else { setVoted(false); await refreshCount(); }
    } else {
      const { error } = await supabase.from('community_votes')
        .insert({ post_id: postId, user_identifier: user.id, vote_type: 1 });
      if (error) {
        if (error.code === '23505') { setVoted(true); await refreshCount(); }
        else setMessage('Your vote could not be saved. Please try again.');
      } else { setVoted(true); await refreshCount(); }
    }
    setBusy(false);
  }

  return (
    <span className="inline-flex items-center gap-2">
      <button onClick={vote} disabled={busy} className="hs-link" aria-label={voted ? 'Remove upvote' : 'Upvote'} aria-pressed={voted}>
        ▲ {count}{voted ? ' ✓' : ''}
      </button>
      {message && <span className="hs-meta" role="alert">{message}</span>}
    </span>
  );
}

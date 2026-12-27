'use client';
import { useState } from 'react';
import { supabase } from '@/lib/supabaseClient';

export default function ReportButton({ postId, commentId }: { postId?: string; commentId?: string }) {
  const [done, setDone] = useState(false);
  async function report() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { window.location.href = '/login'; return; }
    const reason = window.prompt('Why are you reporting this? (spam, scam, misleading information):');
    if (!reason) return;
    const { error } = await supabase.from('community_reports')
      .insert({ reporter_id: user.id, post_id: postId || null, comment_id: commentId || null, reason });
    if (!error) setDone(true);
  }
  if (done) return <span className="hs-meta">Reported ✓</span>;
  return <button onClick={report} className="hs-link">Report</button>;
}

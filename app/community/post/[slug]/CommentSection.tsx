'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabaseClient';
import ReportButton from '@/components/community/ReportButton';
import { stripHtmlToText } from '@/lib/community';

type Comment = { id: string; author_name: string | null; content: string; created_at: string; parent_id: string | null };

export default function CommentSection({ postId }: { postId: string }) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [text, setText] = useState('');
  const [msg, setMsg] = useState('');
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null);

  async function load() {
    const { data } = await supabase.from('community_comments').select('*')
      .eq('post_id', postId).order('created_at', { ascending: true });
    setComments((data as Comment[]) || []);
  }
  useEffect(() => { load(); supabase.auth.getUser().then(({ data }) => setLoggedIn(!!data.user)); }, [postId]);

  async function submit() {
    if (text.trim().length < 2) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { window.location.href = '/login'; return; }
    const { data: profile } = await supabase.from('profiles')
      .select('full_name, username, avatar_url').eq('id', user.id).single();
    const { error } = await supabase.from('community_comments').insert({
      post_id: postId, user_id: user.id, content: text.trim(),
      author_name: profile?.full_name || profile?.username || 'Remote worker',
      author_avatar: profile?.avatar_url || null,
    });
    if (error) { setMsg('Comment save nahi hua.'); return; }
    setText(''); load();
  }

  return (
    <section className="mt-8">
      <h2 className="font-bold text-lg">Comments ({comments.length})</h2>
      {comments.map(c => (
        <article key={c.id} className="border-b border-[#dddddd] py-3">
          <div className="hs-meta" style={{ fontSize: 13 }}>
            {c.author_name || 'Remote worker'} · {new Date(c.created_at).toLocaleDateString('en-US')}
          </div>
          <div style={{ whiteSpace: 'pre-wrap' }}>{stripHtmlToText(c.content)}</div>
          <ReportButton commentId={c.id} />
        </article>
      ))}
      {loggedIn === false ? (
        <p className="hs-meta mt-4">Comment karne ke liye <a href="/login" className="hs-link">login karein</a>.</p>
      ) : (
        <>
          <textarea value={text} onChange={e => setText(e.target.value)} rows={3}
            placeholder="Comment likhein…" className="hs-input w-full mt-4" />
          <button onClick={submit} className="hs-btn-green mt-2">Comment karein</button>
        </>
      )}
      {msg && <p className="hs-meta mt-2">{msg}</p>}
    </section>
  );
}

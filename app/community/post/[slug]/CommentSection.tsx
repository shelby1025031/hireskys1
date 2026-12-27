'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabaseClient';
import ReportButton from '@/components/community/ReportButton';
import { stripHtmlToText } from '@/lib/community';

type Comment = { id: string; user_id: string | null; author_name: string | null; content: string; created_at: string; parent_id: string | null };

export default function CommentSection({ postId, postAuthorId }: { postId: string; postAuthorId?: string | null }) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [text, setText] = useState('');
  const [msg, setMsg] = useState('');
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null);
  const [replyTo, setReplyTo] = useState<Comment | null>(null);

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
    const senderName = profile?.full_name || profile?.username || 'Remote worker';
    const { error } = await supabase.from('community_comments').insert({
      post_id: postId, user_id: user.id, content: text.trim(),
      author_name: senderName,
      author_avatar: profile?.avatar_url || null,
      parent_id: replyTo?.id || null,
    });
    if (error) { setMsg('Your comment could not be saved.'); return; }
    const notify = async (target: string | null | undefined, type: string) => {
      if (!target || target === user.id) return;
      await supabase.from('community_notifications').insert({
        user_id: target, sender_id: user.id, sender_name: senderName,
        sender_avatar: profile?.avatar_url || null, post_id: postId, type,
      });
    };
    await notify(postAuthorId, 'comment');
    if (replyTo?.user_id && replyTo.user_id !== postAuthorId) await notify(replyTo.user_id, 'reply');
    setText(''); setReplyTo(null); load();
  }

  return (
    <section className="mt-8">
      <h2 className="font-bold text-lg">Comments ({comments.length})</h2>
      {comments.map(c => (
        <article key={c.id} className="border-b border-[#dddddd] py-3">
          <div className="hs-meta" style={{ fontSize: 13 }}>
            {c.user_id ? <a href={`/profile/${c.user_id}`} className="hs-link">{c.author_name || 'Remote worker'}</a> : (c.author_name || 'Remote worker')}
            {' '}· {new Date(c.created_at).toLocaleDateString('en-US')}
          </div>
          <div style={{ whiteSpace: 'pre-wrap' }}>{stripHtmlToText(c.content)}</div>
          <span className="flex gap-3">
            {loggedIn && <button onClick={() => setReplyTo(c)} className="hs-link" style={{ background: 'none', border: 0, padding: 0, fontSize: 13, fontFamily: 'inherit', cursor: 'pointer' }}>Reply</button>}
            <ReportButton commentId={c.id} />
          </span>
        </article>
      ))}
      {loggedIn === false ? (
        <p className="hs-meta mt-4">Please <a href="/login" className="hs-link">log in</a> to comment.</p>
      ) : (
        <>
          {replyTo && (
            <p className="hs-meta mt-4">Replying to {replyTo.author_name || 'Remote worker'}{' '}
              <button onClick={() => setReplyTo(null)} className="hs-link" style={{ background: 'none', border: 0, padding: 0, fontFamily: 'inherit', cursor: 'pointer' }}>Cancel</button>
            </p>
          )}
          <textarea value={text} onChange={e => setText(e.target.value)} rows={3}
            placeholder={replyTo ? 'Write a reply…' : 'Write a comment…'} className="hs-input w-full mt-4" />
          <button onClick={submit} className="hs-btn-green mt-2">Post Comment</button>
        </>
      )}
      {msg && <p className="hs-meta mt-2">{msg}</p>}
    </section>
  );
}

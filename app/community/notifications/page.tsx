'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabaseClient';
import Navbar from '@/components/Navbar';

export default function NotificationsPage() {
  const [items, setItems] = useState<any[]>([]);
  const [state, setState] = useState<'loading' | 'out' | 'in'>('loading');
  async function load() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setState('out'); return; }
    setState('in');
    const { data } = await supabase.from('community_notifications').select('*')
      .eq('user_id', user.id).order('created_at', { ascending: false }).limit(50);
    setItems(data || []);
  }
  useEffect(() => { load(); }, []);
  async function markAll() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    await supabase.from('community_notifications').update({ is_read: true }).eq('user_id', user.id).eq('is_read', false);
    load();
  }
  async function open(n: any) {
    await supabase.from('community_notifications').update({ is_read: true }).eq('id', n.id);
    if (n.type === 'follow' && n.sender_id) { window.location.href = `/profile/${n.sender_id}`; return; }
    if (n.post_id) {
      const { data } = await supabase.from('community_posts').select('slug').eq('id', n.post_id).single();
      if (data?.slug) window.location.href = `/community/post/${data.slug}`;
    }
  }
  const label = (n: any) => n.type === 'follow' ? 'started following you.' : n.type === 'reply' ? 'replied to your comment.' : 'commented on your post.';
  return (
    <>
      <Navbar />
      <main className="hs-wrap py-6">
        <div className="flex items-center justify-between">
          <h1 className="font-bold" style={{ fontSize: 24 }}>Notifications</h1>
          {state === 'in' && items.some(i => !i.is_read) && <button onClick={markAll} className="hs-link" style={{ background: 'none', border: 0, fontFamily: 'inherit', cursor: 'pointer' }}>Mark all read</button>}
        </div>
        {state === 'out' && <p className="hs-meta mt-4">Please <Link href="/login" className="hs-link">log in</Link> to see notifications.</p>}
        {state === 'in' && items.length === 0 && <p className="hs-meta mt-4">You&apos;re all caught up!</p>}
        {items.map(n => (
          <div key={n.id} onClick={() => open(n)} className="border-b border-[#dddddd] py-3 cursor-pointer" style={{ background: !n.is_read ? '#eef4fb' : 'transparent', paddingLeft: 8 }}>
            <b>{n.sender_name || 'Remote worker'}</b> {label(n)}
            <span className="hs-meta" style={{ fontSize: 13 }}> · {new Date(n.created_at).toLocaleDateString('en-US')}</span>
            {!n.is_read && <span style={{ color: '#0000cc' }}> •</span>}
          </div>
        ))}
      </main>
    </>
  );
}

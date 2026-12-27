'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabaseClient';

// Existing admin pattern (app/admin/page.tsx) jaisa hi check
const ADMIN_EMAIL = 'mtalha1025031@gmail.com';

type PendingPost = { id: string; title: string; content: string; space_tag: string; author_name: string | null; created_at: string };
type Report = { id: string; reason: string; post_id: string | null; comment_id: string | null; status: string; created_at: string };
type PendingReview = { id: string; company_slug: string; rating: number; body: string | null; created_at: string };

export default function AdminCommunityPage() {
  const router = useRouter();
  const [posts, setPosts] = useState<PendingPost[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [reviews, setReviews] = useState<PendingReview[]>([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user || user.email !== ADMIN_EMAIL) { router.push('/'); return; }
    const [p, r, v] = await Promise.all([
      supabase.from('community_posts').select('*').eq('status', 'pending').order('created_at'),
      supabase.from('community_reports').select('*').eq('status', 'open').order('created_at'),
      supabase.from('company_reviews').select('*').eq('status', 'pending').order('created_at'),
    ]);
    setPosts((p.data as PendingPost[]) || []);
    setReports((r.data as Report[]) || []);
    setReviews((v.data as PendingReview[]) || []);
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  async function setPostStatus(id: string, status: string) {
    await supabase.from('community_posts').update({ status }).eq('id', id); load();
  }
  async function setReviewStatus(id: string, status: string) {
    await supabase.from('company_reviews').update({ status }).eq('id', id); load();
  }
  async function closeReport(id: string) {
    await supabase.from('community_reports').update({ status: 'closed' }).eq('id', id); load();
  }

  if (loading) return <main className="hs-wrap py-6">Loading…</main>;
  return (
    <main className="hs-wrap py-6">
      <h1 className="font-bold" style={{ fontSize: 24 }}>Community Moderation</h1>

      <h2 className="font-bold text-lg mt-6">Pending posts ({posts.length})</h2>
      {posts.map(p => (
        <article key={p.id} className="border-b border-[#dddddd] py-3">
          <div className="hs-meta">{p.space_tag} · {p.author_name} · {new Date(p.created_at).toLocaleString()}</div>
          <div className="font-bold">{p.title}</div>
          <p style={{ whiteSpace: 'pre-wrap' }}>{p.content}</p>
          <div className="flex gap-3 mt-2">
            <button className="hs-btn-green" onClick={() => setPostStatus(p.id, 'approved')}>Approve</button>
            <button className="hs-link" onClick={() => setPostStatus(p.id, 'rejected')}>Reject</button>
          </div>
        </article>
      ))}

      <h2 className="font-bold text-lg mt-6">Pending company reviews ({reviews.length})</h2>
      {reviews.map(r => (
        <article key={r.id} className="border-b border-[#dddddd] py-3">
          <div className="hs-meta">{r.company_slug} · {'★'.repeat(r.rating)}</div>
          <p>{r.body}</p>
          <div className="flex gap-3 mt-2">
            <button className="hs-btn-green" onClick={() => setReviewStatus(r.id, 'approved')}>Approve</button>
            <button className="hs-link" onClick={() => setReviewStatus(r.id, 'rejected')}>Reject</button>
          </div>
        </article>
      ))}

      <h2 className="font-bold text-lg mt-6">Open reports ({reports.length})</h2>
      {reports.map(r => (
        <article key={r.id} className="border-b border-[#dddddd] py-3">
          <div className="hs-meta">{r.post_id ? `Post ${r.post_id}` : `Comment ${r.comment_id}`} · {new Date(r.created_at).toLocaleString()}</div>
          <p>{r.reason}</p>
          <button className="hs-link" onClick={() => closeReport(r.id)}>Close report</button>
        </article>
      ))}
    </main>
  );
}

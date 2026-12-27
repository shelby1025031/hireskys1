'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabaseClient';

type Review = { id: string; rating: number; title: string | null; body: string | null; role_title: string | null; is_anonymous: boolean; created_at: string };

export default function CompanyReviews({ companySlug, companyName }: { companySlug: string; companyName: string }) {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [rating, setRating] = useState(5);
  const [body, setBody] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    supabase.from('company_reviews').select('*')
      .eq('company_slug', companySlug).eq('status', 'approved')
      .order('created_at', { ascending: false })
      .then(({ data }) => setReviews((data as Review[]) || []));
  }, [companySlug]);

  async function submit() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { window.location.href = '/login'; return; }
    const { error } = await supabase.from('company_reviews')
      .insert({ company_slug: companySlug, user_id: user.id, rating, body, status: 'pending' });
    setMsg(error ? 'Your review could not be saved. You may have already reviewed this company.' : 'Thank you! Your review will appear after approval.');
  }

  const avg = reviews.length ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1) : null;
  return (
    <section className="mt-8">
      <h2 className="font-bold text-lg">Remote worker reviews — {companyName}</h2>
      {avg && <p className="hs-meta">Average {avg}/5 · {reviews.length} reviews</p>}
      {reviews.length === 0 && <p className="hs-meta">No approved reviews yet. Be the first to write one — it will publish after approval.</p>}
      {reviews.map(r => (
        <article key={r.id} className="border-b border-[#dddddd] py-3">
          <div>{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)} <span className="hs-meta">{r.role_title || ''}</span></div>
          <p>{r.body}</p>
        </article>
      ))}
      <div className="mt-4">
        <label className="hs-meta">Your rating{' '}
          <select value={rating} onChange={e => setRating(Number(e.target.value))} className="hs-input">
            {[5, 4, 3, 2, 1].map(n => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        <textarea value={body} onChange={e => setBody(e.target.value)} rows={3}
          placeholder="Share your remote work experience…" className="hs-input w-full mt-2" />
        <button onClick={submit} className="hs-btn-green mt-2">Submit review</button>
        {msg && <p className="hs-meta mt-2">{msg}</p>}
      </div>
    </section>
  );
}

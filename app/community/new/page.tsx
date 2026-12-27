'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabaseClient';
import { TOPICS, slugify, spamSignals, validateImage } from '@/lib/community';
import Navbar from '@/components/Navbar';

export default function NewPostPage() {
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [topic, setTopic] = useState<string>('General');
  const [companySlug, setCompanySlug] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null);
  useEffect(() => { supabase.auth.getUser().then(({ data }) => setLoggedIn(!!data.user)); }, []);

  async function submit() {
    setBusy(true); setMsg('');
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { router.push('/login'); return; }
    if (title.trim().length < 10 || content.trim().length < 30) {
      setMsg('Your title must be at least 10 characters and your post at least 30 characters.'); setBusy(false); return;
    }
    // Rate limit: ek ghante mein 3 se zyada posts nahi
    const hourAgo = new Date(Date.now() - 3600_000).toISOString();
    const { count } = await supabase.from('community_posts')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id).gte('created_at', hourAgo);
    if ((count || 0) >= 3) { setMsg('You can post up to 3 times per hour. Please try again later.'); setBusy(false); return; }

    let imageUrl: string | null = null;
    if (file) {
      const err = validateImage(file);
      if (err) { setMsg(err); setBusy(false); return; }
      const path = `${user.id}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.]/g, '-')}`;
      const { error: upErr } = await supabase.storage.from('community-images').upload(path, file);
      if (upErr) { setMsg('The image could not be uploaded.'); setBusy(false); return; }
      imageUrl = supabase.storage.from('community-images').getPublicUrl(path).data.publicUrl;
    }

    // Naye user ke pehle 3 approved posts tak pending; spam signals bhi pending
    const { count: approvedCount } = await supabase.from('community_posts')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id).eq('status', 'approved');
    const status = (approvedCount || 0) < 3 || spamSignals(title, content).length > 0 ? 'pending' : 'approved';

    const { data: profile } = await supabase.from('profiles')
      .select('full_name, username, avatar_url').eq('id', user.id).single();
    const slug = slugify(title);
    const { error } = await supabase.from('community_posts').insert({
      user_id: user.id, title: title.trim(), content: content.trim(),
      space_tag: topic, slug, status, image_url: imageUrl,
      company_slug: companySlug.trim() || null,
      author_name: profile?.full_name || profile?.username || 'Remote worker',
      author_avatar: profile?.avatar_url || null,
    });
    if (error) { setMsg('Your post could not be saved. Please try again.'); setBusy(false); return; }
    if (status === 'pending') setMsg('Thanks — your post has been submitted and will appear in the community after approval.');
    else router.push(`/community/post/${slug}`);
    setBusy(false);
  }

  if (loggedIn === false) {
    return (
      <>
        <Navbar />
        <main className="hs-wrap py-6">
          <h1 className="font-bold" style={{ fontSize: 24 }}>New Community Post</h1>
          <p className="hs-meta mt-3">Please <a href="/login" className="hs-link">log in</a> to post.</p>
        </main>
      </>
    );
  }
  return (
    <>
    <Navbar />
    <main className="hs-wrap py-6">
      <h1 className="font-bold" style={{ fontSize: 24 }}>New Community Post</h1>
      <p className="hs-meta">Job postings are not allowed here — jobs belong in HireSkys listings. Scam alerts must include the company name and evidence.</p>
      <div className="mt-4 flex flex-col gap-3">
        <select value={topic} onChange={e => setTopic(e.target.value)} className="hs-input">
          {TOPICS.map(t => <option key={t.tag} value={t.tag}>{t.label}</option>)}
        </select>
        <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Title" className="hs-input" />
        <textarea value={content} onChange={e => setContent(e.target.value)} rows={8}
          placeholder="Share your experience or ask a question…" className="hs-input" />
        <input value={companySlug} onChange={e => setCompanySlug(e.target.value)}
          placeholder="Company slug (optional, e.g. acme-corp)" className="hs-input" />
        <input type="file" accept="image/jpeg,image/png,image/webp"
          onChange={e => setFile(e.target.files?.[0] || null)} />
        <button onClick={submit} disabled={busy} className="hs-btn-green">
          {busy ? 'Posting…' : 'Publish Post'}
        </button>
        {msg && <p className="hs-meta">{msg}</p>}
      </div>
    </main>
    </>
  );
}

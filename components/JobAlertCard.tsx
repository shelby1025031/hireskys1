'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabaseClient';

const COUNTRIES = [
  'Pakistan', 'India', 'Bangladesh', 'USA', 'UK', 'Canada', 'Germany',
  'Australia', 'UAE', 'Saudi Arabia', 'Philippines', 'Indonesia', 'Nigeria',
  'Egypt', 'Kenya', 'South Africa', 'Brazil', 'Mexico', 'Argentina',
  'Colombia', 'Spain', 'France', 'Italy', 'Netherlands', 'Poland', 'Turkey',
  'Malaysia', 'Singapore', 'Vietnam', 'Thailand', 'Sri Lanka', 'Nepal',
  'China', 'Japan', 'South Korea', 'New Zealand', 'Ireland', 'Portugal',
  'Romania', 'Ukraine', 'Morocco', 'Ghana', 'Ethiopia', 'Iraq', 'Qatar',
  'Kuwait', 'Oman', 'Bahrain', 'Jordan', 'Lebanon',
];

export default function JobAlertCard({
  categoryLabel,
  skills,
}: {
  categoryLabel: string;
  skills: string[];
}) {
  const [visible, setVisible] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [country, setCountry] = useState('');
  const [website, setWebsite] = useState(''); // honeypot
  const [status, setStatus] = useState<'idle' | 'sending' | 'done' | 'error'>('idle');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (localStorage.getItem('hs-job-alert-done')) return;
        const { data: { session } } = await supabase.auth.getSession();
        if (!cancelled && !session) setVisible(true);
      } catch {
        if (!cancelled) setVisible(true);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  if (!visible) return null;

  if (status === 'done') {
    return (
      <div className="mb-8 border border-gray-300 bg-gray-50 p-4">
        <p className="font-bold">You&apos;re in!</p>
        <p className="text-sm mt-1">
          New {categoryLabel} jobs will land in your inbox. Want faster matches?{' '}
          <a href="/login" className="hs-link">Create a free profile</a>.
        </p>
      </div>
    );
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (status === 'sending') return;
    setStatus('sending');
    try {
      const res = await fetch('/api/job-alerts/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name, email, country, skills, website,
          sourcePage: typeof window !== 'undefined' ? window.location.pathname : '',
        }),
      });
      if (!res.ok) throw new Error('failed');
      localStorage.setItem('hs-job-alert-done', '1');
      setStatus('done');
    } catch {
      setStatus('error');
    }
  };

  const inputCls = 'w-full border border-gray-400 px-3 py-2 text-sm bg-white';

  return (
    <div className="mb-8 border border-gray-300 bg-gray-50 p-4">
      <p className="font-bold">Get new {categoryLabel} jobs in your inbox</p>
      <p className="text-sm mt-1 mb-3">Free job alerts. No signup needed — just your name, email and country.</p>
      <form onSubmit={submit} className="grid gap-2 sm:grid-cols-4">
        <input
          className={inputCls} placeholder="Your name" value={name}
          onChange={(e) => setName(e.target.value)} required maxLength={80}
          autoComplete="name"
        />
        <input
          className={inputCls} placeholder="Email address" type="email" value={email}
          onChange={(e) => setEmail(e.target.value)} required maxLength={254}
          autoComplete="email"
        />
        <select
          className={inputCls} value={country} required
          onChange={(e) => setCountry(e.target.value)} aria-label="Country"
        >
          <option value="">Select country</option>
          {COUNTRIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        {/* Honeypot — insaanon ko nazar nahi aata, bots bhar dete hain */}
        <input
          type="text" value={website} onChange={(e) => setWebsite(e.target.value)}
          tabIndex={-1} autoComplete="off" aria-hidden="true"
          style={{ position: 'absolute', left: '-9999px', width: 1, height: 1, opacity: 0 }}
        />
        <button type="submit" className="hs-btn-green" disabled={status === 'sending'}>
          {status === 'sending' ? 'Sending…' : 'Email me jobs'}
        </button>
      </form>
      {status === 'error' && (
        <p className="text-sm mt-2">Something went wrong — please check your details and try again.</p>
      )}
    </div>
  );
}

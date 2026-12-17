import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { CATEGORIES } from '@/lib/categories';

// ============================================================
// POST /api/job-alerts/subscribe
// Logged-out visitors ke liye email capture: naam + email +
// country user se, category/skill page se. Row guest_leads
// mein jati hai (profiles nahi — wo sirf signup users ki hai,
// email conflict hota). Job-alerts ka Loop 2 guest_leads ko
// pehle se email bhejta hai, to nayi rows khud shamil ho jati
// hain.
//
// Spam protection: honeypot + per-IP rate limit + skill/country
// allowlist. Turnstile package installed hai lekin keys env
// mein nahi hain — keys milte hi yahan token verify add karo.
// ============================================================

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

// Skill allowlist: sirf categories.tsx ke sub-roles (lowercase).
// Free-text skill kabhi accept nahi — matching kabhi nahi hogi.
const VALID_SKILLS = new Set(
  Object.values(CATEGORIES).flatMap((c) => c.sub.map((s) => s.toLowerCase()))
);

// Country allowlist — card ke dropdown se match, lowercase.
// Job-alerts matching guest.location.toLowerCase() ko job tags
// se milati hai, is liye yahan bhi lowercase save hota hai.
const VALID_COUNTRIES = new Set([
  'pakistan', 'india', 'bangladesh', 'usa', 'uk', 'canada', 'germany',
  'australia', 'uae', 'saudi arabia', 'philippines', 'indonesia', 'nigeria',
  'egypt', 'kenya', 'south africa', 'brazil', 'mexico', 'argentina',
  'colombia', 'spain', 'france', 'italy', 'netherlands', 'poland', 'turkey',
  'malaysia', 'singapore', 'vietnam', 'thailand', 'sri lanka', 'nepal',
  'china', 'japan', 'south korea', 'new zealand', 'ireland', 'portugal',
  'romania', 'ukraine', 'morocco', 'ghana', 'ethiopia', 'iraq', 'qatar',
  'kuwait', 'oman', 'bahrain', 'jordan', 'lebanon',
]);

// Simple per-IP rate limit (in-memory; Vercel par har instance
// alag hai, is liye ye sirf pehli deewar hai — honeypot aur
// allowlist asal hifazat hain).
const hits = new Map<string, number[]>();
const RATE_LIMIT = 5;
const RATE_WINDOW_MS = 60 * 60 * 1000;

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > RATE_LIMIT;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function POST(request: Request) {
  try {
    const ip =
      request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
    if (rateLimited(ip)) {
      return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
    }

    const body = await request.json().catch(() => null);
    if (!body) {
      return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
    }

    // Honeypot bhara hai = bot. Chup-chaap success jawab do.
    if (typeof body.website === 'string' && body.website.trim() !== '') {
      return NextResponse.json({ success: true });
    }

    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const country = typeof body.country === 'string' ? body.country.trim().toLowerCase() : '';
    const skills: string[] = Array.isArray(body.skills)
      ? body.skills
          .filter((s: unknown): s is string => typeof s === 'string')
          .map((s: string) => s.trim().toLowerCase())
          .filter((s: string) => VALID_SKILLS.has(s))
          .slice(0, 5)
      : [];

    if (!name || name.length > 80 || !EMAIL_RE.test(email) || email.length > 254) {
      return NextResponse.json({ error: 'Invalid name or email' }, { status: 400 });
    }
    if (!VALID_COUNTRIES.has(country)) {
      return NextResponse.json({ error: 'Invalid country' }, { status: 400 });
    }
    if (skills.length === 0) {
      return NextResponse.json({ error: 'Invalid category' }, { status: 400 });
    }

    // Registered user hai to guest row mat banao — usay pehle se
    // alerts ja rahe hain. Jawab phir bhi success (enumeration nahi).
    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('id')
      .eq('email', email)
      .maybeSingle();
    if (profile) {
      return NextResponse.json({ success: true });
    }

    // Duplicate guest: nayi skills purani mein merge, duplicate row nahi.
    const { data: existing } = await supabaseAdmin
      .from('guest_leads')
      .select('id, skill')
      .eq('email', email)
      .maybeSingle();

    if (existing) {
      const merged = Array.from(
        new Set([
          ...(existing.skill || '')
            .split(',')
            .map((s: string) => s.trim().toLowerCase())
            .filter(Boolean),
          ...skills,
        ])
      ).slice(0, 10);
      await supabaseAdmin
        .from('guest_leads')
        .update({ skill: merged.join(','), location: country, name })
        .eq('id', existing.id);
      return NextResponse.json({ success: true });
    }

    const { error } = await supabaseAdmin.from('guest_leads').insert({
      name,
      email,
      location: country,
      skill: skills.join(','),
    });
    if (error) {
      console.error('guest_leads insert error:', error.message);
      return NextResponse.json({ error: 'Could not subscribe' }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Subscribe error:', error);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

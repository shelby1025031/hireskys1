// Layoff-Proof Career Check — submission endpoint (28 Dec 2026).
// Flow: validate -> rate limit -> Turnstile (only when keys are configured)
// -> upload CV to the private resumes bucket -> parse -> analyse on live
// data -> save as pending_review for manual approval -> confirmation email.
// The report itself is never sent from here; a person approves it first.
//
// Signed-in users (user order, 28 Dec 2026) see no name/email fields, only
// the CV upload. Their request carries the Supabase access token and the
// email/name come from the verified session here — anything the client
// sends in those fields is ignored. Guests keep the full form and the
// original validation below.

import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { createHash, randomUUID } from 'crypto';
import { CATEGORIES } from '@/lib/layoffProof/core';
import { extractCvText } from '@/lib/layoffProof/parse';
import { analyzeCv } from '@/lib/layoffProof/analyze';
import { sendConfirmationEmail, sendParseFailedEmail } from '@/lib/layoffProof/email';

export const runtime = 'nodejs';
export const maxDuration = 60;

// Created lazily inside the handler, never at module top level: a missing
// env var must become a JSON error response, not an import-time crash that
// returns a 500 HTML page for every submission (28 Dec 2026 incident).
function supabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error('Supabase env vars missing (NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY)');
  }
  return createClient(url, anonKey);
}

const MAX_BYTES = 5 * 1024 * 1024;
const DISPOSABLE = ['mailinator.com', 'tempmail.com', '10minutemail.com', 'guerrillamail.com', 'yopmail.com'];

function fail(message: string, status = 400, code?: string) {
  return NextResponse.json(
    { ok: false, error: message, ...(code ? { code } : {}) },
    { status }
  );
}

async function verifyTurnstile(token: string | null, ip: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return true; // keys not configured yet: form still works
  if (!token) return false;
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ secret, response: token, remoteip: ip }),
    });
    const json = (await res.json()) as { success?: boolean };
    return json.success === true;
  } catch {
    return false;
  }
}

// Same token verification as the admin route: anon client + Bearer token,
// then auth.getUser(token) asks Supabase who this really is.
async function sessionIdentity(
  request: Request
): Promise<{ email: string; name: string | null } | 'invalid' | null> {
  const auth = request.headers.get('authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!token) return null; // guest submission
  const client = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL as string,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string,
    { global: { headers: { Authorization: `Bearer ${token}` } } }
  );
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user?.email) return 'invalid';
  const meta = (data.user.user_metadata || {}) as Record<string, unknown>;
  const metaName =
    typeof meta.full_name === 'string'
      ? meta.full_name
      : typeof meta.name === 'string'
        ? meta.name
        : '';
  return {
    email: data.user.email.trim().toLowerCase(),
    name: metaName.trim().slice(0, 120) || null,
  };
}

export async function POST(request: Request) {
  const trace = { step: 'start' };
  try {
    return await handlePost(request, trace);
  } catch (error) {
    // Last line of defence: the user always gets JSON with a reference
    // code, the detailed cause (and the step it died on) goes to the
    // server log where the admin can see it. Never a bare 500 HTML page.
    const code = `LP-${trace.step.toUpperCase().replace(/[^A-Z0-9]+/g, '-')}`;
    console.error(
      `[layoff-proof] submit failed at step "${trace.step}" (${code}):`,
      error instanceof Error ? `${error.name}: ${error.message}` : error
    );
    return fail(
      `Something went wrong while sending your CV. Please try again in a few minutes. If it keeps happening, email contact@hireskys.com with reference ${code}.`,
      500,
      code
    );
  }
}

async function handlePost(request: Request, trace: { step: string }) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail('We could not read that submission. Please try again.');
  }

  trace.step = 'session';
  const identity = await sessionIdentity(request);
  if (identity === 'invalid') {
    return fail(
      'Your sign-in session has expired. Please sign in again and resubmit your CV.',
      401
    );
  }

  // Signed-in: identity from the verified session only. Guest: typed fields.
  const name = identity
    ? identity.name
    : String(form.get('name') || '').trim().slice(0, 120) || null;
  const email = identity
    ? identity.email
    : String(form.get('email') || '').trim().toLowerCase();
  const fieldRaw = String(form.get('field') || '').trim();
  const field = (CATEGORIES as readonly string[]).includes(fieldRaw) ? fieldRaw : null;
  const consentReport = String(form.get('consentReport') || '') === 'true';
  const consentAlerts = String(form.get('consentAlerts') || '') === 'true';
  const turnstileToken = String(form.get('turnstileToken') || '') || null;
  const cv = form.get('cv');

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return fail('Please enter a valid email address — your report is delivered by email.');
  }
  if (!identity && DISPOSABLE.some((d) => email.endsWith('@' + d))) {
    return fail('Please use a real email address so your report can reach you.');
  }
  if (!consentReport) {
    return fail('Please tick the consent box so we can email your report.');
  }
  if (!(cv instanceof File) || cv.size === 0) {
    return fail('Please attach your CV as a PDF or DOCX file.');
  }
  if (cv.size > MAX_BYTES) {
    return fail('Your CV is larger than 5MB. Please upload a smaller PDF or DOCX.');
  }
  const lowerName = cv.name.toLowerCase();
  const ext = lowerName.endsWith('.pdf') ? 'pdf' : lowerName.endsWith('.docx') ? 'docx' : null;
  if (!ext) {
    return fail('Only PDF and DOCX CVs are accepted.');
  }

  const ip =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    'unknown';
  const ipHash = createHash('sha256').update(ip).digest('hex');

  trace.step = 'turnstile';
  if (!(await verifyTurnstile(turnstileToken, ip))) {
    return fail('The anti-spam check did not pass. Please refresh the page and try again.');
  }

  trace.step = 'rate-limit';
  const supabase = supabaseClient();
  // Rate limits, counted by a narrow RPC (see layoff-proof.sql).
  const { data: recent, error: rateError } = await supabase.rpc('layoff_proof_recent_count', {
    p_email: email,
    p_ip_hash: ipHash,
  });
  if (rateError) {
    console.error('[layoff-proof] rate-limit RPC failed:', rateError.message, rateError);
  }
  if (!rateError && typeof recent === 'number' && recent >= 3) {
    return fail(
      'You have already submitted a few CVs recently. One report per person is enough — check your inbox, and if nothing arrived, email contact@hireskys.com.',
      429
    );
  }

  trace.step = 'upload';
  const buffer = Buffer.from(await cv.arrayBuffer());
  const cvPath = `layoff-proof/${randomUUID()}.${ext}`;
  const { error: uploadError } = await supabase.storage
    .from('resumes')
    .upload(cvPath, buffer, { contentType: cv.type || 'application/octet-stream', upsert: false });
  if (uploadError) {
    console.error('[layoff-proof] CV upload failed:', uploadError.message, uploadError);
    return fail('We could not store your CV just now. Please try again in a few minutes.', 502);
  }

  trace.step = 'parse-analyse';
  let report = null;
  let status = 'pending_review';
  let errorNote: string | null = null;
  let cvText: string | null = null;
  try {
    const { text } = await extractCvText(buffer, cv.name, cv.type);
    // Saved with the row (RLS-protected, same 30-day retention) so the
    // report writer reads exactly the text that was parsed here.
    cvText = text;
    report = await analyzeCv({ text, declaredField: field });
  } catch (error) {
    status = 'parse_failed';
    errorNote = error instanceof Error ? error.message : 'CV could not be read.';
  }

  trace.step = 'insert';
  const { error: insertError } = await supabase.from('layoff_proof_requests').insert({
    email,
    name,
    field,
    category: report?.category || field,
    score: report?.score ?? null,
    status,
    cv_path: cvPath,
    cv_text: cvText,
    report,
    error: errorNote,
    consent_alerts: consentAlerts,
    ip_hash: ipHash,
  });
  if (insertError) {
    console.error('[layoff-proof] insert failed:', insertError.message, insertError);
    return fail('We could not save your submission just now. Please try again in a few minutes.', 502);
  }

  if (status === 'parse_failed') {
    await sendParseFailedEmail(email, name).catch(() => undefined);
    return fail(
      errorNote && errorNote.includes('which field')
        ? errorNote
        : 'We could not read text from that CV — scanned or image-only PDFs do this. Please upload a text-based PDF or a DOCX and submit again.',
      422
    );
  }

  trace.step = 'lead-and-confirmation';
  if (consentAlerts && report) {
    const skill = report.detectedSkills.slice(0, 5).map((d) => d.skill).join(', ') || report.category;
    const { error: leadError } = await supabase.from('guest_leads').insert({
      name: name || email.split('@')[0],
      email,
      skill,
    });
    if (leadError) console.error('[layoff-proof] guest lead failed:', leadError.message, leadError);
  }

  const confirmation = await sendConfirmationEmail(email, name).catch(() => ({
    sent: false,
    reason: 'send failed',
  }));

  return NextResponse.json({
    ok: true,
    message:
      'Your CV is in. Your detailed roadmap will arrive by email within 2 working hours after review.',
    // The address the report will go to, so the success panel shows the
    // server-recorded email (account email for signed-in users).
    email,
    confirmationEmailSent: confirmation.sent,
  });
}

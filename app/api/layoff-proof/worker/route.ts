// Layoff-Proof Career Check — narrow worker API (28 Dec 2026).
//
// This is the only door the automation uses. It can do exactly one job:
// work the layoff_proof_requests queue. It is locked by a secret header
// (LAYOFF_WORKER_SECRET, Vercel env only, compared timing-safe) and uses
// the Supabase service-role key (SUPABASE_SERVICE_ROLE_KEY, Vercel env
// only) inside the server. Neither secret is ever returned, logged, or
// hardcoded here. RLS on the table stays exactly as it was: anon can only
// insert, only the admin account can read — this route is a second,
// narrower lock, not a hole in the first one.
//
// Flow: claim (oldest pending, CV text + numbers-only data pack) →
// the assistant reads the full CV and writes the report → save_report
// (validated, status report_ready) → a person approves → approve_send
// emails it from layoff@hireskys.com. Reject sends nothing. Every action
// is audit-logged without email addresses or CV text.

import { NextResponse } from 'next/server';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { randomUUID, timingSafeEqual } from 'crypto';
import { SKILL_TAXONOMY, type ReportData } from '@/lib/layoffProof/core';
import { extractCvText } from '@/lib/layoffProof/parse';
import { validateFinalReport, type FinalReport } from '@/lib/layoffProof/finalReport';
import { sendFinalReportEmail } from '@/lib/layoffProof/email';

export const runtime = 'nodejs';
export const maxDuration = 60;

const CLAIM_MINUTES = 45;
const MAX_ATTEMPTS = 3;

// Best-effort per-instance throttle so guessing the secret is expensive.
// Serverless instances are short-lived, so this is a speed bump on top of
// a long random secret, not the lock itself.
const hits = new Map<string, { count: number; resetAt: number }>();
function throttled(ip: string): boolean {
  const now = Date.now();
  const entry = hits.get(ip);
  if (!entry || entry.resetAt < now) {
    hits.set(ip, { count: 1, resetAt: now + 10 * 60 * 1000 });
    return false;
  }
  entry.count += 1;
  return entry.count > 120;
}

function secretOk(request: Request): boolean {
  const expected = process.env.LAYOFF_WORKER_SECRET;
  if (!expected) return false;
  const auth = request.headers.get('authorization') || '';
  const given = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function serviceClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

async function audit(
  client: SupabaseClient,
  requestId: string | null,
  action: string,
  result: string
) {
  const { error } = await client
    .from('layoff_proof_audit')
    .insert({ request_id: requestId, action, result });
  if (error) console.error('[layoff-worker] audit failed:', error.message);
}

type Row = {
  id: string;
  email: string;
  name: string | null;
  field: string | null;
  category: string | null;
  score: number | null;
  status: string;
  cv_path: string;
  cv_text: string | null;
  report: ReportData | null;
  final_report: FinalReport | null;
  claimed_at: string | null;
  claim_token: string | null;
  attempts: number;
  prepared_at: string | null;
  created_at: string;
  sent_at: string | null;
};

const ROW_COLUMNS =
  'id,email,name,field,category,score,status,cv_path,cv_text,report,final_report,claimed_at,claim_token,attempts,prepared_at,created_at,sent_at';

/**
 * Numbers-only data pack from the template analysis. Template gaps,
 * roadmap and videos never leave this server as report material — gaps
 * are re-filtered here for old rows too (taxonomy skill of this category
 * only), and videos are dropped entirely; the report writer verifies
 * real videos by search.
 */
function dataPack(row: Row) {
  const report = row.report;
  if (!report) return null;
  const relevant = new Map<string, string>();
  for (const def of SKILL_TAXONOMY) {
    if (def.category !== report.category) continue;
    relevant.set(def.name.toLowerCase(), def.name);
    for (const alias of def.aliases) relevant.set(alias.toLowerCase(), def.name);
  }
  const own = new Set(report.detectedSkills.map((d) => d.skill.toLowerCase()));
  const gapCandidates = (report.gaps || [])
    .map((g) => {
      const canonical = relevant.get(g.skill.toLowerCase());
      return canonical && !own.has(canonical.toLowerCase())
        ? { skill: canonical, sampledListings: g.activeListings }
        : null;
    })
    .filter((g): g is { skill: string; sampledListings: number } => g !== null);
  return {
    category: report.category,
    score: report.score,
    scoreParts: report.scoreParts,
    detectedSkills: report.detectedSkills,
    strengths: report.strengths,
    gapCandidates,
    shiftCandidate: report.shift,
    candidateMatchingJobs: report.matchingJobs,
    dataDate: report.dataDate,
    listingsAnalyzedNote: report.listingsAnalyzedNote,
    parseNote: report.parseNote,
    note: 'Numbers only. Verify jobs live before using them; write gaps, roadmap and videos yourself from the CV and verified demand. Never copy template wording.',
  };
}

async function releaseExpired(client: SupabaseClient) {
  const cutoff = new Date(Date.now() - CLAIM_MINUTES * 60 * 1000).toISOString();
  const { data } = await client
    .from('layoff_proof_requests')
    .select('id,attempts')
    .eq('status', 'processing')
    .lt('claimed_at', cutoff);
  for (const row of data || []) {
    const exhausted = (row.attempts ?? 0) >= MAX_ATTEMPTS;
    await client
      .from('layoff_proof_requests')
      .update({
        status: exhausted ? 'needs_attention' : 'pending_review',
        claimed_at: null,
        claim_token: null,
      })
      .eq('id', row.id)
      .eq('status', 'processing');
    await audit(client, row.id, 'claim_expired', exhausted ? 'needs_attention' : 'released');
  }
}

async function claim(client: SupabaseClient) {
  await releaseExpired(client);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const { data: rows, error } = await client
      .from('layoff_proof_requests')
      .select(ROW_COLUMNS)
      .eq('status', 'pending_review')
      .order('created_at', { ascending: true })
      .limit(1);
    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    const row = (rows?.[0] || null) as Row | null;
    if (!row) return NextResponse.json({ ok: true, claimed: null });

    const token = randomUUID();
    const { data: updated, error: updateError } = await client
      .from('layoff_proof_requests')
      .update({
        status: 'processing',
        claimed_at: new Date().toISOString(),
        claim_token: token,
        attempts: (row.attempts ?? 0) + 1,
      })
      .eq('id', row.id)
      .eq('status', 'pending_review')
      .select(ROW_COLUMNS)
      .single();
    if (updateError || !updated) continue; // someone else claimed it; try the next
    const claimed = updated as Row;

    // CV text: saved at submit for new rows; old rows are read from the
    // private bucket and backfilled here, so the first test runs on the
    // existing dummy CV without a resubmission.
    let cvText = claimed.cv_text;
    if (!cvText) {
      const { data: file, error: downloadError } = await client.storage
        .from('resumes')
        .download(claimed.cv_path);
      if (downloadError || !file) {
        await client
          .from('layoff_proof_requests')
          .update({ status: 'needs_attention', claimed_at: null, claim_token: null })
          .eq('id', claimed.id);
        await audit(client, claimed.id, 'claim', 'cv_download_failed');
        return NextResponse.json(
          { ok: false, error: 'CV file could not be read from storage.', id: claimed.id },
          { status: 502 }
        );
      }
      try {
        const buffer = Buffer.from(await file.arrayBuffer());
        const parsed = await extractCvText(buffer, claimed.cv_path, file.type || '');
        cvText = parsed.text;
        await client
          .from('layoff_proof_requests')
          .update({ cv_text: cvText })
          .eq('id', claimed.id);
      } catch (error) {
        await client
          .from('layoff_proof_requests')
          .update({ status: 'needs_attention', claimed_at: null, claim_token: null })
          .eq('id', claimed.id);
        await audit(client, claimed.id, 'claim', 'cv_parse_failed');
        return NextResponse.json(
          {
            ok: false,
            error: error instanceof Error ? error.message : 'CV could not be parsed.',
            id: claimed.id,
          },
          { status: 422 }
        );
      }
    }

    await audit(client, claimed.id, 'claim', 'ok');
    return NextResponse.json({
      ok: true,
      claimed: {
        id: claimed.id,
        claimToken: token,
        name: claimed.name,
        field: claimed.field,
        category: claimed.category,
        score: claimed.score,
        submittedAt: claimed.created_at,
        attempts: claimed.attempts,
        cvText,
        dataPack: dataPack(claimed),
      },
    });
  }
  return NextResponse.json({ ok: true, claimed: null });
}

async function loadRow(client: SupabaseClient, id: string): Promise<Row | null> {
  const { data, error } = await client
    .from('layoff_proof_requests')
    .select(ROW_COLUMNS)
    .eq('id', id)
    .single();
  if (error || !data) return null;
  return data as Row;
}

export async function POST(request: Request) {
  const ip =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (throttled(ip)) {
    return NextResponse.json({ ok: false, error: 'Too many requests.' }, { status: 429 });
  }
  if (!process.env.LAYOFF_WORKER_SECRET) {
    return NextResponse.json({ ok: false, error: 'Worker is not configured.' }, { status: 503 });
  }
  if (!secretOk(request)) {
    return NextResponse.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });
  }
  const client = serviceClient();
  if (!client) {
    return NextResponse.json({ ok: false, error: 'Worker is not configured.' }, { status: 503 });
  }

  let body: {
    action?: string;
    id?: string;
    claim_token?: string;
    final_report?: unknown;
    reason?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: 'Bad request.' }, { status: 400 });
  }
  const action = body.action || '';

  if (action === 'status') {
    await releaseExpired(client);
    const { data, error } = await client
      .from('layoff_proof_requests')
      .select('status,created_at,prepared_at');
    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    const counts: Record<string, number> = {};
    let oldestPendingMinutes: number | null = null;
    let oldestReportReadyMinutes: number | null = null;
    const now = Date.now();
    for (const row of data || []) {
      counts[row.status] = (counts[row.status] || 0) + 1;
      if (row.status === 'pending_review') {
        const age = Math.floor((now - new Date(row.created_at).getTime()) / 60000);
        oldestPendingMinutes =
          oldestPendingMinutes === null ? age : Math.max(oldestPendingMinutes, age);
      }
      if (row.status === 'report_ready' && row.prepared_at) {
        const age = Math.floor((now - new Date(row.prepared_at).getTime()) / 60000);
        oldestReportReadyMinutes =
          oldestReportReadyMinutes === null ? age : Math.max(oldestReportReadyMinutes, age);
      }
    }
    return NextResponse.json({
      ok: true,
      counts,
      oldestPendingMinutes,
      oldestReportReadyMinutes,
    });
  }

  if (action === 'claim') return claim(client);

  if (!body.id) return NextResponse.json({ ok: false, error: 'id is required.' }, { status: 400 });
  const row = await loadRow(client, body.id);
  if (!row) return NextResponse.json({ ok: false, error: 'Request not found.' }, { status: 404 });

  if (action === 'save_report') {
    if (row.status !== 'processing' || !body.claim_token || body.claim_token !== row.claim_token) {
      return NextResponse.json(
        { ok: false, error: 'This request is not claimed by you.' },
        { status: 409 }
      );
    }
    const check = validateFinalReport(body.final_report);
    if (!check.ok) return NextResponse.json({ ok: false, error: check.error }, { status: 422 });
    const { error } = await client
      .from('layoff_proof_requests')
      .update({
        final_report: check.report,
        status: 'report_ready',
        prepared_at: new Date().toISOString(),
        claimed_at: null,
        claim_token: null,
      })
      .eq('id', row.id)
      .eq('status', 'processing');
    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    await audit(client, row.id, 'save_report', 'ok');
    return NextResponse.json({ ok: true, status: 'report_ready' });
  }

  if (action === 'release' || action === 'fail') {
    if (row.status !== 'processing' || !body.claim_token || body.claim_token !== row.claim_token) {
      return NextResponse.json(
        { ok: false, error: 'This request is not claimed by you.' },
        { status: 409 }
      );
    }
    const exhausted = action === 'fail' && (row.attempts ?? 0) >= MAX_ATTEMPTS;
    const next = exhausted ? 'needs_attention' : 'pending_review';
    const { error } = await client
      .from('layoff_proof_requests')
      .update({ status: next, claimed_at: null, claim_token: null })
      .eq('id', row.id);
    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    await audit(client, row.id, action, next);
    return NextResponse.json({ ok: true, status: next });
  }

  if (action === 'approve_send') {
    if (row.status === 'sent' || row.sent_at) {
      return NextResponse.json({ ok: false, error: 'This report was already sent.' }, { status: 409 });
    }
    if (row.status !== 'report_ready' || !row.final_report) {
      return NextResponse.json(
        { ok: false, error: 'No prepared final report is waiting for approval.' },
        { status: 422 }
      );
    }
    const check = validateFinalReport(row.final_report);
    if (!check.ok) return NextResponse.json({ ok: false, error: check.error }, { status: 422 });
    const result = await sendFinalReportEmail(row.email, row.name, check.report);
    if (!result.sent) {
      await audit(client, row.id, 'approve_send', 'email_failed');
      return NextResponse.json(
        { ok: false, error: result.reason || 'Email sending failed. The report stays in the queue.' },
        { status: 502 }
      );
    }
    const { error } = await client
      .from('layoff_proof_requests')
      .update({ status: 'sent', sent_at: new Date().toISOString() })
      .eq('id', row.id)
      .eq('status', 'report_ready');
    if (error) {
      return NextResponse.json(
        { ok: false, error: `Email sent, but status update failed: ${error.message}` },
        { status: 500 }
      );
    }
    await audit(client, row.id, 'approve_send', 'ok');
    return NextResponse.json({ ok: true, status: 'sent' });
  }

  if (action === 'reject') {
    if (row.status === 'sent') {
      return NextResponse.json({ ok: false, error: 'This report was already sent.' }, { status: 409 });
    }
    const reason =
      typeof body.reason === 'string' && body.reason.trim()
        ? body.reason.trim().slice(0, 500)
        : null;
    const { error } = await client
      .from('layoff_proof_requests')
      .update({
        status: 'rejected',
        reject_reason: reason,
        claimed_at: null,
        claim_token: null,
      })
      .eq('id', row.id);
    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    await audit(client, row.id, 'reject', 'ok');
    return NextResponse.json({ ok: true, status: 'rejected' });
  }

  return NextResponse.json({ ok: false, error: 'Unknown action.' }, { status: 400 });
}

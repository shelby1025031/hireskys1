// Layoff-Proof Career Check — manual review endpoint (28 Dec 2026).
// User decision: every report is reviewed by a person before the email goes
// out. Only the admin account can list, approve or reject. RLS in
// layoff-proof.sql enforces the same rule in the database, so this route is
// a second lock, not the only one.

import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { sendFinalReportEmail } from '@/lib/layoffProof/email';
import { validateFinalReport } from '@/lib/layoffProof/finalReport';

export const runtime = 'nodejs';
export const maxDuration = 60;

const ADMIN_EMAIL = 'mtalha1025031@gmail.com';

async function adminClient(request: Request) {
  const auth = request.headers.get('authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!token) return null;
  const client = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL as string,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string,
    { global: { headers: { Authorization: `Bearer ${token}` } } }
  );
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user || data.user.email !== ADMIN_EMAIL) return null;
  return client;
}

export async function GET(request: Request) {
  const client = await adminClient(request);
  if (!client) return NextResponse.json({ ok: false, error: 'Admin only.' }, { status: 403 });
  const { data, error } = await client
    .from('layoff_proof_requests')
    .select('id,email,name,field,category,score,status,created_at,cv_path,cv_text,report,final_report,prepared_at,attempts,reject_reason,error')
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true, requests: data || [] });
}

export async function POST(request: Request) {
  const client = await adminClient(request);
  if (!client) return NextResponse.json({ ok: false, error: 'Admin only.' }, { status: 403 });

  let body: { id?: string; action?: string; reason?: string };
  try {
    body = (await request.json()) as { id?: string; action?: string; reason?: string };
  } catch {
    return NextResponse.json({ ok: false, error: 'Bad request.' }, { status: 400 });
  }
  if (!body.id || (body.action !== 'approve' && body.action !== 'reject')) {
    return NextResponse.json({ ok: false, error: 'Bad request.' }, { status: 400 });
  }

  const { data: row, error: fetchError } = await client
    .from('layoff_proof_requests')
    .select('id,email,name,status,final_report,sent_at')
    .eq('id', body.id)
    .single();
  if (fetchError || !row) {
    return NextResponse.json({ ok: false, error: 'Request not found.' }, { status: 404 });
  }
  if (row.status === 'sent') {
    return NextResponse.json({ ok: false, error: 'This report was already sent.' }, { status: 409 });
  }

  if (body.action === 'reject') {
    const { error } = await client
      .from('layoff_proof_requests')
      .update({
        status: 'rejected',
        reject_reason:
          typeof body.reason === 'string' && body.reason.trim()
            ? body.reason.trim().slice(0, 500)
            : null,
        claimed_at: null,
        claim_token: null,
      })
      .eq('id', body.id);
    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, status: 'rejected' });
  }

  // Only the assistant-written final report is ever emailed. The template
  // analysis is a data pack, not a report a person should receive.
  if (row.status !== 'report_ready' || !row.final_report) {
    return NextResponse.json(
      { ok: false, error: 'No prepared final report is waiting for approval yet.' },
      { status: 422 }
    );
  }
  const check = validateFinalReport(row.final_report);
  if (!check.ok) {
    return NextResponse.json({ ok: false, error: check.error }, { status: 422 });
  }
  const result = await sendFinalReportEmail(row.email, row.name, check.report);
  if (!result.sent) {
    return NextResponse.json(
      { ok: false, error: result.reason || 'Email sending failed. The report stays in the queue.' },
      { status: 502 }
    );
  }
  const { error } = await client
    .from('layoff_proof_requests')
    .update({ status: 'sent', sent_at: new Date().toISOString() })
    .eq('id', body.id);
  if (error) {
    return NextResponse.json(
      { ok: false, error: `Email sent, but status update failed: ${error.message}` },
      { status: 500 }
    );
  }
  return NextResponse.json({ ok: true, status: 'sent' });
}

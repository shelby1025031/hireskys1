// Layoff-Proof Career Check — email delivery (28 Dec 2026).
// Uses the Brevo SMTP relay (EMAIL_USER / EMAIL_PASS are the account-level
// SMTP login, separate from the From address). Sender layoff@hireskys.com is
// a verified sender in the same Brevo account; replies go to
// contact@hireskys.com.
// BREVO_API_KEY is not set in production, so the transactional API is not
// used here. If the SMTP credentials are missing, sending reports a clear
// failure instead of pretending the email went out.

import nodemailer from 'nodemailer';
import type { ReportData } from './core';
import type { FinalReport } from './finalReport';

function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function transporter() {
  const user = process.env.EMAIL_USER;
  const pass = process.env.EMAIL_PASS;
  if (!user || !pass) return null;
  return nodemailer.createTransport({
    host: 'smtp-relay.brevo.com',
    port: 587,
    secure: false,
    auth: { user, pass },
  });
}

export type SendResult = { sent: boolean; reason?: string };

async function send(to: string, subject: string, html: string): Promise<SendResult> {
  const tx = transporter();
  if (!tx) {
    return {
      sent: false,
      reason:
        'Email is not configured on the server (EMAIL_USER / EMAIL_PASS missing). The report is saved and can be sent once email is configured.',
    };
  }
  try {
    await tx.sendMail({
      from: '"HireSkys Layoff" <layoff@hireskys.com>',
      replyTo: 'contact@hireskys.com',
      to,
      subject,
      html,
    });
    return { sent: true };
  } catch (error) {
    return {
      sent: false,
      reason: error instanceof Error ? error.message : 'Email sending failed.',
    };
  }
}

const wrap = (inner: string) => `
<div style="font-family:Arial,Helvetica,sans-serif;max-width:640px;margin:0 auto;color:#0f172a;line-height:1.55">
  <div style="padding:20px 0;border-bottom:3px solid #4f46e5">
    <strong style="font-size:20px">HireSkys</strong>
    <span style="color:#64748b"> · Layoff-Proof Career Check</span>
  </div>
  ${inner}
  <div style="margin-top:32px;padding-top:16px;border-top:1px solid #e2e8f0;color:#64748b;font-size:13px">
    <p>How we measured this: <a href="https://www.hireskys.com/methodology">hireskys.com/methodology</a>.
    This report is an evidence-based estimate from live listings, not a guarantee about any specific job.</p>
    <p>Your CV is stored privately and deleted after 30 days. Reply DELETE to this email and we will remove your CV and report data sooner.</p>
    <p>HireSkys · <a href="mailto:contact@hireskys.com">contact@hireskys.com</a></p>
  </div>
</div>`;

export async function sendConfirmationEmail(to: string, name?: string | null): Promise<SendResult> {
  const hello = name ? `Hi ${esc(name)},` : 'Hi,';
  return send(
    to,
    'We received your CV — your Layoff-Proof report is being prepared',
    wrap(`
      <p>${hello}</p>
      <p>Your CV is in. A person reviews every report before it is sent, and your detailed
      roadmap will arrive at this email address <strong>within 2 working hours</strong>.</p>
      <p>If you do not see it, check spam or promotions and mark us as not spam so the
      report lands in your inbox.</p>
      <p>While you wait, remote workers are sharing layoff experiences and job-search
      tactics in the <a href="https://www.hireskys.com/community">HireSkys community</a>.</p>
    `)
  );
}

export async function sendParseFailedEmail(to: string, name?: string | null): Promise<SendResult> {
  const hello = name ? `Hi ${esc(name)},` : 'Hi,';
  return send(
    to,
    'We could not read your CV — please upload a text PDF or DOCX',
    wrap(`
      <p>${hello}</p>
      <p>We received your submission, but we could not extract readable text from your CV.
      This usually happens with scanned or image-only PDFs.</p>
      <p>Please submit again at
      <a href="https://www.hireskys.com/layoff-proof-check">hireskys.com/layoff-proof-check</a>
      with a text-based PDF or a DOCX file, and your report will be prepared within 2 working hours
      of that submission.</p>
    `)
  );
}

export function reportSubject(report: ReportData): string {
  return `Your Layoff-Proof Roadmap — ${report.category}, score ${report.score}/100`;
}

export async function sendReportEmail(
  to: string,
  name: string | null | undefined,
  report: ReportData
): Promise<SendResult> {
  const hello = name ? `Hi ${esc(name)},` : 'Hi,';
  const parts = report.scoreParts;
  const strengths = report.strengths.length
    ? `<ul>${report.strengths
        .map((s) => `<li><strong>${esc(s.skill)}</strong> — asked for in ${s.activeListings.toLocaleString('en-US')} active listings</li>`)
        .join('')}</ul>`
    : '<p>None of the skills we detected are currently asked for by name in active listings. That itself is useful information — the gap section below is where to start.</p>';
  const gaps = report.gaps.length
    ? `<ul>${report.gaps
        .map((g) => `<li><strong>${esc(g.skill)}</strong> — in ${g.activeListings} of the latest sampled ${esc(report.category)} listings, not on your CV</li>`)
        .join('')}</ul>`
    : '<p>No clear skill gaps stood out against the latest sampled listings in your field.</p>';
  const roadmap = report.roadmap
    .map(
      (step) =>
        `<h3 style="margin:18px 0 4px">${esc(step.window)}: ${esc(step.title)}</h3><p style="margin:0">${esc(step.detail)}</p>`
    )
    .join('');
  const shift = report.shift
    ? `<h2 style="margin-top:28px">The nearest healthier field</h2>
       <p><strong>${esc(report.shift.targetCategory)}</strong> — ${report.shift.overlapSkills.length} of your
       detected skills (${report.shift.overlapPct}%) already transfer:
       ${report.shift.overlapSkills.map(esc).join(', ')}.
       It has ${report.shift.targetActiveListings.toLocaleString('en-US')} active listings on HireSkys${
         report.shift.targetMedianUsd
           ? ` and a December 2026 study median disclosed salary of $${report.shift.targetMedianUsd.toLocaleString('en-US')} based on ${report.shift.targetSampleSize} clean USD annual ranges`
           : ''
       }.</p>`
    : '';
  const jobs = report.matchingJobs.length
    ? `<ul>${report.matchingJobs
        .map(
          (job) =>
            `<li style="margin-bottom:10px"><a href="${esc(job.url)}"><strong>${esc(job.title)}</strong></a> — ${esc(job.company)}, ${esc(job.location)}${
              job.salaryRange ? ` · ${esc(job.salaryRange)}` : ''
            }${job.datePosted ? ` · posted ${esc(job.datePosted.slice(0, 10))}` : ''}${
              job.matchedSkills.length ? `<br><span style="color:#475569">Matches your: ${job.matchedSkills.map(esc).join(', ')}</span>` : ''
            }</li>`
        )
        .join('')}</ul>`
    : '<p>No active listings matched closely enough to recommend honestly right now. New roles land daily — the job alerts you opted into will catch the next ones.</p>';
  const videos = report.videos.length
    ? `<ul>${report.videos
        .map(
          (v) =>
            `<li style="margin-bottom:10px"><a href="${esc(v.url)}">${esc(v.title)}</a> <span style="color:#64748b">(${esc(v.channel)}, for ${esc(v.skill)})</span><br><a href="${esc(v.url)}" style="font-size:13px;word-break:break-all">${esc(v.url)}</a></li>`
        )
        .join('')}</ul>`
    : '';

  return send(
    to,
    reportSubject(report),
    wrap(`
      <p>${hello}</p>
      <h1 style="font-size:24px;margin:8px 0">Your field: ${esc(report.category)}.<br>
      Layoff-proof score: ${report.score}/100.</h1>
      <p>${esc(report.verdict)}</p>

      <h2 style="margin-top:28px">The numbers behind the score</h2>
      <table style="width:100%;border-collapse:collapse;font-size:14px">
        <tr><td style="padding:8px;border:1px solid #e2e8f0"><strong>Demand</strong><br>${parts.demand.points}/${parts.demand.max}</td>
        <td style="padding:8px;border:1px solid #e2e8f0">${esc(parts.demand.note)}</td></tr>
        <tr><td style="padding:8px;border:1px solid #e2e8f0"><strong>Salary</strong><br>${parts.salary.max ? `${parts.salary.points}/${parts.salary.max}` : 'excluded'}</td>
        <td style="padding:8px;border:1px solid #e2e8f0">${esc(parts.salary.note)}</td></tr>
        <tr><td style="padding:8px;border:1px solid #e2e8f0"><strong>AI exposure</strong><br>${parts.aiExposure.points}/${parts.aiExposure.max}</td>
        <td style="padding:8px;border:1px solid #e2e8f0">${esc(parts.aiExposure.note)}</td></tr>
      </table>
      <p style="color:#475569;font-size:13px">${esc(report.listingsAnalyzedNote)}</p>
      <p style="color:#475569;font-size:13px">${esc(report.parseNote)}</p>

      <h2 style="margin-top:28px">Your strengths, measured</h2>
      ${strengths}
      <h2 style="margin-top:28px">Your gaps, in demand order</h2>
      ${gaps}
      ${shift}
      <h2 style="margin-top:28px">Your 90-day roadmap</h2>
      ${roadmap}
      <h2 style="margin-top:28px">Jobs that fit your profile right now</h2>
      ${jobs}
      ${videos ? `<h2 style="margin-top:28px">Learn the gap skills</h2>${videos}` : ''}
      <h2 style="margin-top:28px">You are not doing this alone</h2>
      <p>Remote workers who have made this shift share what worked in the
      <a href="https://www.hireskys.com/community">HireSkys community</a>. Ask there —
      real answers from people in the same market beat generic advice.</p>
    `)
  );
}

export function finalReportSubject(report: FinalReport): string {
  return `Your Layoff-Proof Roadmap — ${report.category}, score ${report.score}/100`;
}

/**
 * The assistant-written report. Every section was written for this person
 * from their CV; this function only renders it. Sender and footer are the
 * same as every other Layoff-Proof email.
 */
export async function sendFinalReportEmail(
  to: string,
  name: string | null | undefined,
  report: FinalReport
): Promise<SendResult> {
  const hello = name ? `Hi ${esc(name)},` : 'Hi,';
  const strengths = report.strengths
    .map(
      (s) =>
        `<li style="margin-bottom:10px"><strong>${esc(s.skill)}</strong> — ${esc(s.evidence)}<br><span style="color:#475569">${esc(s.demand)}</span></li>`
    )
    .join('');
  const gaps = report.gaps.length
    ? `<ul>${report.gaps
        .map(
          (g) =>
            `<li style="margin-bottom:10px"><strong>${esc(g.skill)}</strong> — ${esc(g.demand)}<br><span style="color:#475569">${esc(g.whyItMatters)}</span></li>`
        )
        .join('')}</ul>`
    : '<p>No clear skill gaps stood out against current demand in your field. The roadmap below is about making your existing evidence impossible to miss.</p>';
  const roadmap = report.roadmap
    .map(
      (step) =>
        `<h3 style="margin:18px 0 4px">${esc(step.window)}: ${esc(step.title)}</h3><p style="margin:0">${esc(step.detail)}</p>`
    )
    .join('');
  const shift = report.shift
    ? `<h2 style="margin-top:28px">The nearest healthier field: ${esc(report.shift.targetCategory)}</h2><p>${esc(report.shift.detail)}</p>`
    : '';
  const jobs = report.matchingJobs.length
    ? `<ul>${report.matchingJobs
        .map(
          (job) =>
            `<li style="margin-bottom:12px"><a href="${esc(job.url)}"><strong>${esc(job.title)}</strong></a> — ${esc(job.company)}, ${esc(job.location)}${
              job.salaryRange ? ` · ${esc(job.salaryRange)}` : ''
            } · posted ${esc(job.datePosted.slice(0, 10))}<br><a href="${esc(job.url)}" style="font-size:13px;word-break:break-all">${esc(job.url)}</a><br><span style="color:#475569">Why this fits you: ${esc(job.whyYou)}</span></li>`
        )
        .join('')}</ul>`
    : '<p>No active listings matched closely enough to recommend honestly right now. New roles land daily — check back, and the job alerts you opted into will catch the next ones.</p>';
  const videos = report.videos.length
    ? `<ul>${report.videos
        .map(
          (v) =>
            `<li style="margin-bottom:12px"><a href="${esc(v.url)}"><strong>${esc(v.title)}</strong></a> <span style="color:#64748b">(${esc(v.channel)}, for ${esc(v.skill)})</span><br><a href="${esc(v.url)}" style="font-size:13px;word-break:break-all">${esc(v.url)}</a><br><span style="color:#475569">${esc(v.why)}</span></li>`
        )
        .join('')}</ul>`
    : '';
  const courses = report.courses?.length
    ? `<ul>${report.courses
        .map(
          (c) =>
            `<li style="margin-bottom:12px"><a href="${esc(c.url)}" rel="sponsored noopener"><strong>${esc(c.title)}</strong></a> <span style="color:#64748b">by ${esc(c.instructor)}, for ${esc(c.skill)}</span><br><a href="${esc(c.url)}" rel="sponsored noopener" style="font-size:13px;word-break:break-all">${esc(c.url)}</a><br><span style="color:#475569">${esc(c.why)}</span></li>`
        )
        .join('')}</ul>
      <p style="color:#475569;font-size:13px">Some links in this report are affiliate links. If you buy through them, HireSkys may earn a commission at no extra cost to you. We only recommend courses that match the gaps above.</p>`
    : '';

  return send(
    to,
    finalReportSubject(report),
    wrap(`
      <p>${hello}</p>
      <h1 style="font-size:24px;margin:8px 0">Your field: ${esc(report.category)}.<br>
      Layoff-proof score: ${report.score}/100.</h1>
      <p><strong>${esc(report.verdict)}</strong></p>

      <h2 style="margin-top:28px">The numbers behind the score</h2>
      <p>${esc(report.scoreSummary)}</p>
      <p style="color:#475569;font-size:13px">Numbers verified against live HireSkys listings on ${esc(report.dataDate)} and the December 2026 HireSkys salary study. Every figure above carries the sample it came from.</p>

      <h2 style="margin-top:28px">Your strengths, with the evidence on your CV</h2>
      <ul>${strengths}</ul>
      <h2 style="margin-top:28px">Your gaps, in demand order</h2>
      ${gaps}
      ${shift}
      <h2 style="margin-top:28px">Your 90-day roadmap</h2>
      ${roadmap}
      <h2 style="margin-top:28px">Jobs that fit your profile right now</h2>
      ${jobs}
      ${videos ? `<h2 style="margin-top:28px">Learn the gap skills</h2>${videos}` : ''}
      ${courses ? `<h2 style="margin-top:28px">Courses worth your money</h2><p>Free videos first. If you want one structured course per gap instead of scattered tutorials, these are the ones we would buy:</p>${courses}` : ''}
      <h2 style="margin-top:28px">Last word</h2>
      <p>${esc(report.closingNote)}</p>
      <p>Remote workers who have made this shift share what worked in the
      <a href="https://www.hireskys.com/community">HireSkys community</a>. Ask there —
      real answers from people in the same market beat generic advice.</p>
    `)
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';
import Navbar from '@/components/Navbar';
import LayoffProofForm from '@/components/LayoffProofForm';
import { CATEGORIES, SALARY_STUDY } from '@/lib/layoffProof/core';
import { createClient } from '@supabase/supabase-js';

// Layoff-Proof Career Check landing page (28 Dec 2026).
// A real tool page, not a thin form: methodology, a sample built from the
// December 2026 salary study, live category demand, and honest limits.
// No number on this page is invented; live counts fail soft to hidden.

export const metadata: Metadata = {
  title: 'Layoff-Proof Career Check: Is Your Job Future-Proof? | HireSkys',
  description:
    'Upload your CV and get a detailed, data-backed roadmap by email within 2 working hours: a layoff-proof score from live remote job listings, your skill gaps, matching jobs, and a 90-day plan. Free, no false reassurance.',
  alternates: { canonical: 'https://www.hireskys.com/layoff-proof-check' },
  openGraph: {
    title: 'Layoff-Proof Career Check | HireSkys',
    description:
      'Is your career future-proof? A score from live listings, your gaps, matching jobs and a 90-day roadmap by email within 2 working hours. Free.',
    url: 'https://www.hireskys.com/layoff-proof-check',
    type: 'website',
  },
};

export const revalidate = 21600;

async function liveCategoryCounts(): Promise<Array<{ category: string; active: number }>> {
  try {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL as string,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string
    );
    const rows = await Promise.all(
      CATEGORIES.map(async (category) => {
        const { count, error } = await supabase
          .from('jobs')
          .select('id', { count: 'exact', head: true })
          .eq('active', true)
          .eq('approved', true)
          .eq('category', category);
        return { category, active: error || typeof count !== 'number' ? 0 : count };
      })
    );
    return rows.filter((r) => r.active > 0).sort((a, b) => b.active - a.active);
  } catch {
    return [];
  }
}

const FAQ = [
  {
    q: 'How is the layoff-proof score calculated?',
    a: 'Three measured parts: demand (40 points) from active listings in your field and how many listings ask for your skills, salary (30 points) from our December 2026 study of disclosed pay, and AI exposure (30 points) from how often employers in your field already ask for AI-related skills — and whether your CV has them. Every number in your report shows its sample size.',
  },
  {
    q: 'Will you tell me if my field is in trouble?',
    a: 'Yes, straight. If the listings say demand in your field is weak, the first line of your report says so, with the numbers, and the roadmap shows the nearest field where your existing skills already transfer. False reassurance helps nobody who is planning around a possible layoff.',
  },
  {
    q: 'How fast is the report, and is a human involved?',
    a: 'Within 2 working hours. The analysis runs on live HireSkys data, and a person reviews every report before the email is sent. You get a confirmation email as soon as your CV is in.',
  },
  {
    q: 'What happens to my CV?',
    a: 'It is stored in a private bucket, never published, and deleted after 30 days. Reply DELETE to any of our emails and we remove it sooner. Your skills and score may be kept in anonymized counts only.',
  },
  {
    q: 'Is it really free?',
    a: 'Yes. The full report — score, gaps, 90-day roadmap, matching jobs, learning videos and recommended courses — is free. The courses themselves are paid and optional; course links are affiliate links, so HireSkys may earn a commission if you buy, at no extra cost to you. If you also opt in to job alerts, we email matching remote roles; that part is optional and separate.',
  },
  {
    q: 'Can this guarantee my job is safe?',
    a: 'No, and anyone who promises that is selling something. This is an evidence-based reading of live remote hiring: where demand is, what employers ask for, and where your CV stands against it. Layoff decisions also depend on your company, which no outside data can see.',
  },
];

export default async function LayoffProofCheckPage() {
  const counts = await liveCategoryCounts();
  const totalActive = counts.reduce((sum, r) => sum + r.active, 0);
  const sample = SALARY_STUDY.byCategory['Customer Service']!;

  return (
    <div className="min-h-screen bg-white dark:bg-[#0b1020]">
      <Navbar />
      <main className="hs-wrap py-8 md:py-12">
        <div className="max-w-3xl">
          <p className="text-sm font-bold uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
            Free career check
          </p>
          <h1 className="hs-h1 mt-2">
            Is your career layoff-proof? Upload your CV, get the honest answer by email
            within 2 working hours.
          </h1>
          <p className="mt-4 text-base md:text-lg text-slate-600 dark:text-slate-300">
            Layoffs rarely arrive with a warning, but the market signals show up in job
            listings first: which fields employers are still hiring in, which skills they
            now ask for, and which roles quietly stopped appearing. We measure your CV
            against live remote listings on HireSkys
            {totalActive > 0 ? (
              <>
                {' '}
                — <strong>{totalActive.toLocaleString('en-US')} active approved listings</strong>{' '}
                across the fields below right now
              </>
            ) : null}{' '}
            — and email you a detailed roadmap. No false reassurance: if your field is in
            trouble, the report says so in the first line and shows the shift.
          </p>
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-5">
          <section className="lg:col-span-3" aria-label="Upload your CV">
            <LayoffProofForm />
            <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
              Text-based PDF or DOCX, up to 5MB. Your CV stays private, is deleted after
              30 days, and is never published. A person reviews every report before it is
              sent.
            </p>
          </section>

          <aside className="lg:col-span-2 space-y-6">
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
              <h2 className="font-bold text-lg">What you get</h2>
              <ul className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-300 list-disc pl-5">
                <li>A layoff-proof score out of 100, with every number and sample size shown</li>
                <li>Your strengths and gaps, measured against live listings in your field</li>
                <li>A 30/60/90-day roadmap — or the shift to a healthier field, if that is what the data says</li>
                <li>Matching active jobs that fit your profile right now</li>
                <li>YouTube learning videos for the exact skills you are missing</li>
                <li>Recommended Udemy courses for your gaps, if you want one structured course instead of scattered tutorials</li>
              </ul>
              <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                Course links in the report are affiliate links: if you buy through them,
                HireSkys may earn a commission at no extra cost to you. The report itself
                is free, and buying a course is always optional.
              </p>
            </section>

            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
              <h2 className="font-bold text-lg">What a report looks like</h2>
              <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
                A sample from our December 2026 salary study, not a made-up person: a
                Customer Service profile is scored against a field whose median disclosed
                salary was{' '}
                <strong>${sample.medianUsd.toLocaleString('en-US')}</strong> across{' '}
                {sample.sampleSize} clean USD annual ranges, versus $
                {SALARY_STUDY.overall.medianUsd.toLocaleString('en-US')} overall across{' '}
                {SALARY_STUDY.overall.sampleSize.toLocaleString('en-US')} ranges. Your report
                does the same arithmetic for your field, then adds live demand for your
                actual skills. Full method:{' '}
                <Link href="/methodology" className="underline">
                  how HireSkys measures
                </Link>
                .
              </p>
            </section>
          </aside>
        </div>

        {counts.length > 0 && (
          <section className="mt-12 max-w-3xl">
            <h2 className="font-bold text-xl">Live demand by field right now</h2>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              Active approved remote listings on HireSkys per field. This is the demand
              side of your score — measured, not estimated.
            </p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-sm border-collapse min-w-[420px]">
                <thead>
                  <tr className="text-left border-b border-slate-200 dark:border-slate-800">
                    <th className="py-2 pr-4">Field</th>
                    <th className="py-2">Active listings</th>
                  </tr>
                </thead>
                <tbody>
                  {counts.map((row) => (
                    <tr key={row.category} className="border-b border-slate-100 dark:border-slate-900">
                      <td className="py-2 pr-4">{row.category}</td>
                      <td className="py-2">{row.active.toLocaleString('en-US')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <section className="mt-12 max-w-3xl">
          <h2 className="font-bold text-xl">How the score works</h2>
          <div className="mt-4 space-y-4 text-slate-600 dark:text-slate-300">
            <p>
              <strong>Demand, 40 points.</strong> Active listings in your field, and how many
              listings ask for the skills on your CV. A skill nobody is hiring for does not
              protect anyone, whatever it cost to learn.
            </p>
            <p>
              <strong>Salary, 30 points.</strong> Your field&apos;s median disclosed salary in
              our December 2026 study ({SALARY_STUDY.analysedListings.toLocaleString('en-US')}{' '}
              listings analysed, {SALARY_STUDY.overall.sampleSize.toLocaleString('en-US')} with
              clean USD annual ranges) against the overall median. Fields without a reliable
              study median are excluded from this part instead of estimated, and the report
              says so.
            </p>
            <p>
              <strong>AI exposure, 30 points.</strong> How often employers in your field
              already ask for AI-related skills in live listings — and whether your CV has
              them. We measure what employers ask for; we do not invent a percentage for
              &ldquo;AI will take your job&rdquo;.
            </p>
            <p>
              Related reading:{' '}
              <Link href="/salary-guide" className="underline">remote salary guide</Link>,{' '}
              <Link href="/skill-demand-checker" className="underline">skill demand checker</Link>,{' '}
              <Link href="/blog" className="underline">remote-work research</Link>, and the{' '}
              <Link href="/community" className="underline">community</Link>, where remote
              workers share layoff experiences and what worked next.
            </p>
          </div>
        </section>

        <section className="mt-12 max-w-3xl">
          <h2 className="font-bold text-xl">Questions, answered straight</h2>
          <div className="mt-4 space-y-5">
            {FAQ.map((item) => (
              <div key={item.q}>
                <h3 className="font-bold">{item.q}</h3>
                <p className="mt-1 text-slate-600 dark:text-slate-300">{item.a}</p>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}

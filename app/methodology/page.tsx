import type { Metadata } from 'next';
import Link from 'next/link';
import Navbar from '@/components/Navbar';

// Methodology / editorial data page (Batch 6, 28 Dec 2026).
// Describes the process as it actually runs. No verification or freshness
// claim appears here that the pipeline cannot back up.
export const metadata: Metadata = {
  title: 'Methodology: How HireSkys Collects and Cleans Job Data | HireSkys',
  description:
    'Where HireSkys listings come from, how remote eligibility and salaries are cleaned, how scams are filtered, when listings expire, and how our salary research is measured.',
  alternates: { canonical: 'https://www.hireskys.com/methodology' },
};

export default function MethodologyPage() {
  return (
    <div className="min-h-screen bg-white">
      <Navbar />
      <main className="hs-wrap py-6" style={{ maxWidth: 760 }}>
        <h1 className="hs-h1 mb-3">Methodology</h1>
        <p className="hs-meta text-sm mb-6">
          How HireSkys collects listings, cleans salaries, filters scams, and measures the
          numbers in our research. Last updated December 28, 2026.
        </p>
        <hr className="hs-rule mb-6" />

        <h2 className="font-bold mt-8 mb-2">Where listings come from</h2>
        <p>
          Listings are collected from employers&apos; public career pages and ATS platforms
          (the applicant-tracking systems employers themselves publish openings on), plus
          roles employers post directly on HireSkys. The job description on each listing page
          is the employer&apos;s own text. What HireSkys adds is structured data around it:
          category, location and residency restrictions, disclosed salary, skills, and how
          the role compares with the rest of our live board.
        </p>

        <h2 className="font-bold mt-8 mb-2">Remote eligibility</h2>
        <p>
          A listing is kept when it is remote or remote-eligible. Hybrid and on-site roles are
          filtered out where the listing makes that clear. &ldquo;Remote&rdquo; often still
          carries a residency restriction, so when a listing names a country or region we
          show that restriction on the listing page instead of presenting the role as
          worldwide. Only listings the employer labels global or worldwide are described
          that way.
        </p>

        <h2 className="font-bold mt-8 mb-2">How salaries are cleaned</h2>
        <p>
          Salary figures are shown only when the employer discloses them. We parse the stated
          range and keep its currency and unit: an hourly rate stays hourly, a Rand or Rupee
          figure is never converted into dollars, and a listing with no disclosed pay says
          &ldquo;Not Disclosed&rdquo; rather than carrying an estimate. For medians in our
          research and on listing pages, we use clean USD annual ranges only — parseable
          yearly figures between $15,000 and $600,000, taken at the range midpoint. Every
          median we publish states how many listings it is based on, because disclosed-pay
          listings skew senior and US-based and are not the pay of the average remote job.
        </p>

        <h2 className="font-bold mt-8 mb-2">Scam filtering</h2>
        <p>
          Applying through HireSkys is free, and no legitimate employer charges a fee to apply,
          to be interviewed, or for equipment. Listings and community posts that ask for
          payment, push hiring into private messaging apps with payment requests, or match
          known equipment-check and cheque scams are removed when reported or detected.
          Every listing page carries a report option, and our{' '}
          <Link href="/community" className="hs-link">community scam alerts</Link> document the
          patterns we see. If a listing asks you to pay anything, do not pay — report it.
        </p>

        <h2 className="font-bold mt-8 mb-2">When listings expire</h2>
        <p>
          A listing stays live while the employer&apos;s posting is active in our database.
          When a role closes, the listing is marked closed, applications are disabled, and
          the page is removed from search indexing while similar active roles are suggested
          instead. The posted date on each listing is the date we recorded for that posting,
          shown on the page so you can judge freshness yourself.
        </p>

        <h2 className="font-bold mt-8 mb-2">How our research is measured</h2>
        <p>
          Salary and market guides on the <Link href="/blog" className="hs-link">blog</Link>{' '}
          are measured from HireSkys&apos; own active listings on a stated snapshot date.
          Each guide states its denominator: how many active listings were analysed, how many
          disclosed pay, and how many had a clean USD annual range. Where we compare against
          an outside benchmark such as the U.S. Bureau of Labor Statistics, the source and
          its date are named in the guide. Figures from different snapshot dates are not
          mixed in one table.
        </p>

        <h2 className="font-bold mt-8 mb-2">Corrections</h2>
        <p>
          If a listing, salary figure, or guide on HireSkys is wrong, email{' '}
          <a href="mailto:contact@hireskys.com" className="hs-link">contact@hireskys.com</a>{' '}
          with the page URL. Corrections to published research are made in the guide itself
          so the record stays in one place. HireSkys is operated from Gojra, Punjab, Pakistan;
          more about who runs it is on the <Link href="/about" className="hs-link">about page</Link>.
        </p>
      </main>
    </div>
  );
}

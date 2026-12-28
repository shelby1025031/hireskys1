"use client";
import React, { useState } from 'react';
import Navbar from '@/components/Navbar';
import Link from 'next/link';
import { DollarSign, Search, Info, Share2, CheckCircle } from 'lucide-react';

// Remote Salary Guide — measured, not invented (Batch 6, 28 Dec 2026).
// Every figure below comes from the HireSkys December 2026 salary study:
// 15,878 active listings analysed on Dec 20, 2026; medians use the 3,061
// listings with a clean USD annual range (parseable yearly figures between
// $15,000 and $600,000, taken at midpoint). Only 40.8% of listings disclose
// pay at all, and disclosed-pay listings skew senior and US-based, so these
// medians describe the disclosed-pay market, not the average remote job.
// Full study: /blog/highest-paying-remote-jobs-2027
// Method: /methodology

type Row = { name: string; median: number; approx?: boolean; sample: number; active?: number; href?: string };

const CATEGORY_ROWS: Row[] = [
  { name: 'AI & Machine Learning', median: 186250, sample: 164, active: 1552, href: '/category/ai-machine-learning' },
  { name: 'Development', median: 165800, approx: true, sample: 340, active: 1478, href: '/category/development' },
  { name: 'Engineering & Architecture', median: 157750, sample: 412, active: 1498, href: '/category/engineering-architecture' },
  { name: 'Data Science & Analytics', median: 145000, sample: 213, active: 801, href: '/category/data-science-analytics' },
  { name: 'Legal & HR', median: 143200, approx: true, sample: 325, active: 1208, href: '/category/legal-hr' },
  { name: 'Design & Creative', median: 142500, sample: 59, active: 502, href: '/category/design-creative' },
  { name: 'Marketing & Sales', median: 137800, approx: true, sample: 683, active: 3397, href: '/category/marketing-sales' },
  { name: 'Finance & Accounting', median: 122200, approx: true, sample: 220, active: 908, href: '/category/finance-accounting' },
  { name: 'Admin & Support', median: 105000, sample: 362, active: 1627, href: '/category/admin-support' },
  { name: 'Writing & Translation', median: 95000, sample: 35, active: 223, href: '/category/writing-translation' },
  { name: 'Customer Service', median: 89700, approx: true, sample: 122, active: 1221, href: '/category/customer-service' },
  { name: 'Education & Coaching', median: 85000, sample: 47, active: 239, href: '/category/education-coaching' },
];

const TITLE_ROWS: Row[] = [
  { name: 'Engineering Manager', median: 204500, approx: true, sample: 26, active: 115 },
  { name: 'Machine Learning Engineer', median: 195000, sample: 15, active: 73 },
  { name: 'AI Engineer', median: 185000, sample: 20, active: 87 },
  { name: 'Solutions Architect', median: 182500, sample: 11, active: 63 },
  { name: 'Software Engineer', median: 180000, sample: 132, active: 493 },
  { name: 'Backend Developer', median: 180000, sample: 39, active: 203 },
  { name: 'Security Engineer', median: 177500, sample: 30, active: 133 },
  { name: 'DevOps / SRE', median: 171400, approx: true, sample: 32, active: 129 },
  { name: 'Product Manager', median: 170000, sample: 99, active: 312 },
  { name: 'Account Executive (base, before commission)', median: 164200, approx: true, sample: 92, active: 548 },
  { name: 'Data Engineer', median: 160000, sample: 23, active: 109 },
  { name: 'Full-Stack Developer', median: 155000, sample: 31, active: 205 },
  { name: 'UX / Product Designer', median: 155000, sample: 19, active: 101 },
  { name: 'Data Scientist', median: 153000, sample: 19, active: 53 },
  { name: 'Marketing Manager', median: 136000, sample: 57, active: 198 },
  { name: 'Customer Success Manager', median: 111400, approx: true, sample: 56, active: 324 },
  { name: 'Data Analyst', median: 106000, sample: 23, active: 71 },
  { name: 'Customer Support', median: 70600, approx: true, sample: 14, active: 231 },
];

const SENIORITY_ROWS: Row[] = [
  { name: 'Lead / Manager', median: 206400, approx: true, sample: 69 },
  { name: 'Senior-Level', median: 170000, sample: 1674 },
  { name: 'Mid-Level', median: 102500, sample: 1259 },
  { name: 'Entry-Level', median: 70000, sample: 59 },
];

export default function SalaryGuide() {
  const [searchTerm, setSearchTerm] = useState('');
  const [viewMode, setViewMode] = useState<'yearly' | 'monthly' | 'hourly'>('yearly');
  const [copied, setCopied] = useState(false);

  const handleShare = async () => {
    const shareData = {
      title: 'Remote Salary Guide 2027 | HireSkys',
      text: 'Median disclosed remote salaries measured from 15,878 live listings on HireSkys.',
      url: window.location.href,
    };
    if (navigator.share) {
      try { await navigator.share(shareData); } catch (err) { console.log(err); }
    } else {
      try {
        await navigator.clipboard.writeText(`${shareData.text} \n${shareData.url}`);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      } catch (err) { console.log(err); }
    }
  };

  const formatMedian = (row: Row) => {
    const prefix = row.approx ? '~' : '';
    if (viewMode === 'hourly') return `${prefix}$${Math.round(row.median / 2080).toLocaleString('en-US')}/hr`;
    if (viewMode === 'monthly') return `${prefix}$${Math.round(row.median / 12).toLocaleString('en-US')}/mo`;
    return `${prefix}$${row.median.toLocaleString('en-US')}/yr`;
  };

  const matches = (row: Row) => row.name.toLowerCase().includes(searchTerm.toLowerCase());

  const renderTable = (heading: string, rows: Row[], showActive: boolean) => {
    const visible = rows.filter(matches);
    if (visible.length === 0) return null;
    return (
      <section className="bg-white rounded border border-[#dddddd] overflow-hidden mb-12">
        <div className="p-6 md:p-8 border-b border-[#dddddd] flex flex-col md:flex-row md:items-center gap-4 bg-slate-50/50">
          <h2 className="text-xl font-bold text-black">{heading}</h2>
          <div className="hidden md:flex ml-auto items-center gap-2 text-xs font-medium text-[#555555] bg-white px-3 py-1 rounded-full border border-[#dddddd]">
            <Info size={12} /> Median disclosed salary, {viewMode}
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left" style={{ minWidth: 560 }}>
            <thead>
              <tr className="text-sm font-bold text-[#555555] uppercase tracking-wider border-b border-[#dddddd]">
                <th className="px-6 md:px-8 py-4">Role / Category</th>
                <th className="px-4 py-4 text-[#0000cc]">Median disclosed</th>
                <th className="px-4 py-4">Disclosed ranges (n)</th>
                {showActive && <th className="px-4 py-4">Active listings</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#dddddd]">
              {visible.map((row) => (
                <tr key={row.name} className="hover:bg-[#eef4fb]">
                  <td className="px-6 md:px-8 py-4 font-bold text-black">
                    {row.href ? (
                      <Link href={row.href} className="hs-link">{row.name}</Link>
                    ) : (
                      row.name
                    )}
                  </td>
                  <td className="px-4 py-4">
                    <span className="font-mono font-medium text-[#0000cc] bg-[#eef4fb] px-2 py-1 rounded">
                      {formatMedian(row)}
                    </span>
                  </td>
                  <td className="px-4 py-4 font-mono text-[#555555]">{row.sample.toLocaleString('en-US')}</td>
                  {showActive && (
                    <td className="px-4 py-4 font-mono text-[#555555]">
                      {row.active?.toLocaleString('en-US')}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    );
  };

  return (
    <div className="min-h-screen bg-white font-sans text-black">
      <Navbar />
      <main className="py-12 md:py-20 hs-wrap">
        <div className="text-center mb-12 space-y-6 relative">
          <div className="absolute top-0 right-0 hidden md:block">
            <button
              onClick={handleShare}
              className="flex items-center gap-2 px-4 py-2 bg-white rounded-full text-sm font-bold text-[#0000cc] border border-[#dddddd]"
            >
              {copied ? <CheckCircle size={16} /> : <Share2 size={16} />}
              {copied ? 'Link Copied!' : 'Share Guide'}
            </button>
          </div>
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#eef4fb] text-[#008000] font-bold text-sm mb-4 border border-green-200">
            <DollarSign size={16} /> Measured Dec 20, 2026 · 15,878 live listings
          </div>
          <h1 className="hs-h1">
            Know Your <span className="">Real Worth</span>
          </h1>
          <p className="text-lg md:text-xl text-[#555555] max-w-2xl mx-auto">
            Median disclosed salaries from HireSkys&apos; own active listings — not estimates.
            Across 3,061 listings with a clean USD annual range, the median offered salary was{' '}
            <strong>$140,000</strong>. Only 40.8% of listings disclose pay at all, and those skew
            senior and US-based, so read these as the disclosed-pay market.
          </p>
          <div className="flex justify-center gap-2 mt-8 flex-wrap">
            {(['yearly', 'monthly', 'hourly'] as const).map((mode) => (
              <button
                key={mode}
                onClick={() => setViewMode(mode)}
                className={`px-6 py-2 rounded-full text-sm font-bold capitalize ${
                  viewMode === mode
                    ? ' bg-[#5cb85c] text-white transform scale-105'
                    : ' bg-white text-[#555555] border border-[#dddddd] hover:bg-[#eef4fb]'
                }`}
              >
                {mode === 'yearly' ? 'Annual Salary' : mode === 'monthly' ? 'Monthly Pay' : 'Hourly Rate'}
              </button>
            ))}
          </div>
          <div className="md:hidden mt-6 flex justify-center">
            <button onClick={handleShare} className="text-[#0000cc] font-bold flex items-center gap-2 text-sm">
              <Share2 size={16} /> Share this Guide
            </button>
          </div>
          <div className="max-w-xl mx-auto relative mt-8">
            <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none text-[#777777]">
              <Search size={20} />
            </div>
            <input
              type="text"
              placeholder="Search a category or role (e.g. 'Marketing', 'Software Engineer')..."
              className="border border-[#999999] rounded bg-white text-black py-2 px-3 pl-12 w-full pr-4"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>

        {renderTable('Median disclosed salary by category', CATEGORY_ROWS, true)}
        {renderTable('Median disclosed salary by title', TITLE_ROWS, true)}
        {renderTable('Median disclosed salary by seniority', SENIORITY_ROWS, false)}

        <section className="border border-[#dddddd] rounded p-6 md:p-8 mb-12">
          <h2 className="text-xl font-bold text-black mb-3">How these numbers were measured</h2>
          <p className="text-[#555555] leading-relaxed mb-3">
            Snapshot: December 20, 2026, from 15,878 active HireSkys listings. Medians use only
            listings with a clean USD annual salary range — a parseable yearly figure between
            $15,000 and $600,000, taken at the range midpoint. The &ldquo;n&rdquo; column is how
            many disclosed ranges each median is based on; small samples move more, so weigh a
            median on 11 ranges less than one on 683. Hourly figures divide the annual median by
            2,080 working hours and monthly figures by 12 — arithmetic conversions of the same
            measured median, not separate measurements.
          </p>
          <p className="text-[#555555] leading-relaxed">
            Full analysis, including how these figures compare with U.S. Bureau of Labor
            Statistics medians, is in{' '}
            <Link href="/blog/highest-paying-remote-jobs-2027" className="hs-link">
              Highest-Paying Remote Jobs 2027: What 15,878 Live Listings Actually Pay
            </Link>
            . How listings and salaries are collected and cleaned is documented in our{' '}
            <Link href="/methodology" className="hs-link">methodology</Link>.
          </p>
        </section>

        <div className="text-center max-w-2xl mx-auto mt-20">
          <h2 className="text-xl font-bold text-black mb-6">Ready to upgrade your income?</h2>
          <Link href="/" className="hs-btn-green inline-flex items-center gap-2">
            Find High Paying Jobs
          </Link>
        </div>
      </main>
    </div>
  );
}

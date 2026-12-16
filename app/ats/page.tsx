"use client";

import Link from 'next/link';
import Navbar from '@/components/Navbar';
import AtsNavbar from '@/components/AtsNavbar';
import {
  Layout, CheckCircle2, ArrowRight, Bot, Globe,
  Briefcase, X, Star, Sparkles, TrendingUp,
  FileText, Building2, AlertOctagon, Layers, HelpCircle, Users, CalendarDays, Mail, ChevronDown,
} from 'lucide-react';

/* Plain, text-first layout in the postjobfree style:
   white background, centred column, hairline borders,
   flat green primary buttons, blue links. HireSkys branding. */

function FeatureVideo({ light, dark, cover = false }: { light: string; dark: string; cover?: boolean }) {
  const fit = cover ? 'object-cover object-left-top' : 'object-contain';
  return (
    <div className="flex-1 w-full h-[320px] md:h-[350px] rounded border border-[#dddddd] overflow-hidden bg-white flex items-center justify-center p-4 md:p-6">
      <video autoPlay muted loop playsInline preload="metadata" className={`w-full h-full ${fit} block`}>
        <source src={light} type="video/mp4" />
      </video>
      <video autoPlay muted loop playsInline preload="none" className={`w-full h-full ${fit} hidden`}>
        <source src={dark} type="video/mp4" />
      </video>
    </div>
  );
}

function BentoVideo({ light, dark }: { light: string; dark: string }) {
  return (
    <div className="h-64 md:h-72 bg-white relative flex items-center justify-center overflow-hidden border-b border-[#dddddd] p-6">
      <video autoPlay muted loop playsInline preload="metadata" className="w-full h-full object-contain block">
        <source src={light} type="video/mp4" />
      </video>
      <video autoPlay muted loop playsInline preload="none" className="w-full h-full object-contain hidden">
        <source src={dark} type="video/mp4" />
      </video>
    </div>
  );
}

const faqs = [
  {
    q: 'Is there a monthly subscription fee?',
    a: 'No! Unlike traditional ATS platforms that trap you in expensive $299/month contracts, HireSkys uses a pay-per-post model. You only pay when you actively need to hire, with zero recurring hidden fees.',
  },
  {
    q: 'How do the free trial credits work?',
    a: 'When you create a new employer account, we instantly credit your account with 2 Free Job Posts. You can publish jobs, manage candidates on the Kanban board, and test our core features completely free without entering a credit card.',
  },
  {
    q: 'Do my bulk job credits expire?',
    a: 'Never. If you purchase a 5-Pack or 10-Pack Enterprise bundle to lock in the volume discount, those credits will stay in your account forever until you decide to use them.',
  },
  {
    q: 'Can I post hybrid or on-site jobs?',
    a: 'No. HireSkys is strictly a 100% remote job platform. We manually review every job post to ensure it meets our remote-only standard. This maintains high trust with our global talent pool and ensures you only get applicants looking for remote work.',
  },
  {
    q: 'How does the AI Match Scoring work?',
    a: 'Available on the Scale and Urgent plans, our AI engine automatically analyzes the candidate\'s resume, screening answers, and location against your original job description. It generates a 1-100% match score instantly, saving you hours of manual screening.',
  },
];

export default function ATSLandingPage() {
  return (
    <div className="min-h-screen bg-white font-sans text-black">
      <div className="chrome-main">
        <Navbar />
      </div>
      <div className="chrome-ats">
        <AtsNavbar />
      </div>

      {/* 1. HERO */}
      <div className="hs-wrap pt-14 pb-14 text-center">
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#eef4fb] text-[#0000cc] font-bold text-sm mb-6 border border-[#dddddd]">
          <Briefcase size={16} />
          <span>Premium Remote Hiring Software</span>
        </div>
        <h1 className="text-3xl md:text-4xl font-bold leading-tight mb-4">
          Hire Remote Talent Without the Chaos.
        </h1>
        <p className="text-lg text-[#555555] mb-8 max-w-2xl mx-auto leading-relaxed">
          Ditch the messy email threads. Manage applications, filter candidates with AI, and track your hiring pipeline seamlessly.
        </p>
        <div className="flex flex-col sm:flex-row justify-center items-center gap-4">
          <Link href="/ats-login" className="hs-btn-green inline-flex items-center justify-center gap-2">
            Create Employer Account <ArrowRight size={18} />
          </Link>
          <a href="#pricing" className="inline-flex items-center justify-center px-6 py-2.5 bg-white text-black border border-[#cccccc] hover:bg-[#eef4fb] font-bold rounded">
            View ATS Plans
          </a>
        </div>
      </div>

      <hr className="hs-rule" />

      {/* 2. FEATURES (zig-zag) */}
      <div className="hs-wrap py-14">
        <div className="text-center mb-14">
          <h2 className="text-2xl font-bold mb-3">Everything You Need to Hire Faster</h2>
          <p className="text-[#555555] max-w-2xl mx-auto text-lg">
            We replaced clunky spreadsheets with a lightning-fast candidate management system designed specifically for modern remote-first companies.
          </p>
        </div>

        <div className="flex flex-col gap-16">
          {/* Kanban */}
          <div className="flex flex-col md:flex-row items-center gap-10">
            <div className="flex-1 space-y-4">
              <div className="w-12 h-12 bg-[#eef4fb] text-[#0000cc] rounded flex items-center justify-center">
                <Layout size={26} />
              </div>
              <h3 className="text-xl font-bold">Visual Kanban Pipeline</h3>
              <p className="text-[#555555] leading-relaxed text-lg">
                Visualize your entire hiring process. Instantly move candidates from &quot;New&quot; to &quot;Interviewing&quot; with a single smooth drag-and-drop. No page reloads, just pure speed.
              </p>
            </div>
            <FeatureVideo light="/kanban-light.mp4" dark="/kanban-dark.mp4" cover />
          </div>

          {/* AI Match */}
          <div className="flex flex-col md:flex-row-reverse items-center gap-10">
            <div className="flex-1 space-y-4">
              <div className="w-12 h-12 bg-[#eef4fb] text-[#008000] rounded flex items-center justify-center">
                <Bot size={26} />
              </div>
              <h3 className="text-xl font-bold">AI Match Scoring</h3>
              <p className="text-[#555555] leading-relaxed text-lg">
                Stop guessing who fits best. Our AI reads resumes and calculates an automated 1-100% Match Score based on your job requirements. Filter out the noise instantly.
              </p>
            </div>
            <FeatureVideo light="/ai-match-light.mp4" dark="/ai-match-dark.mp4" />
          </div>

          {/* Smart Location */}
          <div className="flex flex-col md:flex-row items-center gap-10">
            <div className="flex-1 space-y-4">
              <div className="w-12 h-12 bg-[#eef4fb] text-[#333333] rounded flex items-center justify-center">
                <Globe size={26} />
              </div>
              <h3 className="text-xl font-bold">Smart Location Alerts</h3>
              <p className="text-[#555555] leading-relaxed text-lg">
                Hiring for a specific timezone? We instantly warn candidates and flag applicants whose country profile doesn&apos;t match your job&apos;s required location.
              </p>
            </div>
            <div className="flex-1 w-full h-[320px] md:h-[350px] rounded border border-[#dddddd] overflow-hidden relative flex items-center justify-center bg-white">
              <Globe size={180} className="text-[#c9dcf5]" strokeWidth={1} />
              <div className="absolute mt-36 bg-white/95 p-3 rounded border border-[#dddddd] flex items-center gap-3">
                <AlertOctagon size={18} className="text-[#990000]" />
                <div>
                  <div className="text-xs font-bold">Timezone Alert</div>
                  <div className="text-[11px] text-[#555555]">Candidate in UTC+8</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* BENTO GRID */}
        <div className="pt-16">
          <div className="text-center mb-10">
            <h2 className="text-2xl font-bold mb-3">More Power, Less Clutter.</h2>
            <p className="text-[#555555] max-w-xl mx-auto text-lg">
              Everything else you need is packed into a seamless, enterprise-grade experience.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="md:col-span-2 bg-white rounded border border-[#dddddd] overflow-hidden flex flex-col">
              <BentoVideo light="/automated-interviews-light.mp4" dark="/automated-interviews-dark.mp4" />
              <div className="p-6 flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <CalendarDays size={20} className="text-[#0000cc]" />
                  <h3 className="text-lg font-bold">Automated Interviews</h3>
                </div>
                <p className="text-[#555555] leading-relaxed">
                  Connect Calendly, Cal, Hubspot or other booking links. Drag a candidate to &quot;Interviewing&quot; and our system will automatically email them your booking link.
                </p>
              </div>
            </div>

            <div className="bg-white rounded border border-[#dddddd] overflow-hidden flex flex-col">
              <BentoVideo light="/email-template-light.mp4" dark="/email-template-dark.mp4" />
              <div className="p-6 flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <Mail size={20} className="text-[#333333]" />
                  <h3 className="text-lg font-bold">Custom Templates</h3>
                </div>
                <p className="text-[#555555] leading-relaxed text-sm">
                  Write your own interview invite emails using smart variables. Every candidate gets a personalized message perfectly tailored to your brand.
                </p>
              </div>
            </div>

            <div className="bg-white rounded border border-[#dddddd] overflow-hidden flex flex-col">
              <BentoVideo light="/team-access-light.mp4" dark="/team-access-dark.mp4" />
              <div className="p-6 flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <Users size={18} className="text-[#333333]" />
                  <h3 className="text-lg font-bold">Team Access</h3>
                </div>
                <p className="text-[#555555] leading-relaxed text-sm">
                  Invite recruiters and managers to review and hire together.
                </p>
              </div>
            </div>

            <div className="bg-white rounded border border-[#dddddd] overflow-hidden flex flex-col">
              <BentoVideo light="/cv-viewer-light.mp4" dark="/cv-viewer-dark.mp4" />
              <div className="p-6 flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <FileText size={18} className="text-[#333333]" />
                  <h3 className="text-lg font-bold">Built-in CV Viewer</h3>
                </div>
                <p className="text-[#555555] leading-relaxed text-sm">
                  Read cover letters and view portfolios in a distraction-free popup.
                </p>
              </div>
            </div>

            <div className="bg-white rounded border border-[#dddddd] overflow-hidden flex flex-col">
              <div className="h-64 md:h-72 bg-[#f7f9fc] relative flex items-center justify-center overflow-hidden border-b border-[#dddddd] px-8">
                <div className="w-full max-w-[260px] bg-white rounded border border-[#dddddd] overflow-hidden">
                  <div className="h-10 bg-[#eef4fb] border-b border-[#dddddd] flex items-center px-4 gap-2">
                    <Building2 size={16} className="text-[#0000cc]" />
                    <div className="h-2 w-24 bg-[#c9dcf5] rounded-full"></div>
                  </div>
                  <div className="p-4">
                    <div className="h-2 w-1/3 bg-[#dddddd] rounded-full mb-2"></div>
                    <div className="h-1.5 w-full bg-[#eeeeee] rounded-full mb-1"></div>
                    <div className="h-1.5 w-2/3 bg-[#eeeeee] rounded-full"></div>
                  </div>
                </div>
              </div>
              <div className="p-6 flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <Building2 size={18} className="text-[#333333]" />
                  <h3 className="text-lg font-bold">Profile Hub</h3>
                </div>
                <p className="text-[#555555] leading-relaxed text-sm">
                  Build trust with applicants using a central company bio and settings.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <hr className="hs-rule" />

      {/* 3. PRICING */}
      <div id="pricing" className="hs-wrap py-14 scroll-mt-10">
        {/* Cost comparison banner */}
        <div className="mb-14 rounded border border-[#dddddd] bg-[#eef4fb] p-8">
          <div className="flex flex-col lg:flex-row items-center justify-between gap-10">
            <div className="flex-1 text-center lg:text-left">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded bg-white text-[#990000] font-bold text-xs uppercase tracking-wider mb-4 border border-[#dddddd]">
                <AlertOctagon size={14} /> The Industry Trap
              </div>
              <h2 className="text-2xl font-bold mb-3">Stop paying $299/mo just to read resumes.</h2>
              <p className="text-[#333333] text-lg leading-relaxed max-w-xl mx-auto lg:mx-0">
                Other platforms lock your hiring data behind expensive, recurring monthly subscriptions. With HireSkys, you get full enterprise-level ATS power with <strong>zero recurring fees</strong>.
              </p>
              <div className="mt-5">
                <Link href="/blog/zero-budget-hiring-guide" className="hs-link font-bold text-sm">
                  Read our Zero-Budget Hiring Guide &rarr;
                </Link>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-4 shrink-0">
              <div className="bg-white p-6 rounded border border-[#dddddd] text-center">
                <span className="text-[#777777] font-bold text-xs uppercase tracking-widest mb-2 block">Other Platforms</span>
                <span className="text-3xl font-bold text-[#999999] line-through decoration-red-500 decoration-4">$299<span className="text-xl">/mo</span></span>
                <span className="text-sm text-[#555555] mt-2 block">Monthly subscriptions</span>
              </div>
              <div className="bg-white p-6 rounded border-2 border-[#5cb85c] text-center">
                <span className="text-[#008000] font-bold text-xs uppercase tracking-widest mb-2 flex items-center justify-center gap-1">
                  <Sparkles size={12} /> HireSkys Way
                </span>
                <span className="text-3xl font-bold">$49<span className="text-xl text-[#555555]">/post</span></span>
                <span className="text-sm text-[#008000] mt-2 font-bold flex items-center justify-center gap-1">
                  <CheckCircle2 size={14} /> One-time payment
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="text-center mb-10">
          <h2 className="text-2xl font-bold mb-3">ATS Hiring Packages</h2>
          <p className="text-[#555555] max-w-xl mx-auto text-lg">Choose your hiring velocity. Pay once per job post.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6 items-stretch">
          {/* FREE TRIAL */}
          <div className="bg-white rounded border border-[#dddddd] flex flex-col overflow-hidden">
            <div className="p-6 border-b border-[#dddddd]">
              <h3 className="text-lg font-bold mb-2">Free Trial</h3>
              <p className="text-sm text-[#555555] min-h-[40px]">Test our platform risk-free. Get 2 credits to start hiring immediately.</p>
              <div className="mt-4 text-3xl font-bold">$0</div>
            </div>
            <div className="p-6 flex-1 flex flex-col">
              <ul className="space-y-3 mb-6 flex-1">
                <li className="flex items-start gap-2 text-sm"><CheckCircle2 size={18} className="text-[#008000] shrink-0" /> 5 Free Job Posts</li>
                <li className="flex items-start gap-2 text-sm"><CheckCircle2 size={18} className="text-[#008000] shrink-0" /> Basic Kanban Pipeline</li>
                <li className="flex items-start gap-2 text-sm text-[#777777]"><X size={18} className="shrink-0" /> No Premium Features</li>
              </ul>
              <div className="mb-4 text-center">
                <Link href="/blog/zero-budget-hiring-guide" className="inline-flex items-center gap-1 text-xs font-bold text-[#008000] hover:underline">
                  <HelpCircle size={12} /> Learn how to promote for 100% free
                </Link>
              </div>
              <Link href="/ats-login?plan=trial" className="hs-btn-green block w-full mt-auto">Claim 2 Credits</Link>
            </div>
          </div>

          {/* STARTUP */}
          <div className="bg-white rounded border border-[#dddddd] flex flex-col overflow-hidden">
            <div className="p-6 border-b border-[#dddddd]">
              <h3 className="text-lg font-bold mb-2">Startup</h3>
              <p className="text-sm text-[#555555] min-h-[40px]">The essentials for lean teams to manage candidates effectively.</p>
              <div className="mt-4"><span className="text-3xl font-bold">$49</span> <span className="text-[#555555]">/post</span></div>
            </div>
            <div className="p-6 flex-1 flex flex-col">
              <ul className="space-y-3 mb-6 flex-1">
                <li className="flex items-start gap-2 text-sm"><CheckCircle2 size={18} className="text-[#0000cc] shrink-0" /> Unlimited Kanban Pipeline</li>
                <li className="flex items-start gap-2 text-sm"><CheckCircle2 size={18} className="text-[#0000cc] shrink-0" /> Smart App Forms (Location Check)</li>
                <li className="flex items-start gap-2 text-sm"><CheckCircle2 size={18} className="text-[#0000cc] shrink-0" /> Shareable Link for Socials</li>
                <li className="flex items-start gap-2 text-sm text-[#777777]"><X size={18} className="shrink-0" /> No AI Automation Features</li>
              </ul>
              <Link href="/ats-login?plan=startup" className="block w-full py-2.5 text-center rounded font-bold bg-white border border-[#cccccc] hover:bg-[#eef4fb] mt-auto">Select Startup Plan</Link>
            </div>
          </div>

          {/* SCALE */}
          <div className="bg-white rounded border-2 border-[#5cb85c] flex flex-col overflow-hidden">
            <div className="p-6 border-b border-[#dddddd] bg-[#f2f9f2]">
              <div className="inline-flex items-center gap-1 bg-[#5cb85c] text-white text-[11px] font-bold uppercase tracking-widest px-3 py-1 rounded-full mb-3">
                <Star size={12} fill="currentColor" /> Most Popular
              </div>
              <h3 className="text-lg font-bold mb-2">Scale</h3>
              <p className="text-sm text-[#555555] min-h-[40px]">Automate your hiring with AI filtering and custom screening.</p>
              <div className="mt-4"><span className="text-3xl font-bold">$79</span> <span className="text-[#555555]">/post</span></div>
            </div>
            <div className="p-6 flex-1 flex flex-col">
              <ul className="space-y-3 mb-6 flex-1">
                <li className="flex items-start gap-2 text-sm"><CheckCircle2 size={18} className="text-[#008000] shrink-0" /> <span><strong>Everything in Startup</strong>, plus:</span></li>
                <li className="flex items-center gap-2 text-sm font-bold bg-[#eef4fb] p-2.5 rounded border border-[#dddddd]"><Bot size={18} className="text-[#0000cc] shrink-0" /> AI Match Scoring Engine</li>
                <li className="flex items-start gap-2 text-sm"><CheckCircle2 size={18} className="text-[#0000cc] shrink-0" /> Embed Jobs on Career Page</li>
              </ul>
              <Link href="/ats-login?plan=scale" className="hs-btn-green block w-full mt-auto">Select Scale Plan</Link>
            </div>
          </div>

          {/* URGENT */}
          <div className="bg-white rounded border border-[#dddddd] flex flex-col overflow-hidden">
            <div className="p-6 border-b border-[#dddddd]">
              <h3 className="text-lg font-bold mb-2">Urgent</h3>
              <p className="text-sm text-[#555555] min-h-[40px]">Maximum priority, cross-posting, and dedicated support.</p>
              <div className="mt-4"><span className="text-3xl font-bold">$99</span> <span className="text-[#555555]">/post</span></div>
            </div>
            <div className="p-6 flex-1 flex flex-col">
              <ul className="space-y-3 mb-6 flex-1">
                <li className="flex items-start gap-2 text-sm"><CheckCircle2 size={18} className="text-[#0000cc] shrink-0" /> <span><strong>Everything in Scale</strong>, plus:</span></li>
                <li className="flex items-center gap-2 text-sm font-bold bg-[#eef4fb] p-2.5 rounded border border-[#dddddd]"><TrendingUp size={18} className="text-[#333333] shrink-0" /> Promoted through our job board</li>
                <li className="flex items-start gap-2 text-sm"><CheckCircle2 size={18} className="text-[#0000cc] shrink-0" /> Dedicated Account Manager</li>
                <li className="flex items-start gap-2 text-sm"><CheckCircle2 size={18} className="text-[#0000cc] shrink-0" /> Priority 24/7 VIP Support</li>
              </ul>
              <Link href="/ats-login?plan=urgent" className="block w-full py-2.5 text-center rounded font-bold bg-white border border-[#cccccc] hover:bg-[#eef4fb] mt-auto">Select Urgent Plan</Link>
            </div>
          </div>
        </div>

        {/* BULK */}
        <div className="mt-10 bg-white rounded border border-[#dddddd] p-8 flex flex-col lg:flex-row items-center justify-between gap-10">
          <div className="flex-1 text-center lg:text-left">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#eef4fb] border border-[#dddddd] text-[#555555] font-bold text-xs uppercase tracking-wider mb-4">
              <Layers size={14} className="text-[#0000cc]" /> Enterprise Option
            </div>
            <h3 className="text-xl font-bold mb-2">Hiring at Scale? Buy in Bulk.</h3>
            <p className="text-[#555555] text-lg max-w-lg mx-auto lg:mx-0">
              Everything in Urgent plan plus; lock in volume discounts with our <strong className="text-black">Scale Pass</strong>. Post whenever you want—your credits never expire.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-5 shrink-0">
            <div className="px-6 py-6 rounded border border-[#dddddd] text-center min-w-[200px]">
              <div className="text-xs font-bold text-[#777777] mb-1 uppercase tracking-wider">5 Job Pack</div>
              <div className="text-3xl font-bold mb-1">$445</div>
              <div className="text-sm text-[#555555]">($89 / post)</div>
              <Link href="/ats-login?plan=bulk" className="mt-4 block w-full py-2.5 bg-white border border-[#cccccc] hover:bg-[#eef4fb] font-bold rounded text-sm">Select 5 Credits</Link>
            </div>
            <div className="px-6 py-6 rounded border-2 border-[#5cb85c] text-center min-w-[220px]">
              <div className="inline-block bg-[#5cb85c] text-white text-[11px] font-bold uppercase tracking-widest px-3 py-1 rounded-full mb-2">Save 20%</div>
              <div className="text-xs font-bold text-[#008000] mb-1 uppercase tracking-wider">10 Job Pack</div>
              <div className="text-3xl font-bold mb-1">$790</div>
              <div className="text-sm text-[#555555]">($79 / post)</div>
              <Link href="/ats-login?plan=bulk" className="hs-btn-green mt-4 flex w-full items-center justify-center gap-2 text-sm">Get Bulk Credits <ArrowRight size={16} /></Link>
            </div>
          </div>
        </div>
      </div>

      <hr className="hs-rule" />

      {/* 4. FAQ */}
      <div className="hs-wrap py-14">
        <div className="text-center mb-10">
          <h2 className="text-2xl font-bold mb-3">Got Questions?</h2>
          <p className="text-[#555555] text-lg">Everything you need to know about HireSkys ATS and billing.</p>
        </div>
        <div className="space-y-4 max-w-[800px] mx-auto">
          {faqs.map((f) => (
            <details key={f.q} className="group bg-white rounded border border-[#dddddd] [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex items-center justify-between p-5 cursor-pointer font-bold text-lg select-none">
                {f.q}
                <span className="ml-4 shrink-0 group-open:-rotate-180 text-[#0000cc] bg-[#eef4fb] p-1.5 rounded-full">
                  <ChevronDown size={18} />
                </span>
              </summary>
              <div className="px-5 pb-5 text-[#555555] leading-relaxed">{f.a}</div>
            </details>
          ))}
        </div>

        {/* Final CTA */}
        <div className="text-center mt-16">
          <h2 className="text-2xl font-bold mb-3">Start hiring remote talent today.</h2>
          <p className="text-[#555555] text-lg mb-6">Create your employer account and claim your free job post credits.</p>
          <Link href="/ats-login" className="hs-btn-green inline-flex items-center justify-center gap-2">
            Create Employer Account <ArrowRight size={18} />
          </Link>
        </div>
      </div>
    </div>
  );
}

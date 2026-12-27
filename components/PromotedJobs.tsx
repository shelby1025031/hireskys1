"use client";
import { useEffect, useState } from 'react';

// 🌟 WHATJOBS PROMOTED JOBS — reusable section (job detail, category, no-results)
// Homepage listing apna inline render use karta hai; ye component baqi jagah ke liye hai.
// Jobs kam pass hon toh utni hi dikhti hain — khaali box kabhi render nahi hota.
export default function PromotedJobs({
  query,
  count = 3,
  heading,
}: {
  query?: string;
  count?: number;
  heading?: string;
}) {
  const [jobs, setJobs] = useState<any[]>([]);

  useEffect(() => {
    let cancelled = false;
    const fetchPromoted = async () => {
      try {
        const params = new URLSearchParams();
        if (query) params.append('query', query);
        params.append('count', String(count));
        const res = await fetch(`/api/whatjobs?${params.toString()}`);
        const data = await res.json();
        if (!cancelled && data.jobs && data.jobs.length > 0) {
          setJobs(data.jobs.slice(0, count));
        }
      } catch (err) {
        console.error("Promoted job fetch error:", err);
      }
    };
    fetchPromoted();
    return () => { cancelled = true; };
  }, [query, count]);

  if (jobs.length === 0) return null;

  return (
    <div>
      {heading && (
        <h3 style={{ fontSize: 19, fontWeight: 700, marginBottom: 16 }}>{heading}</h3>
      )}
      {jobs.map((job, i) => (
        <div key={job.url || i} className="mb-7">
          <h3>
            <a href={job.url} target="_blank" rel="sponsored nofollow" className="hs-job-title">
              {job.title}
            </a>
          </h3>
          <div className="text-sm">
            <span className="hs-company">{job.company ? job.company : 'Premium Partner'}</span>
            {' – '}
            <span className="hs-location">{job.location || 'Remote'}</span>
            {' '}
            <span className="hs-meta">Promoted</span>
          </div>
          {job.salary &&
            job.salary !== '0.000000 - 0.000000' &&
            job.salary !== '0.000000' && (
              <div className="hs-salary text-sm">
                {String(job.salary).replace(/\.000000/g, '').replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
              </div>
            )}
          <div className="text-sm">
            Priority Listing{' · '}
            <a href={job.url} target="_blank" rel="sponsored nofollow" className="hs-link">Apply Now</a>
          </div>
        </div>
      ))}
    </div>
  );
}

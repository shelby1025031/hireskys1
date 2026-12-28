import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Layoff-Proof CV parsing uses unpdf (no native deps, bundled normally).
  // pdf-parse was removed 28 Dec 2026: its native canvas chain crashed the
  // submit route at import time on Vercel.
  images: {
    unoptimized: true, // 🔥 BAS YEH 1 LINE ADD KARNI HAI (Vercel limit fix)
    remotePatterns: [
      // 1. Supabase Storage
      {
        protocol: 'https',
        hostname: '*.supabase.co',
      },
      // 2. Logo Wine
      {
        protocol: 'https',
        hostname: 'download.logo.wine',
      },
      // 3. Logo Dev
      {
        protocol: 'https',
        hostname: 'img.logo.dev',
      },
      // 4. Flag CDN
      {
        protocol: 'https',
        hostname: 'flagcdn.com',
      },
      // 5. Universal Fix
      {
        protocol: 'https',
        hostname: '**',
      },
    ],
  },
  // ATS ab isi site ke andar /ats par rehta hai — ats.hireskys.com
  // subdomain par koi redirect nahi (subdomain band hai).
  async redirects() {
    return [
      // Success Stories page removed 28 Dec 2026 — permanent redirect, never 404
      { source: '/success-stories', destination: '/', permanent: true },
    ];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
        ],
      },
    ];
  },
};

export default nextConfig;

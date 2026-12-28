import type { Metadata } from "next";

// 🌟 ULTIMATE METADATA CONFIGURATION
export const metadata: Metadata = {
  // 1. Basic Identity
  title: "Remote Salary Guide 2027: Median Disclosed Pay by Category and Title",
  description: "Median disclosed remote salaries measured from 15,878 live HireSkys listings on Dec 20, 2026: $140,000 overall median across 3,061 clean USD annual ranges, by category, title and seniority.",
  applicationName: "HireSkys",
  
  // 2. Authors & Ownership (Google Authority)
  authors: [{ name: "Muhammad Talha", url: "https://www.hireskys.com/author/muhammad-talha" }],
  creator: "HireSkys",
  publisher: "HireSkys",
  category: "career", // Batata hai ke ye page kis category ka hai

  // 3. Keywords (LSI Rich - Semantic Search ke liye)
  keywords: [
    "Remote Salary Guide 2027",
    "React Developer Salary",
    "Python Engineer Pay",
    "UI/UX Remote Rates",
    "US vs Global Remote Salary",
    "HireSkys Benchmark",
    "Tech Salary Trends",
    "Remote Work Compensation",
    "Software Engineer Salary",
    "Freelance Hourly Rates 2027",
    "Marketing Salary Remote"
  ],

  // 4. Canonical (Duplicate Content Protection)
  alternates: {
    canonical: "https://www.hireskys.com/salary-guide",
  },

  // 5. Robots (Crawler Instructions - "Indexing On")
  robots: {
    index: true,
    follow: true,
    nocache: false,
    googleBot: {
      index: true,
      follow: true,
      noimageindex: false,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },

  // 6. Open Graph (Facebook/LinkedIn/WhatsApp Preview)
  openGraph: {
    title: "Remote Salary Guide 2027 | HireSkys",
    description: "Median disclosed remote salaries by category and title, measured from 15,878 live listings. Every figure states its sample size.",
    url: "https://www.hireskys.com/salary-guide",
    siteName: "HireSkys",
    locale: "en_US",
    type: "website",
    images: [{
      url: "https://www.hireskys.com/og-salary.png", // ⚠️ Ye image zaroor banana public folder me
      width: 1200,
      height: 630,
      alt: "2027 Remote Salary Benchmark - HireSkys",
    }],
  },

  // 7. Twitter Card (X Optimization)
  twitter: {
    card: "summary_large_image",
    title: "Remote Salary Benchmark 2027",
    description: "Median disclosed remote pay by category, title and seniority, measured Dec 20, 2026.",
    creator: "@HireSkys", // Apna handle lagana
    site: "@HireSkys",
    images: ["https://www.hireskys.com/og-salary.png"],
  },
};

export default function SalaryLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  
  // 🧠 SCHEMA: BREADCRUMBS (Search Hierarchy ke liye)
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      {
        "@type": "ListItem",
        "position": 1,
        "name": "Home",
        "item": "https://www.hireskys.com"
      },
      {
        "@type": "ListItem",
        "position": 2,
        "name": "Salary Guide",
        "item": "https://www.hireskys.com/salary-guide"
      }
    ]
  };

  return (
    <>
      {/* 💉 Schema Injection */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
      {children}
    </>
  );

}

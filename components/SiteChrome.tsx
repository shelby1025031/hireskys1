"use client";
import { useEffect, useState } from 'react';
import AtsFooter from '@/components/AtsFooter';

// Ek hi chrome SSR source mein: server hamesha main site wala hissa bhejta
// hai, taake crawler ko duplicate footer na dikhe. ats.hireskys.com par
// hydration ke baad footer AtsFooter se badal jata hai aur mainOnly hisse
// (ads, feedback) hat jate hain. headers() root layout mein istemal nahi
// kiya gaya kyunke us se poori site dynamic ho jati aur ISR/static cache
// toot jata.
export default function SiteChrome({
  children,
  mainOnly = false,
}: {
  children: React.ReactNode;
  mainOnly?: boolean;
}) {
  const [isAtsHost, setIsAtsHost] = useState(false);

  useEffect(() => {
    if (window.location.hostname === 'ats.hireskys.com') {
      setIsAtsHost(true);
    }
  }, []);

  if (isAtsHost) {
    return mainOnly ? null : <AtsFooter />;
  }
  return <>{children}</>;
}

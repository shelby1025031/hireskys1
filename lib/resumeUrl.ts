import { supabase } from '@/lib/supabaseClient';

// Resume private hai (Rasta A, 27 Dec 2026): DB mein file PATH store hota hai,
// public URL nahi. Purani rows mein full public URL ho sakta hai — helper
// dono se path nikaal leta hai taake migration se pehle bhi kaam chale.
export function resumePathFromStored(stored: string | null | undefined): string | null {
  if (!stored) return null;
  const marker = '/storage/v1/object/public/resumes/';
  const idx = stored.indexOf(marker);
  if (idx >= 0) return decodeURIComponent(stored.slice(idx + marker.length));
  const avatarsMarker = '/storage/v1/object/public/avatars/';
  const aIdx = stored.indexOf(avatarsMarker);
  if (aIdx >= 0) return decodeURIComponent(stored.slice(aIdx + avatarsMarker.length));
  if (/^https?:\/\//i.test(stored)) return null; // external link, signed nahi ban sakta
  return stored; // pehle se path hai
}

// Employer/owner ke liye 1 ghante ka signed URL. Policy ijazat na de to null.
export async function getResumeSignedUrl(
  stored: string | null | undefined,
  expiresInSeconds = 3600
): Promise<string | null> {
  const path = resumePathFromStored(stored);
  if (!path) return stored && /^https?:\/\//i.test(stored) ? stored : null;
  const { data, error } = await supabase.storage
    .from('resumes')
    .createSignedUrl(path, expiresInSeconds);
  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}

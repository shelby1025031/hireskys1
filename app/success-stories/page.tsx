import { permanentRedirect } from 'next/navigation';

// Success Stories page removed on 28 Dec 2026 (unverifiable testimonials).
// Permanent redirect to the homepage so the URL never returns 404.
// next.config.ts also declares this redirect; this file keeps the route
// safe until the file itself is deleted from the repository.
export default function SuccessStoriesRemoved() {
  permanentRedirect('/');
}

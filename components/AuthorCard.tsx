import Image from 'next/image';
import Link from 'next/link';
import { AUTHOR } from '@/lib/author';

// Author bio card shown under every blog guide (Batch 6, 28 Dec 2026).
// Plain, designed card in the site style — no placeholder image: the photo
// is the real /founder.png already used on /about.
export default function AuthorCard() {
  return (
    <section
      aria-label="About the author"
      className="flex gap-4 items-start border border-[#dddddd] p-5 mt-10"
    >
      <Image
        src={AUTHOR.image}
        alt={AUTHOR.name}
        width={72}
        height={72}
        className="rounded-full object-cover shrink-0"
        style={{ width: 72, height: 72 }}
      />
      <div>
        <p className="hs-meta text-sm mb-1">Written by</p>
        <p className="font-bold">
          <Link href={AUTHOR.path} className="hs-link">
            {AUTHOR.name}
          </Link>{' '}
          <span className="hs-meta font-normal">· {AUTHOR.role}</span>
        </p>
        <p className="text-sm mt-2" style={{ color: '#555555' }}>
          {AUTHOR.bio}
        </p>
        <p className="text-sm mt-3 flex flex-wrap gap-x-4 gap-y-1">
          <Link href={AUTHOR.path} className="hs-link">
            All guides by {AUTHOR.name.split(' ')[0]}
          </Link>
          <a
            href={AUTHOR.sameAs[0]}
            target="_blank"
            rel="noopener noreferrer"
            className="hs-link"
          >
            LinkedIn
          </a>
          <Link href="/methodology" className="hs-link">
            How our data is collected
          </Link>
        </p>
      </div>
    </section>
  );
}

'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabaseClient';
import {
  AlertCircle,
  AlertTriangle,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  Clock,
  GraduationCap,
  Loader2,
  Lock,
  PlayCircle,
  RefreshCw,
  Send,
  TrendingUp,
  XCircle,
} from 'lucide-react';

const ADMIN_EMAIL = 'mtalha1025031@gmail.com';

/**
 * The report is produced by the analysis engine as a structured object.
 * Known sections are rendered explicitly; any extra keys are rendered by
 * the generic readable renderer below so nothing is hidden from review.
 */
interface ReportData {
  [key: string]: unknown;
}

interface LayoffRequest {
  id: string;
  email: string;
  name: string | null;
  field: string | null;
  category: string | null;
  score: number | null;
  status: string;
  created_at: string;
  cv_path: string | null;
  cv_text: string | null;
  report: ReportData | null;
  final_report: ReportData | null;
  prepared_at: string | null;
  attempts: number | null;
  reject_reason: string | null;
  error: string | null;
}

type PageState = 'checking' | 'signed-out' | 'wrong-account' | 'ready';
type ReviewAction = 'approve' | 'reject';

interface Banner {
  type: 'success' | 'error';
  message: string;
}

const PENDING_STATUSES = [
  'report_ready',
  'pending_review',
  'pending',
  'awaiting_review',
  'ready_for_review',
];
const SENT_STATUSES = ['sent', 'approved', 'delivered'];
const REJECTED_STATUSES = ['rejected'];

/* ------------------------------------------------------------------ */
/* Report extraction helpers (defensive: shapes may evolve)            */
/* ------------------------------------------------------------------ */

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function firstString(
  report: ReportData | null,
  keys: string[],
): string | null {
  if (!report) return null;
  for (const key of keys) {
    const value = report[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return null;
}

function firstList(report: ReportData | null, keys: string[]): unknown[] {
  if (!report) return [];
  for (const key of keys) {
    const value = report[key];
    if (Array.isArray(value) && value.length > 0) return value;
  }
  return [];
}

function pickString(
  record: Record<string, unknown>,
  keys: string[],
): string | null {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
    if (typeof value === 'number' && Number.isFinite(value)) {
      return String(value);
    }
  }
  return null;
}

/** One readable line for a list item, whatever shape the engine used. */
function itemToText(item: unknown): string {
  if (typeof item === 'string') return item;
  if (typeof item === 'number' || typeof item === 'boolean') {
    return String(item);
  }
  const record = asRecord(item);
  if (!record) return '';

  const title = pickString(record, [
    'title',
    'name',
    'skill',
    'label',
    'headline',
    'step',
    'action',
  ]);
  const detail = pickString(record, [
    'detail',
    'description',
    'reason',
    'note',
    'summary',
    'why',
  ]);
  const meta = [
    pickString(record, ['company']),
    pickString(record, ['location']),
    pickString(record, ['salary']),
    pickString(record, ['channel']),
    pickString(record, ['timeframe', 'when', 'duration']),
  ].filter(Boolean);

  const parts: string[] = [];
  if (title) parts.push(title);
  if (meta.length > 0) parts.push(`(${meta.join(' · ')})`);
  if (detail && detail !== title) parts.push(`— ${detail}`);
  if (parts.length > 0) return parts.join(' ');

  // Fallback: join every primitive value so nothing is silently dropped.
  return Object.values(record)
    .filter(
      (value): value is string | number =>
        typeof value === 'string' || typeof value === 'number',
    )
    .join(' · ');
}

function humanizeKey(key: string): string {
  const spaced = key
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .trim();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}


/** Exact http(s) URL stored on a report item (video, job, …), if any. */
function itemUrl(item: unknown): string | null {
  const record = asRecord(item);
  if (!record) return null;
  const url = pickString(record, ['url', 'link', 'href']);
  return url && /^https?:\/\//i.test(url) ? url : null;
}

const LINK_CLASSES =
  'font-semibold text-indigo-600 underline decoration-indigo-300 underline-offset-2 transition hover:text-indigo-500 dark:text-indigo-400 dark:decoration-indigo-700 dark:hover:text-indigo-300';

/** Render text with any URLs inside it as clickable links (new tab). */
function LinkifiedText({ text }: { text: string }) {
  const parts = text.split(/(https?:\/\/[^\s<>"']+)/g);
  return (
    <>
      {parts.map((part, index) => {
        if (!/^https?:\/\//i.test(part)) return <span key={index}>{part}</span>;
        // Keep trailing sentence punctuation outside the link.
        const match = part.match(/^(.*?)([.,;:!?)]*)$/);
        const url = match ? match[1] : part;
        const trailing = match ? match[2] : '';
        return (
          <span key={index}>
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className={`${LINK_CLASSES} break-all`}
            >
              {url}
            </a>
            {trailing}
          </span>
        );
      })}
    </>
  );
}

type SummaryVariant = 'default' | 'video' | 'job' | 'course';

/**
 * One report list item with its exact link visible: title is a clickable
 * link to the stored URL and the URL itself is shown underneath in a
 * small line so it can be checked and copied during review.
 */
function ItemContent({
  item,
  variant = 'default',
}: {
  item: unknown;
  variant?: SummaryVariant;
}) {
  if (typeof item === 'string') return <LinkifiedText text={item} />;
  const record = asRecord(item);
  if (!record) return <>{itemToText(item)}</>;

  const url = itemUrl(item);
  const title = pickString(record, [
    'title',
    'name',
    'skill',
    'label',
    'headline',
    'step',
    'action',
  ]);
  const meta =
    variant === 'video'
      ? [pickString(record, ['channel']), pickString(record, ['skill'])]
      : variant === 'course'
        ? [
            pickString(record, ['instructor'])
              ? `by ${pickString(record, ['instructor'])}`
              : null,
            pickString(record, ['skill']),
          ]
        : variant === 'job'
        ? [
            pickString(record, ['company']),
            pickString(record, ['location']),
            pickString(record, ['salaryRange', 'salary']),
            pickString(record, ['datePosted'])
              ? `posted ${String(record.datePosted).slice(0, 10)}`
              : null,
          ]
        : [
            pickString(record, ['window']),
            pickString(record, ['company']),
            pickString(record, ['location']),
            pickString(record, ['channel']),
            pickString(record, ['timeframe', 'when', 'duration']),
          ];
  const metaText = meta.filter(Boolean).join(' · ');
  const detailKeys =
    variant === 'video' || variant === 'course'
      ? ['why', 'detail', 'description']
      : variant === 'job'
        ? ['whyYou', 'why', 'detail', 'description']
        : [
            'evidence',
            'demand',
            'whyItMatters',
            'whyYou',
            'detail',
            'description',
            'why',
            'reason',
            'note',
            'summary',
          ];
  const details = detailKeys
    .map((key) => pickString(record, [key]))
    .filter((value): value is string => Boolean(value) && value !== title)
    .filter((value, index, all) => all.indexOf(value) === index);

  if (!title && !url && details.length === 0) return <>{itemToText(item)}</>;

  return (
    <>
      {title &&
        (url ? (
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className={LINK_CLASSES}
          >
            {title}
          </a>
        ) : (
          <span className="font-semibold text-slate-800 dark:text-slate-200">
            {title}
          </span>
        ))}
      {metaText && (
        <span className="text-slate-500 dark:text-slate-400">
          {title ? ` (${metaText})` : metaText}
        </span>
      )}
      {details.map((detail, index) => (
        <span key={index} className="block">
          <LinkifiedText text={detail} />
        </span>
      ))}
      {url && (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-0.5 block break-all font-mono text-xs text-indigo-600 underline decoration-indigo-300 underline-offset-2 transition hover:text-indigo-500 dark:text-indigo-400 dark:decoration-indigo-700 dark:hover:text-indigo-300"
        >
          {url}
        </a>
      )}
      {(() => {
        const courseUrl = pickString(record, ['courseUrl']);
        return courseUrl && /^https?:\/\//i.test(courseUrl) ? (
          <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
            Course page:{' '}
            <a
              href={courseUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="break-all font-mono text-indigo-600 underline decoration-indigo-300 underline-offset-2 transition hover:text-indigo-500 dark:text-indigo-400 dark:decoration-indigo-700 dark:hover:text-indigo-300"
            >
              {courseUrl}
            </a>
          </span>
        ) : null;
      })()}
    </>
  );
}

function isEmptyValue(value: unknown): boolean {
  if (value === null || value === undefined || value === '') return true;
  if (Array.isArray(value)) return value.length === 0;
  const record = asRecord(value);
  if (record) return Object.keys(record).length === 0;
  return false;
}

/** Generic readable renderer for any report value — never raw JSON. */
function ReportValue({ value }: { value: unknown }) {
  if (typeof value === 'string') {
    return (
      <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700 dark:text-slate-300">
        <LinkifiedText text={value} />
      </p>
    );
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return (
      <p className="text-sm text-slate-700 dark:text-slate-300">
        {String(value)}
      </p>
    );
  }
  if (Array.isArray(value)) {
    const items = value.filter(
      (item) => itemToText(item) || itemUrl(item),
    );
    if (items.length === 0) return null;
    return (
      <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
        {items.map((item, index) => (
          <li key={index}>
            <ItemContent item={item} />
          </li>
        ))}
      </ul>
    );
  }
  const record = asRecord(value);
  if (record) {
    const entries = Object.entries(record).filter(
      ([, entryValue]) => !isEmptyValue(entryValue),
    );
    if (entries.length === 0) return null;
    return (
      <dl className="space-y-3">
        {entries.map(([key, entryValue]) => (
          <div key={key}>
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              {humanizeKey(key)}
            </dt>
            <dd className="mt-1">
              {(key === 'url' || key === 'link' || key === 'href') &&
              typeof entryValue === 'string' &&
              /^https?:\/\//i.test(entryValue.trim()) ? (
                <a
                  href={entryValue.trim()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block break-all font-mono text-xs text-indigo-600 underline decoration-indigo-300 underline-offset-2 transition hover:text-indigo-500 dark:text-indigo-400 dark:decoration-indigo-700 dark:hover:text-indigo-300"
                >
                  {entryValue.trim()}
                </a>
              ) : (
                <ReportValue value={entryValue} />
              )}
            </dd>
          </div>
        ))}
      </dl>
    );
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Small presentational helpers                                        */
/* ------------------------------------------------------------------ */

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

function StatusBadge({ status }: { status: string }) {
  const normalized = status.toLowerCase();
  let classes =
    'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300';
  if (PENDING_STATUSES.includes(normalized)) {
    classes =
      'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300';
  } else if (SENT_STATUSES.includes(normalized)) {
    classes =
      'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300';
  } else if (REJECTED_STATUSES.includes(normalized)) {
    classes = 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300';
  }
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-semibold ${classes}`}
    >
      {humanizeKey(status)}
    </span>
  );
}

function SummarySection({
  icon,
  title,
  items,
  variant = 'default',
}: {
  icon: React.ReactNode;
  title: string;
  items: unknown[];
  variant?: SummaryVariant;
}) {
  const visible = items.filter((item) => itemToText(item) || itemUrl(item));
  if (visible.length === 0) return null;
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900">
      <h4 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
        {icon}
        {title}
      </h4>
      <ul className="mt-2 list-disc space-y-2.5 pl-5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
        {visible.map((item, index) => (
          <li key={index}>
            <ItemContent item={item} variant={variant} />
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function LayoffProofAdminPage() {
  const [pageState, setPageState] = useState<PageState>('checking');
  const [signedInEmail, setSignedInEmail] = useState('');
  const [accessToken, setAccessToken] = useState('');
  const [requests, setRequests] = useState<LayoffRequest[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [banner, setBanner] = useState<Banner | null>(null);
  const [confirming, setConfirming] = useState<{
    id: string;
    action: ReviewAction;
  } | null>(null);
  const [actingId, setActingId] = useState<string | null>(null);

  const loadRequests = useCallback(async (token: string) => {
    setIsLoading(true);
    setLoadError('');
    try {
      const response = await fetch('/api/layoff-proof/admin', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) {
        let serverMessage = '';
        try {
          const data: unknown = await response.json();
          const record = asRecord(data);
          if (record && typeof record.error === 'string') {
            serverMessage = record.error;
          }
        } catch {
          // Non-JSON error response; use the generic message below.
        }
        throw new Error(
          serverMessage ||
            'Could not load the review queue. Please refresh and try again.',
        );
      }
      const data: unknown = await response.json();
      const record = asRecord(data);
      const list =
        record && Array.isArray(record.requests) ? record.requests : [];
      setRequests(list as LayoffRequest[]);
    } catch (error) {
      setLoadError(
        error instanceof Error && error.message
          ? error.message
          : 'Could not load the review queue. Please refresh and try again.',
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function checkSession() {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (cancelled) return;

      if (!session) {
        setPageState('signed-out');
        return;
      }
      const email = session.user.email ?? '';
      setSignedInEmail(email);
      if (email.toLowerCase() !== ADMIN_EMAIL) {
        setPageState('wrong-account');
        return;
      }
      setAccessToken(session.access_token);
      setPageState('ready');
      void loadRequests(session.access_token);
    }

    void checkSession();
    return () => {
      cancelled = true;
    };
  }, [loadRequests]);

  async function handleAction(request: LayoffRequest, action: ReviewAction) {
    if (actingId) return;
    setActingId(request.id);
    setBanner(null);
    try {
      const response = await fetch('/api/layoff-proof/admin', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ id: request.id, action }),
      });
      if (!response.ok) {
        let serverMessage = '';
        try {
          const data: unknown = await response.json();
          const record = asRecord(data);
          if (record && typeof record.error === 'string') {
            serverMessage = record.error;
          }
        } catch {
          // Non-JSON error response; use the generic message below.
        }
        throw new Error(
          serverMessage ||
            (action === 'approve'
              ? 'Could not approve this report. Nothing was sent — please try again.'
              : 'Could not reject this request. Please try again.'),
        );
      }

      // Prefer the server's updated status when it returns one.
      let nextStatus = action === 'approve' ? 'sent' : 'rejected';
      try {
        const data: unknown = await response.json();
        const record = asRecord(data);
        const updated = record ? asRecord(record.request) : null;
        const serverStatus =
          (updated && typeof updated.status === 'string'
            ? updated.status
            : null) ??
          (record && typeof record.status === 'string'
            ? record.status
            : null);
        if (serverStatus) nextStatus = serverStatus;
      } catch {
        // Empty/non-JSON success body is fine; local status stands.
      }

      setRequests((prev) =>
        prev.map((item) =>
          item.id === request.id ? { ...item, status: nextStatus } : item,
        ),
      );
      setConfirming(null);
      setBanner({
        type: 'success',
        message:
          action === 'approve'
            ? `Report approved and sent to ${request.email}.`
            : `Request from ${request.email} rejected. No report was sent.`,
      });
    } catch (error) {
      setBanner({
        type: 'error',
        message:
          error instanceof Error && error.message
            ? error.message
            : 'Something went wrong. Please try again.',
      });
    } finally {
      setActingId(null);
    }
  }

  if (pageState === 'checking') {
    return (
      <main className="mx-auto flex min-h-[50vh] w-full max-w-4xl items-center justify-center px-4 py-16">
        <p className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
          <Loader2 className="h-5 w-5 animate-spin" />
          Checking your session…
        </p>
      </main>
    );
  }

  if (pageState === 'signed-out' || pageState === 'wrong-account') {
    return (
      <main className="mx-auto w-full max-w-xl px-4 py-16">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm dark:border-slate-800 dark:bg-slate-950">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-indigo-100 dark:bg-indigo-950/60">
            <Lock className="h-7 w-7 text-indigo-600 dark:text-indigo-400" />
          </div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            Admin access only
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {pageState === 'signed-out'
              ? 'You need to be signed in with the admin account to review Layoff-Proof Career Check reports.'
              : `You are signed in as ${signedInEmail}, which does not have access to this page. Please sign in with the admin account.`}
          </p>
          <Link
            href="/login"
            className="mt-6 inline-block rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-indigo-500"
          >
            Go to login
          </Link>
        </div>
      </main>
    );
  }

  const pending = requests.filter((request) =>
    PENDING_STATUSES.includes(request.status.toLowerCase()),
  );
  const sent = requests.filter((request) =>
    SENT_STATUSES.includes(request.status.toLowerCase()),
  );
  const rejected = requests.filter((request) =>
    REJECTED_STATUSES.includes(request.status.toLowerCase()),
  );
  const other = requests.filter((request) => {
    const status = request.status.toLowerCase();
    return (
      !PENDING_STATUSES.includes(status) &&
      !SENT_STATUSES.includes(status) &&
      !REJECTED_STATUSES.includes(status)
    );
  });

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10 sm:py-14">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
            Layoff-Proof Career Check — Review Queue
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Read each report carefully before approving. Approving sends the
            report to the requester by email; rejecting sends nothing.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadRequests(accessToken)}
          disabled={isLoading}
          className="flex shrink-0 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-indigo-400 hover:text-indigo-600 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-indigo-500 dark:hover:text-indigo-400"
        >
          <RefreshCw
            className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`}
          />
          Refresh
        </button>
      </div>

      <div className="mt-6 flex flex-wrap gap-2 text-sm">
        <span className="rounded-full bg-amber-100 px-3 py-1 font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
          {pending.length} pending review
        </span>
        <span className="rounded-full bg-emerald-100 px-3 py-1 font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
          {sent.length} sent
        </span>
        <span className="rounded-full bg-red-100 px-3 py-1 font-semibold text-red-800 dark:bg-red-950/60 dark:text-red-300">
          {rejected.length} rejected
        </span>
        {other.length > 0 && (
          <span className="rounded-full bg-slate-100 px-3 py-1 font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
            {other.length} other
          </span>
        )}
      </div>

      {banner && (
        <div
          role={banner.type === 'error' ? 'alert' : 'status'}
          className={`mt-6 flex items-start gap-3 rounded-2xl border p-4 ${
            banner.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 dark:border-emerald-900/60 dark:bg-emerald-950/40'
              : 'border-red-200 bg-red-50 dark:border-red-900/60 dark:bg-red-950/40'
          }`}
        >
          {banner.type === 'success' ? (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
          ) : (
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400" />
          )}
          <p
            className={`text-sm leading-relaxed ${
              banner.type === 'success'
                ? 'text-emerald-800 dark:text-emerald-200'
                : 'text-red-800 dark:text-red-200'
            }`}
          >
            {banner.message}
          </p>
        </div>
      )}

      {loadError && (
        <div
          role="alert"
          className="mt-6 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 dark:border-red-900/60 dark:bg-red-950/40"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400" />
          <div>
            <p className="text-sm font-semibold text-red-800 dark:text-red-200">
              Could not load requests
            </p>
            <p className="mt-1 text-sm leading-relaxed text-red-700 dark:text-red-300">
              {loadError}
            </p>
          </div>
        </div>
      )}

      {isLoading && requests.length === 0 ? (
        <p className="mt-10 flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
          <Loader2 className="h-5 w-5 animate-spin" />
          Loading requests…
        </p>
      ) : (
        <>
          <section className="mt-10">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Pending review
            </h2>
            {pending.length === 0 ? (
              <p className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
                Nothing waiting for review right now.
              </p>
            ) : (
              <div className="mt-4 space-y-6">
                {pending.map((request) => {
                  const report = request.final_report ?? request.report;
                  const verdict = firstString(report, [
                    'verdict',
                    'headline',
                    'summary',
                  ]);
                  const strengths = firstList(report, [
                    'strengths',
                    'topStrengths',
                  ]);
                  const gaps = firstList(report, [
                    'gaps',
                    'skillGaps',
                    'weaknesses',
                  ]);
                  const matchingJobs = firstList(report, [
                    'matchingJobs',
                    'jobs',
                    'recommendedJobs',
                  ]);
                  const videos = firstList(report, [
                    'videos',
                    'recommendedVideos',
                    'learningVideos',
                  ]);
                  const courses = firstList(report, [
                    'courses',
                    'recommendedCourses',
                  ]);
                  const reportEntries = report
                    ? Object.entries(report).filter(
                        ([, value]) => !isEmptyValue(value),
                      )
                    : [];
                  const isConfirmingApprove =
                    confirming?.id === request.id &&
                    confirming.action === 'approve';
                  const isConfirmingReject =
                    confirming?.id === request.id &&
                    confirming.action === 'reject';
                  const isActing = actingId === request.id;

                  return (
                    <article
                      key={request.id}
                      className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-950"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="break-all text-base font-bold text-slate-900 dark:text-white">
                            {request.email}
                          </h3>
                          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                            {[
                              request.name,
                              request.category ?? request.field,
                            ]
                              .filter(Boolean)
                              .join(' · ') || 'Field not provided'}
                          </p>
                        </div>
                        <StatusBadge status={request.status} />
                      </div>

                      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                        <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-900">
                          <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                            Score
                          </dt>
                          <dd className="mt-1 font-bold text-slate-900 dark:text-white">
                            {typeof request.score === 'number'
                              ? `${request.score}/100`
                              : '—'}
                          </dd>
                        </div>
                        <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-900">
                          <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                            Category
                          </dt>
                          <dd className="mt-1 font-medium text-slate-900 dark:text-white">
                            {request.category ?? request.field ?? '—'}
                          </dd>
                        </div>
                        <div className="col-span-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-900">
                          <dt className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                            <Clock className="h-3.5 w-3.5" />
                            Submitted
                          </dt>
                          <dd className="mt-1 font-medium text-slate-900 dark:text-white">
                            {formatDate(request.created_at)}
                          </dd>
                        </div>
                      </dl>

                      {request.cv_path && (
                        <p className="mt-3 break-all font-mono text-xs text-slate-400 dark:text-slate-500">
                          CV (private): {request.cv_path}
                          {request.prepared_at
                            ? ` · Report prepared ${formatDate(request.prepared_at)}`
                            : ''}
                          {typeof request.attempts === 'number' && request.attempts > 0
                            ? ` · Attempts ${request.attempts}`
                            : ''}
                        </p>
                      )}
                      {request.cv_text && (
                        <details className="group mt-3 rounded-2xl border border-slate-200 dark:border-slate-800">
                          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 p-4 text-sm font-semibold text-slate-800 dark:text-slate-200 [&::-webkit-details-marker]:hidden">
                            CV text (private, admin only)
                            <ChevronDown className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-open:rotate-180" />
                          </summary>
                          <pre className="max-h-96 overflow-auto whitespace-pre-wrap border-t border-slate-200 p-4 text-xs leading-relaxed text-slate-700 dark:border-slate-800 dark:text-slate-300">
                            {request.cv_text}
                          </pre>
                        </details>
                      )}

                      {request.error && (
                        <div
                          role="alert"
                          className="mt-4 flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                        >
                          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                          <span>{request.error}</span>
                        </div>
                      )}

                      {verdict && (
                        <div className="mt-5 rounded-2xl border border-indigo-200 bg-indigo-50 p-4 dark:border-indigo-900/60 dark:bg-indigo-950/40">
                          <h4 className="text-xs font-semibold uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
                            Verdict
                          </h4>
                          <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                            {verdict}
                          </p>
                        </div>
                      )}

                      {!request.final_report && (
                        <p className="mt-5 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
                          The final report has not been prepared yet. The
                          numbers below are the data pack only — approval
                          opens once the written report is ready.
                        </p>
                      )}

                      <div className="mt-4 grid gap-4 md:grid-cols-2">
                        <SummarySection
                          icon={
                            <TrendingUp className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                          }
                          title="Strengths"
                          items={strengths}
                        />
                        <SummarySection
                          icon={
                            <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                          }
                          title="Gaps"
                          items={gaps}
                        />
                        <SummarySection
                          icon={
                            <Briefcase className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                          }
                          title="Matching jobs"
                          items={matchingJobs}
                          variant="job"
                        />
                        <SummarySection
                          icon={
                            <PlayCircle className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                          }
                          title="Videos"
                          items={videos}
                          variant="video"
                        />
                        {courses.length > 0 && (
                          <SummarySection
                            icon={
                              <GraduationCap className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                            }
                            title="Courses (affiliate links)"
                            items={courses}
                            variant="course"
                          />
                        )}
                      </div>

                      {reportEntries.length > 0 && (
                        <details className="group mt-4 rounded-2xl border border-slate-200 dark:border-slate-800">
                          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 p-4 text-sm font-semibold text-slate-800 dark:text-slate-200 [&::-webkit-details-marker]:hidden">
                            Full report preview
                            <ChevronDown className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-open:rotate-180" />
                          </summary>
                          <div className="space-y-5 border-t border-slate-200 p-4 dark:border-slate-800">
                            {reportEntries.map(([key, value]) => (
                              <section key={key}>
                                <h4 className="mb-2 text-sm font-bold text-slate-900 dark:text-white">
                                  {humanizeKey(key)}
                                </h4>
                                <ReportValue value={value} />
                              </section>
                            ))}
                          </div>
                        </details>
                      )}

                      {isConfirmingApprove || isConfirmingReject ? (
                        <div
                          role="alertdialog"
                          aria-label={
                            isConfirmingApprove
                              ? 'Confirm approval'
                              : 'Confirm rejection'
                          }
                          className={`mt-5 rounded-2xl border p-4 ${
                            isConfirmingApprove
                              ? 'border-indigo-200 bg-indigo-50 dark:border-indigo-900/60 dark:bg-indigo-950/40'
                              : 'border-red-200 bg-red-50 dark:border-red-900/60 dark:bg-red-950/40'
                          }`}
                        >
                          <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                            {isConfirmingApprove
                              ? `Approve this report and email it to ${request.email} now?`
                              : `Reject the request from ${request.email}? No report will be sent.`}
                          </p>
                          <div className="mt-3 flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={isActing}
                              onClick={() =>
                                void handleAction(
                                  request,
                                  isConfirmingApprove
                                    ? 'approve'
                                    : 'reject',
                                )
                              }
                              className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-70 ${
                                isConfirmingApprove
                                  ? 'bg-indigo-600 hover:bg-indigo-500'
                                  : 'bg-red-600 hover:bg-red-500'
                              }`}
                            >
                              {isActing ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : isConfirmingApprove ? (
                                <Send className="h-4 w-4" />
                              ) : (
                                <XCircle className="h-4 w-4" />
                              )}
                              {isActing
                                ? 'Working…'
                                : isConfirmingApprove
                                  ? 'Yes, approve and send'
                                  : 'Yes, reject'}
                            </button>
                            <button
                              type="button"
                              disabled={isActing}
                              onClick={() => setConfirming(null)}
                              className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-slate-400 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="mt-5 flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={actingId !== null || !request.final_report}
                            onClick={() =>
                              setConfirming({
                                id: request.id,
                                action: 'approve',
                              })
                            }
                            className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            <Send className="h-4 w-4" />
                            Approve and send
                          </button>
                          <button
                            type="button"
                            disabled={actingId !== null}
                            onClick={() =>
                              setConfirming({
                                id: request.id,
                                action: 'reject',
                              })
                            }
                            className="flex items-center gap-2 rounded-xl border border-red-300 bg-white px-5 py-2.5 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-red-900 dark:bg-slate-900 dark:text-red-400 dark:hover:bg-red-950/40"
                          >
                            <XCircle className="h-4 w-4" />
                            Reject
                          </button>
                          {!report && (
                            <p className="w-full text-xs text-slate-500 dark:text-slate-400">
                              Approval is disabled until a report exists for
                              this request.
                            </p>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {other.length > 0 && (
            <section className="mt-10">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Other / needs attention
              </h2>
              <ul className="mt-4 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950">
                {other.map((request) => (
                  <li key={request.id} className="p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="break-all text-sm font-semibold text-slate-900 dark:text-white">
                        {request.email}
                      </span>
                      <StatusBadge status={request.status} />
                    </div>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {[
                        request.category ?? request.field,
                        typeof request.score === 'number'
                          ? `Score ${request.score}/100`
                          : null,
                        formatDate(request.created_at),
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                    {request.error && (
                      <p className="mt-2 text-sm text-red-600 dark:text-red-400">
                        {request.error}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="mt-10">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Sent
            </h2>
            {sent.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
                No reports sent yet.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950">
                {sent.map((request) => (
                  <li
                    key={request.id}
                    className="flex flex-wrap items-center justify-between gap-2 p-4"
                  >
                    <div className="min-w-0">
                      <p className="break-all text-sm font-semibold text-slate-900 dark:text-white">
                        {request.email}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {[
                          request.category ?? request.field,
                          typeof request.score === 'number'
                            ? `Score ${request.score}/100`
                            : null,
                          formatDate(request.created_at),
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                    <StatusBadge status={request.status} />
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="mt-10">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Rejected
            </h2>
            {rejected.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
                No rejected requests.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950">
                {rejected.map((request) => (
                  <li
                    key={request.id}
                    className="flex flex-wrap items-center justify-between gap-2 p-4"
                  >
                    <div className="min-w-0">
                      <p className="break-all text-sm font-semibold text-slate-900 dark:text-white">
                        {request.email}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {[
                          request.category ?? request.field,
                          typeof request.score === 'number'
                            ? `Score ${request.score}/100`
                            : null,
                          formatDate(request.created_at),
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                    <StatusBadge status={request.status} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </main>
  );
}

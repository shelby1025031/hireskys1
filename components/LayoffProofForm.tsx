'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Turnstile } from '@marsidev/react-turnstile';
import { supabase } from '@/lib/supabaseClient';
import {
  AlertCircle,
  Briefcase,
  CheckCircle2,
  FileText,
  Loader2,
  Mail,
  ShieldCheck,
  Upload,
  User,
  Users,
  X,
} from 'lucide-react';

const FIELD_CATEGORIES = [
  'Development',
  'Mobile App',
  'AI & Machine Learning',
  'Design & Creative',
  'Video & Animation',
  'Audio & Voice',
  'Writing & Translation',
  'Marketing & Sales',
  'Admin & Support',
  'Customer Service',
  'Finance & Accounting',
  'Legal & HR',
  'Education & Coaching',
  'Data Science & Analytics',
  'Engineering & Architecture',
  'Not sure',
] as const;

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_EXTENSIONS = ['.pdf', '.docx'];
const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type FormStatus = 'idle' | 'submitting' | 'success' | 'error';

interface SignedInUser {
  email: string;
  accessToken: string;
}

interface FieldErrors {
  email?: string;
  cv?: string;
  consentReport?: string;
  turnstile?: string;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function validateCvFile(file: File | null): string | undefined {
  if (!file) {
    return 'Please attach your CV as a PDF or DOCX file.';
  }
  const lowerName = file.name.toLowerCase();
  const hasAllowedExtension = ALLOWED_EXTENSIONS.some((ext) =>
    lowerName.endsWith(ext),
  );
  // Some browsers report an empty MIME type; the extension check still applies.
  const hasAllowedMime =
    file.type === '' || ALLOWED_MIME_TYPES.includes(file.type);
  if (!hasAllowedExtension || !hasAllowedMime) {
    return 'Only PDF or DOCX files are accepted. Please choose a different file.';
  }
  if (file.size === 0) {
    return 'That file appears to be empty. Please choose your CV again.';
  }
  if (file.size > MAX_FILE_BYTES) {
    return 'Your CV is larger than 5 MB. Please upload a smaller PDF or DOCX file.';
  }
  return undefined;
}

export default function LayoffProofForm() {
  const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [field, setField] = useState('');
  const [cvFile, setCvFile] = useState<File | null>(null);
  const [consentReport, setConsentReport] = useState(false);
  const [consentAlerts, setConsentAlerts] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState('');
  const [status, setStatus] = useState<FormStatus>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submittedEmail, setSubmittedEmail] = useState('');
  // undefined = session check still running (show a loading state so a
  // signed-in user never sees the name/email fields flash), null = guest.
  const [signedInUser, setSignedInUser] = useState<
    SignedInUser | null | undefined
  >(undefined);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const isSubmitting = status === 'submitting';

  // Same session pattern as the Navbar: getSession on mount, then listen.
  useEffect(() => {
    let cancelled = false;

    async function checkSession() {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (cancelled) return;
        setSignedInUser(
          session?.user?.email
            ? { email: session.user.email, accessToken: session.access_token }
            : null,
        );
      } catch {
        if (!cancelled) setSignedInUser(null);
      }
    }

    void checkSession();

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setSignedInUser(
          session?.user?.email
            ? { email: session.user.email, accessToken: session.access_token }
            : null,
        );
      },
    );

    return () => {
      cancelled = true;
      authListener?.subscription.unsubscribe();
    };
  }, []);

  function handleFileChange(file: File | null) {
    setCvFile(file);
    setFieldErrors((prev) => ({ ...prev, cv: validateCvFile(file) }));
    if (status === 'error') {
      setStatus('idle');
      setErrorMessage('');
    }
  }

  function clearFile() {
    setCvFile(null);
    setFieldErrors((prev) => ({ ...prev, cv: undefined }));
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  function resetForm() {
    setName('');
    setEmail('');
    setField('');
    setConsentReport(false);
    setConsentAlerts(false);
    setTurnstileToken('');
    setFieldErrors({});
    setErrorMessage('');
    setSubmittedEmail('');
    clearFile();
    setStatus('idle');
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;

    const trimmedEmail = email.trim();
    const errors: FieldErrors = {};

    // Signed-in users have no email field: the server takes the address
    // from their verified session, so there is nothing to validate here.
    if (!signedInUser) {
      if (!trimmedEmail) {
        errors.email = 'Please enter your email address.';
      } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
        errors.email = 'Please enter a valid email address.';
      }
    }

    errors.cv = validateCvFile(cvFile);

    if (!consentReport) {
      errors.consentReport =
        'Please confirm that we may email your report to you.';
    }

    if (turnstileSiteKey && !turnstileToken) {
      errors.turnstile = 'Please complete the verification check below.';
    }

    setFieldErrors(errors);
    if (Object.values(errors).some(Boolean)) {
      setStatus('idle');
      setErrorMessage('');
      return;
    }

    const formData = new FormData();
    if (!signedInUser) {
      formData.append('name', name.trim());
      formData.append('email', trimmedEmail);
    }
    formData.append('field', field);
    formData.append('consentReport', String(consentReport));
    formData.append('consentAlerts', String(consentAlerts));
    formData.append('turnstileToken', turnstileToken);
    if (cvFile) {
      formData.append('cv', cvFile);
    }

    setStatus('submitting');
    setErrorMessage('');

    try {
      const response = await fetch('/api/layoff-proof/submit', {
        method: 'POST',
        body: formData,
        // Signed-in: the server verifies this token and uses the account
        // email. Guest: no header, the typed email is used as before.
        headers: signedInUser
          ? { Authorization: `Bearer ${signedInUser.accessToken}` }
          : undefined,
      });

      let responseData: Record<string, unknown> | null = null;
      try {
        const data: unknown = await response.json();
        if (data && typeof data === 'object') {
          responseData = data as Record<string, unknown>;
        }
      } catch {
        // Non-JSON response; handled by the status check below.
      }

      if (!response.ok) {
        const serverMessage =
          responseData && typeof responseData.error === 'string'
            ? responseData.error
            : responseData && typeof responseData.message === 'string'
              ? responseData.message
              : '';
        throw new Error(
          serverMessage ||
            `Something went wrong while sending your CV (server error ${response.status}). Please try again in a few minutes. If it keeps happening, email contact@hireskys.com with reference LP-HTTP-${response.status}.`,
        );
      }

      // Show the address the server actually recorded for the report.
      setSubmittedEmail(
        responseData && typeof responseData.email === 'string'
          ? responseData.email
          : signedInUser
            ? signedInUser.email
            : trimmedEmail,
      );
      setStatus('success');
    } catch (error) {
      setStatus('error');
      setErrorMessage(
        error instanceof Error && error.message
          ? error.message
          : 'Something went wrong while sending your CV. Please check your connection and try again.',
      );
      // A Turnstile token is single-use; force a fresh check on retry.
      setTurnstileToken('');
    }
  }

  if (status === 'success') {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center shadow-sm dark:border-emerald-900/60 dark:bg-emerald-950/40 sm:p-8">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-900/60">
          <CheckCircle2 className="h-8 w-8 text-emerald-600 dark:text-emerald-400" />
        </div>
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
          Your CV is in.
        </h2>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-slate-600 dark:text-slate-300 sm:text-base">
          Your detailed roadmap will arrive at{' '}
          <span className="font-semibold text-slate-900 dark:text-white">
            {submittedEmail}
          </span>{' '}
          within 2 working hours. Check spam or promotions if you do not see it.
        </p>

        <div className="mx-auto mt-6 max-w-md rounded-2xl border border-slate-200 bg-white p-4 text-left dark:border-slate-700 dark:bg-slate-900">
          <div className="flex items-start gap-3">
            <Users className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600 dark:text-indigo-400" />
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                While you wait
              </p>
              <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Remote workers are sharing layoff experiences and career
                shifts in the HireSkys community.
              </p>
              <Link
                href="/community"
                className="mt-2 inline-block text-sm font-semibold text-indigo-600 hover:text-indigo-500 dark:text-indigo-400 dark:hover:text-indigo-300"
              >
                Visit the community
              </Link>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={resetForm}
          className="mt-6 text-sm font-medium text-slate-500 underline-offset-4 hover:text-slate-700 hover:underline dark:text-slate-400 dark:hover:text-slate-200"
        >
          Submit another CV
        </button>
      </div>
    );
  }

  if (signedInUser === undefined) {
    return (
      <div
        aria-busy="true"
        className="flex items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white p-10 shadow-sm dark:border-slate-800 dark:bg-slate-950"
      >
        <Loader2 className="h-5 w-5 animate-spin text-indigo-600 dark:text-indigo-400" />
        <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
          Checking your account…
        </p>
      </div>
    );
  }

  const inputClasses =
    'w-full rounded-xl border border-slate-300 bg-white px-4 py-3 pl-11 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-500';
  const labelClasses =
    'mb-1.5 block text-sm font-semibold text-slate-800 dark:text-slate-200';
  const errorClasses = 'mt-1.5 text-sm text-red-600 dark:text-red-400';

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-950 sm:p-8"
    >
      {status === 'error' && errorMessage && (
        <div
          role="alert"
          className="mb-6 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 dark:border-red-900/60 dark:bg-red-950/40"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400" />
          <div>
            <p className="text-sm font-semibold text-red-800 dark:text-red-200">
              We could not send your CV
            </p>
            <p className="mt-1 text-sm leading-relaxed text-red-700 dark:text-red-300">
              {errorMessage}
            </p>
          </div>
        </div>
      )}

      <div className="space-y-5">
        {signedInUser ? (
          <div className="flex items-start gap-3 rounded-2xl border border-indigo-200 bg-indigo-50 p-4 dark:border-indigo-900/60 dark:bg-indigo-950/40">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600 dark:text-indigo-400" />
            <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              You are signed in as{' '}
              <span className="font-semibold text-slate-900 dark:text-white">
                {signedInUser.email}
              </span>
              . Just upload your CV — your report will be emailed to this
              address after review.
            </p>
          </div>
        ) : (
          <>
        <div>
          <label htmlFor="layoff-proof-name" className={labelClasses}>
            Your name{' '}
            <span className="font-normal text-slate-400 dark:text-slate-500">
              (optional)
            </span>
          </label>
          <div className="relative">
            <User className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
            <input
              id="layoff-proof-name"
              type="text"
              autoComplete="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              disabled={isSubmitting}
              placeholder="e.g. Alex Rahman"
              className={inputClasses}
            />
          </div>
        </div>

        <div>
          <label htmlFor="layoff-proof-email" className={labelClasses}>
            Email address
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
            <input
              id="layoff-proof-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                if (fieldErrors.email) {
                  setFieldErrors((prev) => ({ ...prev, email: undefined }));
                }
              }}
              disabled={isSubmitting}
              placeholder="you@example.com"
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={
                fieldErrors.email ? 'layoff-proof-email-error' : undefined
              }
              className={inputClasses}
            />
          </div>
          {fieldErrors.email && (
            <p id="layoff-proof-email-error" role="alert" className={errorClasses}>
              {fieldErrors.email}
            </p>
          )}
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Your report is sent to this address, so please double-check it.
          </p>
        </div>
          </>
        )}

        <div>
          <label htmlFor="layoff-proof-field" className={labelClasses}>
            Your current field{' '}
            <span className="font-normal text-slate-400 dark:text-slate-500">
              (optional)
            </span>
          </label>
          <div className="relative">
            <Briefcase className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
            <select
              id="layoff-proof-field"
              value={field}
              onChange={(event) => setField(event.target.value)}
              disabled={isSubmitting}
              className={`${inputClasses} appearance-none pr-10`}
            >
              <option value="">Select your field</option>
              {FIELD_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <span className={labelClasses}>Your CV</span>
          <input
            ref={fileInputRef}
            id="layoff-proof-cv"
            type="file"
            accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            disabled={isSubmitting}
            onChange={(event) =>
              handleFileChange(event.target.files?.[0] ?? null)
            }
            aria-invalid={Boolean(fieldErrors.cv)}
            aria-describedby={
              fieldErrors.cv ? 'layoff-proof-cv-error' : undefined
            }
            className="sr-only"
          />
          {cvFile ? (
            <div className="flex items-center gap-3 rounded-2xl border border-indigo-200 bg-indigo-50 p-4 dark:border-indigo-900/60 dark:bg-indigo-950/40">
              <FileText className="h-6 w-6 shrink-0 text-indigo-600 dark:text-indigo-400" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                  {cvFile.name}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {formatFileSize(cvFile.size)}
                </p>
              </div>
              <button
                type="button"
                onClick={clearFile}
                disabled={isSubmitting}
                aria-label="Remove selected CV"
                className="shrink-0 rounded-full p-1.5 text-slate-500 transition hover:bg-white hover:text-slate-800 disabled:cursor-not-allowed disabled:opacity-60 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          ) : (
            <label
              htmlFor="layoff-proof-cv"
              className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center transition hover:border-indigo-400 hover:bg-indigo-50/60 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-indigo-500 dark:hover:bg-indigo-950/30 ${
                isSubmitting ? 'pointer-events-none opacity-60' : ''
              }`}
            >
              <Upload className="h-8 w-8 text-indigo-600 dark:text-indigo-400" />
              <span className="mt-3 text-sm font-semibold text-slate-800 dark:text-slate-200">
                Choose your CV file
              </span>
              <span className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                PDF or DOCX, up to 5 MB. A text-based file works best —
                scanned image PDFs cannot be read.
              </span>
            </label>
          )}
          {fieldErrors.cv && (
            <p id="layoff-proof-cv-error" role="alert" className={errorClasses}>
              {fieldErrors.cv}
            </p>
          )}
          <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-500 dark:text-indigo-400" />
            Your CV is stored privately and used only to prepare your report.
            It is never published or shared with employers.
          </p>
        </div>

        <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <label
              htmlFor="layoff-proof-consent-report"
              className="flex cursor-pointer items-start gap-3"
            >
              <input
                id="layoff-proof-consent-report"
                type="checkbox"
                checked={consentReport}
                onChange={(event) => {
                  setConsentReport(event.target.checked);
                  if (event.target.checked) {
                    setFieldErrors((prev) => ({
                      ...prev,
                      consentReport: undefined,
                    }));
                  }
                }}
                disabled={isSubmitting}
                aria-invalid={Boolean(fieldErrors.consentReport)}
                aria-describedby={
                  fieldErrors.consentReport
                    ? 'layoff-proof-consent-error'
                    : undefined
                }
                className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800"
              />
              <span className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                Email me my Layoff-Proof Career Check report
              </span>
            </label>
            {fieldErrors.consentReport && (
              <p
                id="layoff-proof-consent-error"
                role="alert"
                className={`${errorClasses} pl-7`}
              >
                {fieldErrors.consentReport}
              </p>
            )}
          </div>

          <label
            htmlFor="layoff-proof-consent-alerts"
            className="flex cursor-pointer items-start gap-3"
          >
            <input
              id="layoff-proof-consent-alerts"
              type="checkbox"
              checked={consentAlerts}
              onChange={(event) => setConsentAlerts(event.target.checked)}
              disabled={isSubmitting}
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800"
            />
            <span className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              Also email me relevant remote job alerts{' '}
              <span className="text-slate-400 dark:text-slate-500">
                (optional)
              </span>
            </span>
          </label>
        </div>

        {turnstileSiteKey && (
          <div>
            <Turnstile
              siteKey={turnstileSiteKey}
              onSuccess={(token) => {
                setTurnstileToken(token);
                setFieldErrors((prev) => ({ ...prev, turnstile: undefined }));
              }}
              onExpire={() => setTurnstileToken('')}
              onError={() => {
                setTurnstileToken('');
                setFieldErrors((prev) => ({
                  ...prev,
                  turnstile:
                    'The verification check could not load. Please refresh the page and try again.',
                }));
              }}
              options={{ theme: 'auto' }}
            />
            {fieldErrors.turnstile && (
              <p role="alert" className={errorClasses}>
                {fieldErrors.turnstile}
              </p>
            )}
          </div>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-70 dark:focus:ring-offset-slate-950"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" />
              Sending your CV…
            </>
          ) : (
            'Get my Layoff-Proof Career Check'
          )}
        </button>
      </div>
    </form>
  );
}

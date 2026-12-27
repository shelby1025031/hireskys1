'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabaseClient';

const REASONS = ['Spam', 'Scam or fraud', 'Misleading information', 'Harassment', 'Other'];

export default function ReportButton({ postId, commentId }: { postId?: string; commentId?: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState(REASONS[0]);
  const [detail, setDetail] = useState('');
  const [state, setState] = useState<'form' | 'login' | 'sending' | 'done' | 'error'>('form');

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  async function openModal() {
    setState('form');
    setDetail('');
    setReason(REASONS[0]);
    setOpen(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) setState('login');
  }

  async function submit() {
    setState('sending');
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setState('login'); return; }
    const fullReason = detail.trim() ? `${reason}: ${detail.trim()}` : reason;
    const { error } = await supabase.from('community_reports')
      .insert({ reporter_id: user.id, post_id: postId || null, comment_id: commentId || null, reason: fullReason });
    setState(error ? 'error' : 'done');
  }

  if (state === 'done' && !open) return <span className="hs-meta">Reported ✓</span>;

  return (
    <>
      <button onClick={openModal} className="hs-link">Report</button>
      {open && (
        <div
          onClick={() => setOpen(false)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}
          role="dialog" aria-modal="true" aria-label={commentId ? 'Report this comment' : 'Report this post'}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{ background: '#ffffff', borderRadius: 8, maxWidth: 440, width: '100%', padding: 24, boxShadow: '0 10px 40px rgba(0,0,0,0.25)' }}
          >
            <h2 style={{ margin: '0 0 4px', fontSize: 20 }}>{commentId ? 'Report this comment' : 'Report this post'}</h2>
            {state === 'login' ? (
              <>
                <p className="hs-meta" style={{ marginTop: 8 }}>Please <a href="/login" className="hs-link">log in</a> to report.</p>
                <div style={{ marginTop: 16, textAlign: 'right' }}>
                  <button onClick={() => setOpen(false)} className="hs-btn-green">Close</button>
                </div>
              </>
            ) : state === 'done' ? (
              <>
                <p className="hs-meta" style={{ marginTop: 8 }}>Thanks, our team will review this.</p>
                <div style={{ marginTop: 16, textAlign: 'right' }}>
                  <button onClick={() => setOpen(false)} className="hs-btn-green">Done</button>
                </div>
              </>
            ) : (
              <>
                <p className="hs-meta" style={{ margin: '0 0 12px' }}>Tell us what is wrong. Our team reviews every report.</p>
                {REASONS.map(r => (
                  <label key={r} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '7px 0', cursor: 'pointer' }}>
                    <input type="radio" name="report-reason" checked={reason === r} onChange={() => setReason(r)} />
                    <span>{r}</span>
                  </label>
                ))}
                <textarea
                  value={detail} onChange={e => setDetail(e.target.value)}
                  placeholder="Add details (optional)" rows={3}
                  className="hs-input" style={{ height: 'auto', marginTop: 12, resize: 'vertical' }}
                />
                {state === 'error' && <p className="hs-meta" style={{ marginTop: 8 }}>Something went wrong. Please try again.</p>}
                <div style={{ marginTop: 18, display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                  <button
                    onClick={() => setOpen(false)}
                    style={{ background: '#ffffff', border: '1px solid #999999', borderRadius: 4, padding: '9px 22px', fontSize: 16, fontWeight: 700, cursor: 'pointer' }}
                  >Cancel</button>
                  <button onClick={submit} disabled={state === 'sending'} className="hs-btn-green">
                    {state === 'sending' ? 'Sending…' : 'Submit report'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}

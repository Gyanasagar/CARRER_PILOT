import { useEffect, useState } from 'react';
import { Loader2, Mail, Send, ShieldCheck, X } from 'lucide-react';
import type { ApplicationRecord } from '../../types/career';
import { draftFollowUpEmailViaAI } from '../../services/aiService';

interface FollowUpSendModalProps {
  application: ApplicationRecord;
  candidateName: string;
  gmailConnected: boolean;
  gmailEmail: string | null;
  onConnectGmail: () => Promise<void>;
  onSend: (payload: { to: string; subject: string; body: string }) => Promise<{ ok: boolean; error?: string }>;
  onClose: () => void;
}

export function FollowUpSendModal({
  application,
  candidateName,
  gmailConnected,
  gmailEmail,
  onConnectGmail,
  onSend,
  onClose,
}: FollowUpSendModalProps) {
  const [to, setTo] = useState(application.recruiterEmail || '');
  const [subject, setSubject] = useState(application.followUpDraftSubject || '');
  const [body, setBody] = useState(application.followUpDraftBody || '');
  const [loadingDraft, setLoadingDraft] = useState(false);
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const followUpNum = Math.min(2, (application.followUpCount || 0) + 1);

  useEffect(() => {
    if (application.followUpDraftSubject && application.followUpDraftBody) return;
    let active = true;
    setLoadingDraft(true);
    void draftFollowUpEmailViaAI({
      candidateName: candidateName || 'Candidate',
      company: application.company,
      role: application.role,
      recruiterName: application.recruiterName,
      appliedAt: application.appliedAt,
      followUpCount: application.followUpCount || 0,
      notes: application.recruiterNotes,
    })
      .then((draft) => {
        if (!active) return;
        setSubject(draft.subject);
        setBody(draft.body);
      })
      .finally(() => {
        if (active) setLoadingDraft(false);
      });
    return () => {
      active = false;
    };
  }, [application, candidateName]);

  const handleConfirmSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to.trim())) {
      setErrorMsg('Enter a valid recruiter email address before sending.');
      return;
    }
    if (!subject.trim() || !body.trim()) {
      setErrorMsg('Subject and message body cannot be empty.');
      return;
    }
    setSending(true);
    try {
      const result = await onSend({
        to: to.trim(),
        subject: subject.trim(),
        body: body.trim(),
      });
      if (!result.ok) {
        setErrorMsg(result.error || 'Could not send email via Gmail.');
      } else {
        onClose();
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Confirm follow-up email"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 px-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-panel-enter w-full max-w-lg rounded-2xl border border-white/12 bg-[#0E1422] p-5 shadow-2xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-3 border-b border-white/[0.08] pb-3.5">
          <div>
            <p className="text-[11px] font-medium text-amber-300">
              Polite follow-up {followUpNum} of 2 · Confirm before sending
            </p>
            <h3 className="mt-0.5 font-display text-lg font-bold text-white">
              Follow up with {application.company}
            </h3>
            <p className="text-xs text-slate-400">{application.role}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.08] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleConfirmSend} className="mt-4 space-y-3 text-xs">
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-400">
              To (recruiter email)
            </label>
            <input
              type="email"
              required
              value={to}
              onChange={(e) => setTo(e.target.value)}
              placeholder="hiring@company.com"
              className="h-9 w-full rounded-lg border border-white/12 bg-[#070B14] px-3 text-xs text-white placeholder:text-slate-600 focus:border-[#36E0D0] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-400">
              Subject
            </label>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="h-9 w-full rounded-lg border border-white/12 bg-[#070B14] px-3 text-xs text-white focus:border-[#36E0D0] focus:outline-none"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-[11px] font-medium text-slate-400">
                Email body (editable)
              </label>
              {loadingDraft && (
                <span className="inline-flex items-center gap-1 text-[10px] text-[#36E0D0]">
                  <Loader2 className="h-3 w-3 animate-spin" /> Polishing draft…
                </span>
              )}
            </div>
            <textarea
              rows={7}
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="w-full rounded-lg border border-white/12 bg-[#070B14] p-3 text-xs leading-relaxed text-slate-100 focus:border-[#36E0D0] focus:outline-none"
            />
          </div>

          <div className="flex items-start gap-2 rounded-lg border border-white/[0.07] bg-[#090D16] px-3 py-2 text-[11px] text-slate-300">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#55E6A5]" />
            <span>
              {gmailConnected
                ? `Will send from ${gmailEmail || 'your connected Gmail'} only when you press Send via Gmail.`
                : 'Connect Gmail below to send this email directly from your account.'}
            </span>
          </div>

          {errorMsg && (
            <p className="rounded-lg border border-rose-400/35 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-200">
              {errorMsg}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-lg border border-white/12 px-4 text-xs font-medium text-slate-200 hover:bg-white/[0.06]"
            >
              Cancel
            </button>
            {!gmailConnected ? (
              <button
                type="button"
                onClick={() => void onConnectGmail()}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#4DA3FF] px-4 text-xs font-bold text-[#060A14] hover:bg-[#6CB5FF]"
              >
                <Mail className="h-3.5 w-3.5" />
                <span>Connect Gmail</span>
              </button>
            ) : (
              <button
                type="submit"
                disabled={sending || loadingDraft}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#36E0D0] px-4 text-xs font-bold text-[#060A14] hover:bg-[#59E9DB] disabled:opacity-55"
              >
                {sending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                <span>{sending ? 'Sending…' : 'Send via Gmail'}</span>
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

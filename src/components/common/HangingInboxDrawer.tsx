import { useEffect, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Mail,
  MessageCircle,
  Phone,
  Plus,
  RefreshCw,
  Settings,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import {
  useCareerStore,
  type ReplyChannel,
  type ReplySentiment,
} from '../../store/useCareerStore';

function ChannelIcon({ channel, className = 'h-3.5 w-3.5' }: { channel: ReplyChannel; className?: string }) {
  if (channel === 'whatsapp') return <MessageCircle className={`${className} text-emerald-400`} />;
  if (channel === 'call') return <Phone className={`${className} text-amber-300`} />;
  return <Mail className={`${className} text-[#4DA3FF]`} />;
}

export function HangingInboxDrawer() {
  const {
    applications,
    companyReplies,
    unreadReplyCount,
    replyInboxOpen,
    setReplyInboxOpen,
    replyInboxTargetAppId,
    addCompanyReply,
    applyCompanyReplyAction,
    markReplyRead,
    setActiveTab,
    notifications,
    gmailConnected,
    gmailEmail,
    gmailSyncing,
    gmailLastSyncedAt,
    gmailError,
    connectAndSyncGmail,
    syncGmailReplies,
    disconnectGmail,
  } = useCareerStore();

  const [logging, setLogging] = useState(false);
  const [selectedAppId, setSelectedAppId] = useState('');
  const [channel, setChannel] = useState<ReplyChannel>('email');
  const [sender, setSender] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sentiment, setSentiment] = useState<ReplySentiment>('shortlisted');

  useEffect(() => {
    if (replyInboxTargetAppId) {
      setSelectedAppId(replyInboxTargetAppId);
      setLogging(true);
    } else if (!selectedAppId && applications.length > 0) {
      setSelectedAppId(applications[0].id);
    }
  }, [replyInboxTargetAppId, applications, selectedAppId]);

  const handleLogSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAppId || !message.trim()) return;
    addCompanyReply({
      applicationId: selectedAppId,
      channel,
      sender,
      subject,
      message,
      sentiment,
    });
    setSender('');
    setSubject('');
    setMessage('');
    setLogging(false);
  };

  return (
    <>
      {/* Floating Hanging Notification Button on Right Edge */}
      <button
        type="button"
        onClick={() => setReplyInboxOpen(!replyInboxOpen)}
        aria-label="Open Company Replies Inbox"
        className="group fixed right-0 top-1/2 z-40 hidden -translate-y-1/2 flex-col items-center gap-2 rounded-l-2xl border border-r-0 border-white/15 bg-gradient-to-b from-[#13203A] to-[#0E1626] px-2.5 py-4 text-white shadow-[0_18px_45px_rgba(0,0,0,0.55)] backdrop-blur-md transition-all duration-200 hover:-translate-x-1 hover:border-[#4DA3FF]/60 md:flex"
      >
        <div className="relative">
          <Mail className="h-4 w-4 text-[#4DA3FF] transition-transform group-hover:scale-110" />
          {unreadReplyCount > 0 && (
            <span className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-400 px-1 font-mono text-[9px] font-bold text-[#060A14]">
              {unreadReplyCount}
            </span>
          )}
        </div>
        <span className="font-display text-[10px] font-semibold tracking-wider text-slate-200 [writing-mode:vertical-rl]">
          Replies
        </span>
      </button>

      {/* Mobile Compact Floating Reply Button */}
      <button
        type="button"
        onClick={() => setReplyInboxOpen(true)}
        aria-label="Open Company Replies"
        className="fixed bottom-20 right-4 z-30 flex h-11 items-center gap-2 rounded-full border border-[#4DA3FF]/40 bg-[#0F1B30]/95 px-4 text-xs font-semibold text-white shadow-2xl backdrop-blur-md md:hidden"
      >
        <Mail className="h-4 w-4 text-[#4DA3FF]" />
        <span>Replies</span>
        {unreadReplyCount > 0 && (
          <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-400 px-1 font-mono text-[10px] font-bold text-[#060A14]">
            {unreadReplyCount}
          </span>
        )}
      </button>

      {/* Slide-out Replies Inbox Drawer */}
      {replyInboxOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-xs"
          onClick={() => setReplyInboxOpen(false)}
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Company Replies Inbox"
            className="animate-panel-enter flex h-full w-full max-w-md flex-col border-l border-white/12 bg-[#0B1220] shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-white/[0.08] bg-gradient-to-r from-[#111D35] to-[#0B1220] px-5 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-display text-base font-bold text-white">Company Replies</h2>
                  {unreadReplyCount > 0 && (
                    <span className="font-mono text-[11px] font-semibold text-amber-300">
                      {unreadReplyCount} new
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Review email, WhatsApp, or phone callbacks and update your pipeline in one click.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReplyInboxOpen(false)}
                aria-label="Close Replies Inbox"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-white/[0.08] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Gmail Read-Only Auto-Sync Strip */}
            <div className="border-b border-white/[0.06] bg-[#0B1528] px-5 py-3">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                    <ShieldCheck className={`h-3.5 w-3.5 shrink-0 ${gmailConnected ? 'text-[#55E6A5]' : 'text-[#4DA3FF]'}`} />
                    <span className="truncate">
                      {gmailConnected ? 'Gmail Auto-Sync Active' : 'Auto-Sync Recruiter Replies'}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[10px] text-slate-400">
                    {gmailConnected
                      ? `${gmailEmail || 'Connected'} · Read-only${gmailLastSyncedAt ? ` · Synced ${gmailLastSyncedAt}` : ''}`
                      : 'Read-only Gmail scan classifies approvals, interviews, offers & rejections.'}
                  </p>
                </div>

                {gmailConnected ? (
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      disabled={gmailSyncing}
                      onClick={() => void syncGmailReplies(false)}
                      className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#55E6A5] px-2.5 text-[11px] font-bold text-[#060A14] hover:bg-[#72EBB5] disabled:opacity-60"
                    >
                      <RefreshCw className={`h-3 w-3 ${gmailSyncing ? 'animate-spin' : ''}`} />
                      <span>{gmailSyncing ? 'Syncing…' : 'Sync'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={disconnectGmail}
                      className="h-8 rounded-lg border border-white/12 px-2 text-[10px] text-slate-300 hover:text-white"
                    >
                      Off
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={gmailSyncing}
                    onClick={() => void connectAndSyncGmail()}
                    className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-[#4DA3FF]/45 bg-[#4DA3FF]/15 px-3 text-[11px] font-semibold text-[#93C5FD] hover:bg-[#4DA3FF]/25 disabled:opacity-60"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    <span>Connect Gmail</span>
                  </button>
                )}
              </div>
              {gmailError && (
                <p className="mt-1.5 text-[10px] text-amber-300">{gmailError}</p>
              )}
            </div>

            {/* Channel notice strip */}
            <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] bg-[#090F1C] px-5 py-2 text-[11px] text-slate-400">
              <div className="flex items-center gap-2.5 truncate">
                <span className={notifications.channels.email ? 'text-[#4DA3FF]' : ''}>Email</span>
                <span aria-hidden="true">·</span>
                <span className={notifications.channels.whatsappConsent ? 'text-emerald-400' : ''}>WhatsApp</span>
                <span aria-hidden="true">·</span>
                <span className={notifications.channels.sms ? 'text-amber-300' : ''}>Call/SMS</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setReplyInboxOpen(false);
                  setActiveTab('settings');
                }}
                className="inline-flex shrink-0 items-center gap-1 font-medium text-[#4DA3FF] hover:text-[#7EC0FF]"
              >
                <Settings className="h-3 w-3" />
                <span>Configure</span>
              </button>
            </div>

            {/* Action bar */}
            <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-3">
              <span className="text-xs font-medium text-slate-300">
                {companyReplies.length} message{companyReplies.length === 1 ? '' : 's'}
              </span>
              <button
                type="button"
                onClick={() => setLogging((v) => !v)}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#4DA3FF] px-3 text-[11px] font-bold text-[#060A14] hover:bg-[#6CB5FF]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{logging ? 'Cancel' : 'Log Email / Call'}</span>
              </button>
            </div>

            {/* Scrollable content */}
            <div className="custom-scroll flex-1 space-y-3 overflow-y-auto px-5 py-4">
              {logging && (
                <form
                  onSubmit={handleLogSubmit}
                  className="space-y-3 rounded-xl border border-[#4DA3FF]/30 bg-[#101B30] p-4"
                >
                  <p className="font-display text-xs font-bold text-white">
                    Log a real callback or email
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={selectedAppId}
                      onChange={(e) => setSelectedAppId(e.target.value)}
                      className="h-9 rounded-lg border border-white/12 bg-[#090D16] px-2.5 text-xs text-white focus:outline-none"
                    >
                      {applications.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.company} — {a.role}
                        </option>
                      ))}
                    </select>
                    <select
                      value={channel}
                      onChange={(e) => setChannel(e.target.value as ReplyChannel)}
                      className="h-9 rounded-lg border border-white/12 bg-[#090D16] px-2.5 text-xs text-white focus:outline-none"
                    >
                      <option value="email">Email / Gmail</option>
                      <option value="whatsapp">WhatsApp</option>
                      <option value="call">Phone Call</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      value={sender}
                      onChange={(e) => setSender(e.target.value)}
                      placeholder="From (recruiter / email)"
                      className="h-9 rounded-lg border border-white/12 bg-[#090D16] px-2.5 text-xs text-white placeholder:text-slate-500 focus:outline-none"
                    />
                    <select
                      value={sentiment}
                      onChange={(e) => setSentiment(e.target.value as ReplySentiment)}
                      className="h-9 rounded-lg border border-white/12 bg-[#090D16] px-2.5 text-xs text-white focus:outline-none"
                    >
                      <option value="shortlisted">Shortlisted / Approved</option>
                      <option value="interview">Interview Invite</option>
                      <option value="offer">Offer Received</option>
                      <option value="rejected">Not Selected</option>
                    </select>
                  </div>
                  <input
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Subject or headline"
                    className="h-9 w-full rounded-lg border border-white/12 bg-[#090D16] px-2.5 text-xs text-white placeholder:text-slate-500 focus:outline-none"
                  />
                  <textarea
                    rows={3}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Paste the message or jot down what the recruiter said…"
                    className="w-full rounded-lg border border-white/12 bg-[#090D16] px-2.5 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="h-9 w-full rounded-lg bg-[#55E6A5] text-xs font-bold text-[#060A14] hover:bg-[#72EBB5]"
                  >
                    Save to Reply Inbox
                  </button>
                </form>
              )}

              {companyReplies.map((reply) => {
                const isUnread = !reply.read && !reply.actioned;
                return (
                  <article
                    key={reply.id}
                    onClick={() => {
                      if (isUnread) markReplyRead(reply.id);
                    }}
                    className={`rounded-xl border p-4 transition-all duration-150 ${
                      isUnread
                        ? 'border-[#4DA3FF]/40 bg-gradient-to-br from-[#121E36] to-[#0D1526]'
                        : 'border-white/[0.08] bg-[#0E1422]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <ChannelIcon channel={reply.channel} />
                        <span className="truncate font-display text-sm font-bold text-white">
                          {reply.company}
                        </span>
                        {reply.autoSynced && (
                          <span className="text-[10px] font-medium text-[#55E6A5]">
                            Auto-synced
                          </span>
                        )}
                        {reply.isSample && (
                          <span className="text-[10px] font-medium text-amber-300/90">
                            Sample
                          </span>
                        )}
                      </div>
                      <span className="shrink-0 font-mono text-[10px] text-slate-500">
                        {reply.receivedAt}
                      </span>
                    </div>

                    <p className="mt-1 text-xs font-semibold text-slate-100">{reply.subject}</p>
                    <p className="text-[11px] text-slate-400">From {reply.sender}</p>
                    <p className="mt-2 rounded-lg bg-[#090D16]/75 p-2.5 text-xs leading-relaxed text-slate-300">
                      {reply.message}
                    </p>

                    {reply.actioned ? (
                      <p className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-medium text-[#55E6A5]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Updated in Applications</span>
                      </p>
                    ) : (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            applyCompanyReplyAction(reply.id, 'approved');
                            setReplyInboxOpen(false);
                          }}
                          className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#36E0D0]/15 px-2.5 text-[11px] font-semibold text-[#36E0D0] hover:bg-[#36E0D0]/25"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Approve → Interview</span>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            applyCompanyReplyAction(reply.id, 'offer');
                            setReplyInboxOpen(false);
                          }}
                          className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#55E6A5] px-2.5 text-[11px] font-bold text-[#060A14] hover:bg-[#72EBB5]"
                        >
                          <Award className="h-3.5 w-3.5" />
                          <span>Got Offer</span>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            applyCompanyReplyAction(reply.id, 'rejected');
                            setReplyInboxOpen(false);
                          }}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/12 px-2.5 text-[11px] text-slate-300 hover:border-rose-400/40 hover:text-rose-300"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>Rejected</span>
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}

              {companyReplies.length === 0 && (
                <div className="rounded-xl border border-white/[0.07] bg-[#0E1422] p-8 text-center">
                  <Mail className="mx-auto h-6 w-6 text-slate-500" />
                  <p className="mt-2 text-xs font-medium text-white">No replies logged yet</p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    When a recruiter emails, messages on WhatsApp, or calls you back, log it here to update your stage instantly.
                  </p>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}

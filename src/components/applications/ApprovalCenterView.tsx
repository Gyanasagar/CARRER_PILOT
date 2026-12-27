import { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  ArrowLeftRight,
  Award,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Mail,
  Mic,
  RotateCcw,
  Search,
  Send,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import type { ApplicationRecord, CurrencyFormat } from '../../types/career';
import {
  useCareerStore,
  type ApplicationsPipelineFilter,
} from '../../store/useCareerStore';
import { formatSalaryRange } from '../../data/sampleData';
import { safeExternalUrl } from '../../utils/resumeExport';
import { downloadInterviewIcs } from '../../utils/calendarExport';
import { FollowUpSendModal } from '../modals/FollowUpSendModal';
import { CompanyMark } from '../CompanyMark';

interface ApprovalCenterViewProps {
  isMobileMode?: boolean;
}

const PIPELINE_TABS: Array<{ id: ApplicationsPipelineFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'applied', label: 'Applied' },
  { id: 'approved', label: 'Approved' },
  { id: 'interviews', label: 'Interviews' },
  { id: 'offers', label: 'Offers' },
  { id: 'closed', label: 'Closed' },
];

const JOURNEY_STEPS = [
  { key: 'applied', label: 'Applied' },
  { key: 'approved', label: 'Approved' },
  { key: 'interview', label: 'Interview' },
  { key: 'offer', label: 'Offer' },
  { key: 'accepted', label: 'Accepted' },
] as const;

function getAppCategory(app: ApplicationRecord): Exclude<ApplicationsPipelineFilter, 'all'> {
  if (app.approvalStatus === 'Rejected' || app.approvalStatus === 'Expired') return 'closed';
  if (app.stage === 'Offer' || app.stage === 'Offer Accepted') return 'offers';
  if (app.stage === 'Interview') return 'interviews';
  if (app.stage === 'Screening') return 'approved';
  return 'applied';
}

function getStepIndex(app: ApplicationRecord): number {
  if (app.approvalStatus === 'Rejected' || app.approvalStatus === 'Expired') return -1;
  if (app.stage === 'Offer Accepted') return 4;
  if (app.stage === 'Offer') return 3;
  if (app.stage === 'Interview') return 2;
  if (app.stage === 'Screening') return 1;
  return 0;
}

function getReadableBadge(app: ApplicationRecord): { label: string; cls: string } {
  if (app.approvalStatus === 'Rejected') return { label: 'Closed', cls: 'text-slate-400' };
  if (app.approvalStatus === 'Expired') return { label: 'Expired', cls: 'text-slate-500' };
  if (app.stage === 'Offer Accepted') return { label: 'Offer Accepted', cls: 'text-[#55E6A5]' };
  if (app.stage === 'Offer') return { label: 'Offer Received', cls: 'text-amber-300' };
  if (app.stage === 'Interview') return { label: 'Interview', cls: 'text-[#4DA3FF]' };
  if (app.stage === 'Screening') return { label: 'Approved · Shortlisted', cls: 'text-[#36E0D0]' };
  return { label: 'Applied · Waiting', cls: 'text-indigo-300' };
}

export function ApprovalCenterView({ isMobileMode = false }: ApprovalCenterViewProps) {
  const {
    profile,
    applications,
    selectedApplicationId,
    setSelectedApplicationId,
    applicationsFilterRequest,
    setApplicationsFilterRequest,
    updateApplicationMeta,
    editApplicationContent,
    downloadApplicationPack,
    acceptOffer,
    declineOrRejectApplication,
    setApplicationApprovalStatus,
    deleteApplication,
    updateApplicationStage,
    updateApplicationOffer,
    openInterviewStudioForApp,
    openReplyInboxForApp,
    activeAcceptedOffer,
    overdueFollowUps,
    quietCloseCandidates,
    recentClosedApps,
    archivedClosedApps,
    sendFollowUpViaGmail,
    keepWaitingApplication,
    gmailConnected,
    gmailEmail,
    connectAndSyncGmail,
    notifications,
    scoredJobs,
    currency,
    privacyBlur,
    setActiveTab,
  } = useCareerStore();

  const [activeFilter, setActiveFilter] = useState<ApplicationsPipelineFilter>('all');
  const [switchModal, setSwitchModal] = useState<{
    target: ApplicationRecord;
    current: ApplicationRecord;
  } | null>(null);
  const [followUpModalApp, setFollowUpModalApp] = useState<ApplicationRecord | null>(null);
  const [archiveModalOpen, setArchiveModalOpen] = useState(false);
  const [archiveQuery, setArchiveQuery] = useState('');
  const [offerMinDraft, setOfferMinDraft] = useState('');
  const [offerMaxDraft, setOfferMaxDraft] = useState('');
  const [offerCurrencyDraft, setOfferCurrencyDraft] = useState<CurrencyFormat>('INR_LPA');
  const [offerNotesDraft, setOfferNotesDraft] = useState('');

  useEffect(() => {
    if (applicationsFilterRequest) {
      setActiveFilter(applicationsFilterRequest);
      setApplicationsFilterRequest(null);
    }
  }, [applicationsFilterRequest, setApplicationsFilterRequest]);

  const archivedIds = useMemo(
    () => new Set(archivedClosedApps.map((a) => a.id)),
    [archivedClosedApps]
  );
  const overdueIds = useMemo(
    () => new Set(overdueFollowUps.map((a) => a.id)),
    [overdueFollowUps]
  );
  const quietCloseIds = useMemo(
    () => new Set(quietCloseCandidates.map((a) => a.id)),
    [quietCloseCandidates]
  );

  // Active pipeline excludes raw Discovered roles AND closed roles older than 48h (stored in Archive)
  const sentApplications = useMemo(
    () => applications.filter((a) => a.approvalStatus !== 'Discovered' && !archivedIds.has(a.id)),
    [applications, archivedIds]
  );

  const counts = useMemo(() => {
    const map: Record<ApplicationsPipelineFilter, number> = {
      all: sentApplications.length,
      applied: 0,
      approved: 0,
      interviews: 0,
      offers: 0,
      closed: recentClosedApps.length,
    };
    sentApplications.forEach((a) => {
      const cat = getAppCategory(a);
      if (cat !== 'closed') map[cat] += 1;
    });
    return map;
  }, [sentApplications, recentClosedApps.length]);

  const filtered = useMemo(
    () =>
      activeFilter === 'all'
        ? sentApplications
        : activeFilter === 'closed'
          ? recentClosedApps
          : sentApplications.filter((a) => getAppCategory(a) === activeFilter),
    [sentApplications, recentClosedApps, activeFilter]
  );

  const filteredArchived = useMemo(() => {
    const q = archiveQuery.trim().toLowerCase();
    if (!q) return archivedClosedApps;
    return archivedClosedApps.filter(
      (a) =>
        a.company.toLowerCase().includes(q) ||
        a.role.toLowerCase().includes(q) ||
        a.location.toLowerCase().includes(q)
    );
  }, [archivedClosedApps, archiveQuery]);

  const closedResetHours = Math.min(168, Math.max(12, notifications.closedResetHours ?? 48));
  const getResetHoursLeft = (app: ApplicationRecord): number => {
    const ts = Date.parse(app.closedAt || app.updatedAt || '');
    if (!Number.isFinite(ts)) return closedResetHours;
    const elapsedHrs = (Date.now() - ts) / 3_600_000;
    return Math.max(0, Math.ceil(closedResetHours - elapsedHrs));
  };

  const active = filtered.find((a) => a.id === selectedApplicationId) ?? filtered[0] ?? null;
  const activeCategory = active ? getAppCategory(active) : null;
  const activeStepIdx = active ? getStepIndex(active) : 0;
  const activeJobScored = useMemo(
    () => (active ? scoredJobs.find((s) => s.job.id === active.jobId) ?? null : null),
    [active, scoredJobs]
  );
  const activeApplyUrl = safeExternalUrl(active?.applyUrl ?? activeJobScored?.job.applyUrl);
  const salaryClass = privacyBlur ? 'privacy-blur' : 'privacy-blur-active';

  useEffect(() => {
    if (!active) return;
    setOfferMinDraft(String(active.offeredSalaryMin ?? active.salaryMin ?? ''));
    setOfferMaxDraft(String(active.offeredSalaryMax ?? active.salaryMax ?? ''));
    setOfferCurrencyDraft(active.offeredCurrency ?? currency);
    setOfferNotesDraft(active.offeredCompensationNotes ?? '');
  }, [active?.id, active?.offeredSalaryMin, active?.offeredSalaryMax, active?.offeredCurrency, active?.offeredCompensationNotes, currency]);

  const handleSaveOfferPackage = (appId: string) => {
    const minNum = Number(offerMinDraft);
    const maxNum = Number(offerMaxDraft);
    if (!Number.isFinite(minNum) || minNum < 0) return;
    updateApplicationOffer(appId, {
      offeredSalaryMin: minNum,
      offeredSalaryMax: Number.isFinite(maxNum) && maxNum >= minNum ? maxNum : minNum,
      offeredCurrency: offerCurrencyDraft,
      offeredCompensationNotes: offerNotesDraft.trim(),
      offeredAt: new Date().toISOString().slice(0, 10),
    });
  };

  const handleAcceptClick = (app: ApplicationRecord) => {
    const minNum = Number(offerMinDraft);
    const maxNum = Number(offerMaxDraft);
    const overrideOffer =
      Number.isFinite(minNum) && minNum > 0
        ? {
            min: minNum,
            max: Number.isFinite(maxNum) && maxNum >= minNum ? maxNum : minNum,
            currency: offerCurrencyDraft,
            notes: offerNotesDraft.trim(),
          }
        : undefined;
    const res = acceptOffer(app.id, { switchFromExisting: false, overrideOffer });
    if (!res.ok && res.conflictingOffer) {
      setSwitchModal({ target: app, current: res.conflictingOffer });
    }
  };

  return (
    <div className="space-y-5">
      {/* Interactive Stage Summary Tiles */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {(
          [
            { id: 'applied' as const, label: 'Applied', sub: 'Waiting reply', tone: 'text-indigo-300', bg: 'from-[#141A33] to-[#0E1422]' },
            { id: 'approved' as const, label: 'Approved', sub: 'Company replied yes', tone: 'text-[#36E0D0]', bg: 'from-[#0D2126] to-[#0E1422]' },
            { id: 'interviews' as const, label: 'Interviews', sub: 'Manual outcome', tone: 'text-[#4DA3FF]', bg: 'from-[#101E38] to-[#0E1422]' },
            { id: 'offers' as const, label: 'Offers', sub: activeAcceptedOffer ? activeAcceptedOffer.company : 'One max', tone: 'text-[#55E6A5]', bg: 'from-[#0D221D] to-[#0E1422]' },
            { id: 'closed' as const, label: 'Closed', sub: `${closedResetHours}h reset window`, tone: 'text-slate-400', bg: 'from-[#141824] to-[#0E1422]' },
          ]
        ).map((card) => {
          const isSel = activeFilter === card.id;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => setActiveFilter(isSel ? 'all' : card.id)}
              className={`rounded-2xl border bg-gradient-to-br ${card.bg} px-4 py-3.5 text-left transition-all duration-150 hover:-translate-y-0.5 ${
                isSel ? 'border-[#4DA3FF]/60 shadow-lg' : 'border-white/[0.08] hover:border-white/20'
              }`}
            >
              <p className="text-[11px] font-medium text-slate-400">{card.label}</p>
              <p className={`mt-1 font-mono text-2xl font-bold tabular-nums ${card.tone}`}>
                {counts[card.id]}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-slate-500">{card.sub}</p>
            </button>
          );
        })}
      </div>

      {/* Single-offer hero strip */}
      {activeAcceptedOffer && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#55E6A5]/35 bg-gradient-to-r from-[#0D221D] to-[#0E1826] px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <Award className="h-5 w-5 shrink-0 text-[#55E6A5]" />
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-semibold text-white">
                Accepted offer: {activeAcceptedOffer.company} — {activeAcceptedOffer.role}
              </p>
              <p className="text-[11px] text-emerald-100/75">
                Only one offer can be accepted at a time. Choosing another role will ask to switch first.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setActiveFilter('offers');
              setSelectedApplicationId(activeAcceptedOffer.id);
            }}
            className="h-8 shrink-0 rounded-lg border border-[#55E6A5]/40 bg-[#55E6A5]/15 px-3 text-xs font-medium text-[#55E6A5] hover:bg-[#55E6A5]/25"
          >
            View Offer
          </button>
        </div>
      )}

      {/* Clean Underline Filter Tabs + Archived History trigger */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-2">
        <div className="flex items-center gap-1 overflow-x-auto">
          {PIPELINE_TABS.map((t) => {
            const isAct = activeFilter === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveFilter(t.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  isAct ? 'bg-white/[0.1] text-white' : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-200'
                }`}
              >
                <span>{t.label}</span>
                <span className="font-mono text-[10px] tabular-nums opacity-70">{counts[t.id]}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setArchiveModalOpen(true)}
          className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/10 bg-[#0E1422] px-3 text-xs font-medium text-slate-300 transition-colors hover:border-white/20 hover:text-white"
        >
          <Archive className="h-3.5 w-3.5 text-slate-400" />
          <span>Archived History</span>
          <span className="font-mono text-[10px] tabular-nums text-slate-500">{archivedClosedApps.length}</span>
        </button>
      </div>

      {/* Overdue 3-day follow-up alert banner */}
      {overdueFollowUps.length > 0 && activeFilter !== 'closed' && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/30 bg-[#1B170E] px-4 py-3 text-xs">
          <div className="flex items-center gap-2.5 text-amber-100">
            <Clock className="h-4 w-4 shrink-0 text-amber-300" />
            <span>
              <strong className="font-semibold text-white">{overdueFollowUps.length}</strong>{' '}
              quiet application{overdueFollowUps.length === 1 ? '' : 's'} reached the{' '}
              {notifications.followUpAfterDays ?? 3}-day follow-up window. Review a ready-made email before sending.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setFollowUpModalApp(overdueFollowUps[0])}
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-amber-300 px-3 text-[11px] font-bold text-[#060A14] hover:bg-amber-200"
          >
            <Send className="h-3 w-3" />
            <span>Review &amp; Send ({overdueFollowUps[0].company})</span>
          </button>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.08] bg-[#0E1422] p-12 text-center">
          <p className="font-display text-base font-semibold text-white">
            Nothing in {PIPELINE_TABS.find((t) => t.id === activeFilter)?.label ?? 'this tab'} yet
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Find a role in Discovery and click One-Click Apply to track it here.
          </p>
          <button
            type="button"
            onClick={() => setActiveTab('jobs')}
            className="mt-4 h-9 rounded-xl bg-[#4DA3FF] px-4 text-xs font-bold text-[#060A14] hover:bg-[#6CB5FF]"
          >
            Open Discovery
          </button>
        </div>
      ) : (
        <div
          className={
            isMobileMode
              ? 'flex flex-col gap-4'
              : 'grid grid-cols-1 items-start gap-5 lg:grid-cols-[310px_minmax(0,1fr)]'
          }
        >
          {/* Left application list */}
          <div className="divide-y divide-white/[0.06] overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0E1422] lg:max-h-[760px] lg:overflow-y-auto">
            {filtered.map((app) => {
              const sel = active?.id === app.id;
              const badge = getReadableBadge(app);
              return (
                <button
                  key={app.id}
                  type="button"
                  onClick={() => setSelectedApplicationId(app.id)}
                  className={`flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors ${
                    sel ? 'bg-white/[0.08]' : 'hover:bg-white/[0.035]'
                  }`}
                >
                  <CompanyMark
                    company={app.company}
                    monogram={app.monogram}
                    accentColor={app.accentColor}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-display text-[13px] font-semibold text-white">
                        {app.company}
                      </span>
                      <span className="font-mono text-[11px] font-semibold tabular-nums text-[#55E6A5]">
                        {app.matchScore}%
                      </span>
                    </div>
                    <p className="truncate text-xs text-slate-400">{app.role}</p>
                    <p className={`mt-1 text-[11px] font-medium ${badge.cls}`}>{badge.label}</p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right interactive detail workspace */}
          {active && (
            <section className="animate-panel-enter space-y-5 rounded-2xl border border-white/[0.08] bg-[#0E1422] p-5 sm:p-6">
              {/* Role Header */}
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/[0.07] pb-4">
                <div className="flex min-w-0 items-start gap-3.5">
                  <CompanyMark
                    company={active.company}
                    monogram={active.monogram}
                    accentColor={active.accentColor}
                    size="lg"
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 text-[11px]">
                      <span className={`font-semibold ${getReadableBadge(active).cls}`}>
                        {getReadableBadge(active).label}
                      </span>
                      <span className="text-slate-600" aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums text-slate-400">
                        {active.matchScore}% fit
                      </span>
                      {active.appliedAt && (
                        <>
                          <span className="text-slate-600" aria-hidden="true">·</span>
                          <span className="text-slate-400">Applied {active.appliedAt}</span>
                        </>
                      )}
                    </div>
                    <h2 className="mt-1 font-display text-xl font-bold tracking-tight text-white">
                      {active.role}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-400">
                      {active.company}
                      <span className="mx-1.5 text-slate-600" aria-hidden="true">·</span>
                      <span className={salaryClass}>
                        {formatSalaryRange(active.salaryMin, active.salaryMax, currency)}
                      </span>
                      <span className="mx-1.5 text-slate-600" aria-hidden="true">·</span>
                      {active.workMode}
                      <span className="mx-1.5 text-slate-600" aria-hidden="true">·</span>
                      {active.location}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openReplyInboxForApp(active.id)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#4DA3FF]/35 bg-[#4DA3FF]/10 px-2.5 text-[11px] font-medium text-[#7EC0FF] hover:bg-[#4DA3FF]/20"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    <span>Log Reply</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadApplicationPack(active.id)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 px-2.5 text-[11px] font-medium text-slate-300 hover:bg-white/[0.06] hover:text-white"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Download Copy</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteApplication(active.id)}
                    aria-label="Delete application"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 text-slate-400 hover:border-rose-400/40 hover:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Live Visual Journey Track */}
              {activeStepIdx >= 0 && (
                <div className="grid grid-cols-5 gap-2">
                  {JOURNEY_STEPS.map((st, idx) => {
                    const done = idx < activeStepIdx;
                    const current = idx === activeStepIdx;
                    return (
                      <div key={st.key} className="flex flex-col items-center gap-1.5">
                        <div className="flex w-full items-center">
                          <div
                            className={`h-1 flex-1 rounded-full transition-colors ${
                              idx === 0 ? 'opacity-0' : done || current ? 'bg-[#36E0D0]' : 'bg-white/[0.08]'
                            }`}
                          />
                          <div
                            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-bold transition-all ${
                              done
                                ? 'bg-[#55E6A5] text-[#060A14]'
                                : current
                                  ? 'border-2 border-[#4DA3FF] bg-[#4DA3FF]/20 text-white shadow-[0_0_16px_rgba(77,163,255,0.45)]'
                                  : 'bg-white/[0.08] text-slate-500'
                            }`}
                          >
                            {done ? '✓' : idx + 1}
                          </div>
                          <div
                            className={`h-1 flex-1 rounded-full transition-colors ${
                              idx === JOURNEY_STEPS.length - 1
                                ? 'opacity-0'
                                : done
                                  ? 'bg-[#36E0D0]'
                                  : 'bg-white/[0.08]'
                            }`}
                          />
                        </div>
                        <span className={`text-[10px] font-medium ${current ? 'text-white' : done ? 'text-[#55E6A5]' : 'text-slate-500'}`}>
                          {st.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Contextual Action Panel */}
              {activeCategory === 'applied' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-400/25 bg-[#121932] p-4">
                    <div>
                      <p className="font-display text-sm font-semibold text-white">
                        Waiting for {active.company}’s reply
                      </p>
                      <p className="mt-0.5 text-xs text-slate-300">
                        Gmail sync watches for replies automatically. You can also send a polite follow-up or update manually below.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {(active.followUpCount || 0) < 2 && (
                        <button
                          type="button"
                          onClick={() => setFollowUpModalApp(active)}
                          className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold ${
                            overdueIds.has(active.id)
                              ? 'bg-amber-300 text-[#060A14] hover:bg-amber-200'
                              : 'border border-amber-300/40 bg-amber-300/12 text-amber-200 hover:bg-amber-300/22'
                          }`}
                        >
                          <Send className="h-3.5 w-3.5" />
                          <span>
                            {overdueIds.has(active.id)
                              ? 'Follow Up Due — Review'
                              : `Draft Follow-Up (${active.followUpCount || 0}/2)`}
                          </span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => updateApplicationStage(active.id, 'Screening')}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#36E0D0] px-3.5 text-xs font-bold text-[#060A14] hover:bg-[#59E9DB]"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Company Approved</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => declineOrRejectApplication(active.id, `Not selected at ${active.company}`)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/15 px-3 text-xs text-slate-200 hover:border-rose-400/40 hover:text-rose-300"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span>Close</span>
                      </button>
                      {activeApplyUrl && (
                        <a
                          href={activeApplyUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-9 items-center gap-1 rounded-lg border border-white/12 px-3 text-xs text-slate-200 hover:bg-white/[0.06]"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          <span>Portal</span>
                        </a>
                      )}
                    </div>
                  </div>

                  {quietCloseIds.has(active.id) && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/30 bg-[#1B170E] px-4 py-3 text-xs">
                      <span className="text-amber-100">
                        Quiet for {notifications.autoCloseAfterDays ?? 14}+ days — want to keep waiting or move {active.company} to Closed?
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => keepWaitingApplication(active.id, 7)}
                          className="h-8 rounded-lg border border-white/15 px-3 text-[11px] font-medium text-white hover:bg-white/[0.08]"
                        >
                          Keep Waiting (+7d)
                        </button>
                        <button
                          type="button"
                          onClick={() => declineOrRejectApplication(active.id, `Archived quiet role: ${active.company}`)}
                          className="h-8 rounded-lg bg-white/10 px-3 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/20"
                        >
                          Move to Closed
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {activeCategory === 'approved' && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#36E0D0]/30 bg-[#0D2126] p-4">
                  <div>
                    <p className="font-display text-sm font-semibold text-[#36E0D0]">
                      Approved! {active.company} wants to speak with you
                    </p>
                    <p className="mt-0.5 text-xs text-slate-300">
                      Move to Interview once your call or round is scheduled.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openInterviewStudioForApp(active.id)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#9275FF] px-3.5 text-xs font-bold text-white hover:bg-[#A68EFF]"
                    >
                      <Mic className="h-3.5 w-3.5" />
                      <span>Prepare with AI Studio</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => updateApplicationStage(active.id, 'Interview')}
                      className="h-9 rounded-lg bg-[#4DA3FF] px-4 text-xs font-bold text-[#060A14] hover:bg-[#6CB5FF]"
                    >
                      Move to Interview
                    </button>
                    <button
                      type="button"
                      onClick={() => declineOrRejectApplication(active.id, `Closed ${active.company}`)}
                      className="h-9 rounded-lg border border-white/15 px-3 text-xs text-slate-200 hover:border-rose-400/40 hover:text-rose-300"
                    >
                      Not Selected
                    </button>
                  </div>
                </div>
              )}

              {activeCategory === 'interviews' && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#4DA3FF]/30 bg-[#101E38] p-4">
                  <div>
                    <p className="font-display text-sm font-semibold text-white">
                      Interview in progress — update your outcome manually
                    </p>
                    <p className="mt-0.5 text-xs text-slate-300">
                      Once your final round wraps up, mark whether you got an offer or weren’t selected.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openInterviewStudioForApp(active.id)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#9275FF] px-3.5 text-xs font-bold text-white hover:bg-[#A68EFF]"
                    >
                      <Mic className="h-3.5 w-3.5" />
                      <span>Voice &amp; Webcam Practice</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadInterviewIcs({
                          company: active.company,
                          role: active.role,
                          interviewDate: active.interviewDate,
                          notes: active.recruiterNotes,
                          portalUrl: activeApplyUrl || undefined,
                          recruiterEmail: active.recruiterEmail,
                        })
                      }
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/15 px-3 text-xs text-slate-200 hover:bg-white/[0.08]"
                    >
                      <CalendarPlus className="h-3.5 w-3.5 text-[#36E0D0]" />
                      <span>Save Calendar (.ics)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => updateApplicationStage(active.id, 'Offer')}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#55E6A5] px-4 text-xs font-bold text-[#060A14] hover:bg-[#72EBB5]"
                    >
                      <Award className="h-3.5 w-3.5" />
                      <span>Selected — Got Offer!</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => declineOrRejectApplication(active.id, `Not selected at ${active.company}`)}
                      className="h-9 rounded-lg border border-white/15 px-3 text-xs text-slate-200 hover:border-rose-400/40 hover:text-rose-300"
                    >
                      Not Selected
                    </button>
                  </div>
                </div>
              )}

              {activeCategory === 'offers' && active.stage === 'Offer' && (
                <div className="space-y-4 rounded-xl border border-amber-300/35 bg-[#1D1911] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="font-display text-sm font-bold text-amber-200">
                        Offer letter received — edit package &amp; decide
                      </p>
                      <p className="mt-0.5 text-xs text-slate-300">
                        {activeAcceptedOffer
                          ? `You currently hold an accepted offer at ${activeAcceptedOffer.company}.`
                          : 'Update the exact offered salary below before accepting so your Career Graph stays accurate.'}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          handleSaveOfferPackage(active.id);
                          handleAcceptClick(active);
                        }}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#55E6A5] px-4 text-xs font-bold text-[#060A14] hover:bg-[#72EBB5]"
                      >
                        {activeAcceptedOffer ? (
                          <>
                            <ArrowLeftRight className="h-3.5 w-3.5" />
                            <span>Switch to {active.company}</span>
                          </>
                        ) : (
                          <>
                            <Award className="h-3.5 w-3.5" />
                            <span>Accept Offer</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => declineOrRejectApplication(active.id, `Declined ${active.company}`)}
                        className="h-9 rounded-lg border border-white/15 px-3.5 text-xs text-slate-200 hover:border-rose-400/40 hover:text-rose-300"
                      >
                        Decline
                      </button>
                    </div>
                  </div>

                  {/* Manual Offer Salary Package Editor */}
                  <div className="grid gap-2.5 border-t border-white/[0.08] pt-3 sm:grid-cols-[120px_1fr_1fr_auto]">
                    <select
                      value={offerCurrencyDraft}
                      onChange={(e) => setOfferCurrencyDraft(e.target.value as CurrencyFormat)}
                      aria-label="Offer currency"
                      className="h-9 rounded-lg border border-white/15 bg-[#090D16] px-2.5 font-mono text-xs text-white focus:border-amber-300 focus:outline-none"
                    >
                      <option value="INR_LPA">INR LPA</option>
                      <option value="USD_K">USD ($K)</option>
                    </select>
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      value={offerMinDraft}
                      onChange={(e) => setOfferMinDraft(e.target.value)}
                      placeholder="Base / Min offer"
                      aria-label="Offered base salary"
                      className="h-9 rounded-lg border border-white/15 bg-[#090D16] px-3 font-mono text-xs text-white focus:border-amber-300 focus:outline-none"
                    />
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      value={offerMaxDraft}
                      onChange={(e) => setOfferMaxDraft(e.target.value)}
                      placeholder="Total / Max offer"
                      aria-label="Offered total salary"
                      className="h-9 rounded-lg border border-white/15 bg-[#090D16] px-3 font-mono text-xs text-white focus:border-amber-300 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleSaveOfferPackage(active.id)}
                      className="h-9 rounded-lg border border-amber-300/40 bg-amber-300/15 px-3.5 text-xs font-semibold text-amber-200 hover:bg-amber-300/25"
                    >
                      Save Package
                    </button>
                  </div>
                  <input
                    value={offerNotesDraft}
                    onChange={(e) => setOfferNotesDraft(e.target.value)}
                    placeholder="Bonus, joining bonus, ESOPs, or relocation notes (optional)"
                    className="h-9 w-full rounded-lg border border-white/12 bg-[#090D16] px-3 text-xs text-white placeholder:text-slate-500 focus:border-amber-300 focus:outline-none"
                  />
                </div>
              )}

              {activeCategory === 'offers' && active.stage === 'Offer Accepted' && (
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#55E6A5]/35 bg-[#0B1E1B] p-4">
                  <div>
                    <p className="font-display text-sm font-bold text-[#55E6A5]">
                      Accepted — You chose {active.company}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-300">
                      Synced cleanly to your Career Journey Graph.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => declineOrRejectApplication(active.id, `Withdrew from ${active.company}`)}
                    className="h-9 rounded-lg border border-white/15 px-3.5 text-xs text-slate-200 hover:border-rose-400/40 hover:text-rose-300"
                  >
                    Withdraw
                  </button>
                </div>
              )}

              {activeCategory === 'closed' && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#090D16] p-4 text-xs text-slate-300">
                  <div>
                    <p className="font-medium text-white">
                      Closed role ·{' '}
                      <span className="font-mono tabular-nums text-amber-300">
                        {getResetHoursLeft(active)}h left to reset
                      </span>
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      After {closedResetHours} hours this clears from active counts and stays searchable inside Archived History.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setApplicationApprovalStatus(active.id, 'Applied')}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#36E0D0]/40 bg-[#36E0D0]/12 px-3 text-[11px] font-semibold text-[#36E0D0] hover:bg-[#36E0D0]/22"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Reset to Applied</span>
                  </button>
                </div>
              )}

              {/* Notes & Cover Letter Summary */}
              <div className="grid gap-3 border-t border-white/[0.07] pt-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-400">
                    Application summary sent
                  </label>
                  <textarea
                    rows={3}
                    value={active.tailoredSummary}
                    onChange={(e) => editApplicationContent(active.id, { tailoredSummary: e.target.value })}
                    className="w-full rounded-lg border border-white/10 bg-[#090D16] px-3 py-2 text-xs leading-relaxed text-slate-200 focus:border-[#4DA3FF] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-400">
                    Recruiter &amp; interview notes
                  </label>
                  <textarea
                    rows={3}
                    value={active.recruiterNotes || ''}
                    onChange={(e) => updateApplicationMeta(active.id, { recruiterNotes: e.target.value })}
                    placeholder="Add call notes, feedback, or next interview date…"
                    className="w-full rounded-lg border border-white/10 bg-[#090D16] px-3 py-2 text-xs leading-relaxed text-slate-200 placeholder:text-slate-600 focus:border-[#4DA3FF] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                <input
                  value={active.recruiterName || ''}
                  onChange={(e) => updateApplicationMeta(active.id, { recruiterName: e.target.value })}
                  placeholder="Recruiter name"
                  className="h-9 rounded-lg border border-white/10 bg-[#090D16] px-2.5 text-xs text-white placeholder:text-slate-600 focus:border-[#4DA3FF] focus:outline-none"
                />
                <input
                  type="date"
                  value={active.followUpDate || ''}
                  onChange={(e) => updateApplicationMeta(active.id, { followUpDate: e.target.value })}
                  className="h-9 rounded-lg border border-white/10 bg-[#090D16] px-2.5 text-xs text-white focus:border-[#4DA3FF] focus:outline-none"
                />
              </div>
            </section>
          )}
        </div>
      )}

      {/* Single-Offer Switch Confirmation Modal */}
      {switchModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[65] flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm"
          onClick={() => setSwitchModal(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-panel-enter w-full max-w-md rounded-2xl border border-white/12 bg-[#0E1422] p-6 shadow-2xl"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300">
              <ArrowLeftRight className="h-5 w-5" />
            </div>
            <h3 className="mt-3 font-display text-lg font-bold text-white">
              Switch your accepted offer?
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              You can only hold one accepted offer at a time. Switching to{' '}
              <strong className="text-white">{switchModal.target.company}</strong> marks{' '}
              <strong className="text-white">{switchModal.current.company}</strong> as declined and
              updates your Career Journey Graph.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setSwitchModal(null)}
                className="h-9 rounded-lg border border-white/12 px-4 text-xs font-medium text-slate-200 hover:bg-white/[0.06]"
              >
                Keep {switchModal.current.company}
              </button>
              <button
                type="button"
                onClick={() => {
                  acceptOffer(switchModal.target.id, { switchFromExisting: true });
                  setSwitchModal(null);
                }}
                className="h-9 rounded-lg bg-[#55E6A5] px-4 text-xs font-bold text-[#060A14] hover:bg-[#72EBB5]"
              >
                Switch to {switchModal.target.company}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Explicit Gmail Follow-Up Confirmation Modal */}
      {followUpModalApp && (
        <FollowUpSendModal
          application={followUpModalApp}
          candidateName={profile.fullName || 'Candidate'}
          gmailConnected={gmailConnected}
          gmailEmail={gmailEmail}
          onConnectGmail={connectAndSyncGmail}
          onSend={(payload) => sendFollowUpViaGmail(followUpModalApp.id, payload)}
          onClose={() => setFollowUpModalApp(null)}
        />
      )}

      {/* Permanent Backend-Synced Archived History Modal */}
      {archiveModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Archived application history"
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 px-4 backdrop-blur-sm"
          onClick={() => setArchiveModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-panel-enter flex max-h-[82vh] w-full max-w-2xl flex-col rounded-2xl border border-white/12 bg-[#0E1422] p-5 shadow-2xl sm:p-6"
          >
            <div className="flex items-start justify-between gap-3 border-b border-white/[0.08] pb-3">
              <div>
                <h3 className="font-display text-lg font-bold text-white">Archived History</h3>
                <p className="text-xs text-slate-400">
                  Closed and expired roles older than {closedResetHours} hours stay saved here so active counts stay clean.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setArchiveModalOpen(false)}
                aria-label="Close archive"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.08] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="relative mt-3">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <input
                value={archiveQuery}
                onChange={(e) => setArchiveQuery(e.target.value)}
                placeholder="Search archived companies, roles, or locations…"
                className="h-9 w-full rounded-lg border border-white/12 bg-[#070B14] pl-9 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-[#36E0D0] focus:outline-none"
              />
            </div>

            <div className="custom-scroll mt-3 flex-1 divide-y divide-white/[0.06] overflow-y-auto pr-1">
              {filteredArchived.length === 0 ? (
                <p className="py-10 text-center text-xs text-slate-400">
                  {archivedClosedApps.length === 0
                    ? 'No archived roles yet. Closed roles move here automatically after 48 hours.'
                    : 'No archived applications match your search.'}
                </p>
              ) : (
                filteredArchived.map((app) => (
                  <div key={app.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-sm font-semibold text-white">
                        {app.company} — {app.role}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {app.location || app.workMode} · Closed {app.closedAt?.slice(0, 10) || app.updatedAt}
                        {app.followUpCount ? ` · ${app.followUpCount} follow-up${app.followUpCount > 1 ? 's' : ''}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setApplicationApprovalStatus(app.id, 'Applied');
                        setArchiveModalOpen(false);
                      }}
                      className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-white/15 px-3 text-[11px] font-medium text-slate-200 hover:border-[#36E0D0]/50 hover:text-[#36E0D0]"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Reopen</span>
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

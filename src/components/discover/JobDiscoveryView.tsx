import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  BrainCircuit,
  Building2,
  ClipboardPaste,
  ExternalLink,
  Globe,
  Loader2,
  Mail,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import type {
  ExternalPlatformId,
  JobSource,
  LivePlatformId,
  NoticePeriodOption,
  RoleFunction,
  RoleLevel,
  WorkMode,
} from '../../types/career';
import { useCareerStore } from '../../store/useCareerStore';
import { formatSalaryRange } from '../../data/sampleData';
import { safeExternalUrl } from '../../utils/resumeExport';
import { ALL_ROLE_LEVELS, ROLE_FUNCTIONS } from '../../utils/roleTaxonomy';
import {
  SUGGESTED_ATS_BOARDS,
  buildExternalPlatformLinks,
  type AtsProvider,
} from '../../services/jobConnectors';
import { CompanyMark } from '../CompanyMark';
import { AllPlatformsHub } from './AllPlatformsHub';

interface JobDiscoveryViewProps {
  isMobileMode?: boolean;
}

const MATCH_PRESETS = [
  { label: 'All', value: 0 },
  { label: '50%+', value: 50 },
  { label: '70%+', value: 70 },
  { label: '85%+', value: 85 },
];
const WORK_MODES: Array<'All' | WorkMode> = ['All', 'Remote', 'Hybrid', 'Onsite'];
const NOTICE_PERIODS: NoticePeriodOption[] = ['Any', 'Immediate', '15 days', '30 days', '60 days', '90 days'];
const FRESHNESS_OPTIONS = [
  { label: 'Any time', days: 30 },
  { label: '24h', days: 1 },
  { label: '3 days', days: 3 },
  { label: '7 days', days: 7 },
];
const CONNECTABLE_PLATFORMS: Array<{ id: LivePlatformId; label: string }> = [
  { id: 'remotive', label: 'Remotive' },
  { id: 'arbeitnow', label: 'Arbeitnow' },
  { id: 'remoteok', label: 'RemoteOK' },
  { id: 'jobicy', label: 'Jobicy' },
  { id: 'greenhouse', label: 'Greenhouse' },
  { id: 'lever', label: 'Lever' },
  { id: 'ashby', label: 'Ashby' },
];

export function JobDiscoveryView({ isMobileMode = false }: JobDiscoveryViewProps) {
  const {
    profile,
    liveJobs,
    jobFeedMode,
    setJobFeedMode,
    isSearchingJobs,
    jobSearchError,
    jobWarnings,
    scanAllConnectedPlatforms,
    fetchAtsBoardJobs,
    connectedPlatforms,
    toggleConnectedPlatform,
    savedWatchlist,
    importExternalJobFromText,
    launchRealityCheckForJobs,
    openPreflightForJob,
    filteredJobs,
    filters,
    setFilters,
    resetFilters,
    currency,
    privacyBlur,
    savedJobIds,
    toggleSaveJob,
    skippedJobIds,
    skipJob,
    resetSkippedJobs,
    applications,
    setImportModalOpen,
    syncJobAlertsFromGmail,
    isSyncingAlerts,
  } = useCareerStore();

  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [filtersPanelOpen, setFiltersPanelOpen] = useState(false);
  const [platformsHubOpen, setPlatformsHubOpen] = useState(false);
  const [panelTab, setPanelTab] = useState<'filters' | 'platforms' | 'paste-jd'>('filters');
  const [focusedExternalPortal, setFocusedExternalPortal] = useState<ExternalPlatformId | null>(null);
  const [atsProvider, setAtsProvider] = useState<AtsProvider>('greenhouse');
  const [atsSlug, setAtsSlug] = useState('stripe');
  const [extCompany, setExtCompany] = useState('');
  const [extRole, setExtRole] = useState('');
  const [extLocation, setExtLocation] = useState('');
  const [extUrl, setExtUrl] = useState('');
  const [extJdText, setExtJdText] = useState('');
  const [searchInput, setSearchInput] = useState(filters.searchQuery || '');
  const listTopRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!selectedJobId && filteredJobs.length > 0) {
      setSelectedJobId(filteredJobs[0].job.id);
    } else if (
      selectedJobId &&
      !filteredJobs.some((item) => item.job.id === selectedJobId) &&
      filteredJobs.length > 0
    ) {
      setSelectedJobId(filteredJobs[0].job.id);
    }
  }, [filteredJobs, selectedJobId]);

  const appliedMap = useMemo(
    () => new Map(applications.map((a) => [a.jobId, a])),
    [applications]
  );

  const mobileStack = useMemo(
    () => filteredJobs.filter((item) => !skippedJobIds.includes(item.job.id)),
    [filteredJobs, skippedJobIds]
  );

  const activeDesktopScored =
    filteredJobs.find((s) => s.job.id === selectedJobId) ?? filteredJobs[0] ?? null;
  const activeApplyUrl = safeExternalUrl(activeDesktopScored?.job.applyUrl);

  const externalPlatformLinks = useMemo(
    () =>
      buildExternalPlatformLinks({
        query:
          searchInput ||
          (filters.roleFunction && filters.roleFunction !== 'All' ? filters.roleFunction : '') ||
          profile.targetRoles?.[0] ||
          profile.coreSkills.slice(0, 2).join(' '),
        location: filters.country === 'India' ? 'India' : '',
        workMode: filters.workMode,
        roleLevel: filters.roleLevel,
      }),
    [searchInput, filters.roleFunction, filters.roleLevel, profile.targetRoles, profile.coreSkills, filters.country, filters.workMode]
  );

  const activeFilterChips = useMemo(() => {
    const chips: Array<{ id: string; label: string; onRemove: () => void }> = [];
    if (filters.workMode !== 'All') {
      chips.push({ id: 'mode', label: filters.workMode, onRemove: () => setFilters((f) => ({ ...f, workMode: 'All' })) });
    }
    if (filters.roleFunction && filters.roleFunction !== 'All') {
      chips.push({ id: 'func', label: filters.roleFunction, onRemove: () => setFilters((f) => ({ ...f, roleFunction: 'All' })) });
    }
    if (filters.roleLevel !== 'All') {
      chips.push({ id: 'level', label: filters.roleLevel, onRemove: () => setFilters((f) => ({ ...f, roleLevel: 'All' })) });
    }
    if (filters.country !== 'All') {
      chips.push({ id: 'country', label: filters.country, onRemove: () => setFilters((f) => ({ ...f, country: 'All' })) });
    }
    if (filters.freshnessDays < 30) {
      chips.push({ id: 'fresh', label: `≤ ${filters.freshnessDays}d`, onRemove: () => setFilters((f) => ({ ...f, freshnessDays: 30 })) });
    }
    if (filters.noticePeriod && filters.noticePeriod !== 'Any') {
      chips.push({ id: 'notice', label: `Notice: ${filters.noticePeriod}`, onRemove: () => setFilters((f) => ({ ...f, noticePeriod: 'Any', strictNoticeFilter: false })) });
    }
    if (filters.hideUndisclosedSalary) {
      chips.push({ id: 'undisclosed', label: 'Salary disclosed', onRemove: () => setFilters((f) => ({ ...f, hideUndisclosedSalary: false })) });
    }
    if (filters.antiGhostOnly) {
      chips.push({ id: 'ats', label: 'Direct ATS', onRemove: () => setFilters((f) => ({ ...f, antiGhostOnly: false })) });
    }
    if (filters.equityOnly) {
      chips.push({ id: 'equity', label: 'ESOP/Equity', onRemove: () => setFilters((f) => ({ ...f, equityOnly: false })) });
    }
    if (filters.visaOnly) {
      chips.push({ id: 'visa', label: 'Visa', onRemove: () => setFilters((f) => ({ ...f, visaOnly: false })) });
    }
    if (filters.selectedSources && filters.selectedSources.length > 0) {
      chips.push({
        id: 'sources',
        label: `Source: ${filters.selectedSources.join(', ')}`,
        onRemove: () => setFilters((f) => ({ ...f, selectedSources: [] })),
      });
    }
    return chips;
  }, [filters, setFilters]);

  const toggleSourceFilter = (src: JobSource) => {
    setFocusedExternalPortal(null);
    setFilters((f) => {
      const curr = f.selectedSources ?? [];
      const exists = curr.includes(src);
      return {
        ...f,
        selectedSources: exists ? curr.filter((x) => x !== src) : [...curr, src],
      };
    });
  };

  const activeExternalLink = useMemo(
    () => (focusedExternalPortal ? externalPlatformLinks.find((l) => l.id === focusedExternalPortal) ?? null : null),
    [focusedExternalPortal, externalPlatformLinks]
  );

  const handleRunScan = (e?: React.FormEvent) => {
    e?.preventDefault();
    setFilters((f) => ({ ...f, searchQuery: searchInput }));
    void scanAllConnectedPlatforms(searchInput);
  };

  const handleImportExternalJd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!extCompany.trim() || !extRole.trim()) return;
    importExternalJobFromText({
      company: extCompany,
      role: extRole,
      location: extLocation,
      applyUrl: extUrl,
      jdText: extJdText,
    });
    setFiltersPanelOpen(false);
    setExtCompany('');
    setExtRole('');
    setExtLocation('');
    setExtUrl('');
    setExtJdText('');
  };

  const salaryClass = privacyBlur ? 'privacy-blur' : 'privacy-blur-active';
  const fitTone = (score: number) =>
    score >= 75
      ? 'text-[#55E6A5] bg-[#55E6A5]/12 border-[#55E6A5]/30'
      : score >= 55
        ? 'text-[#36E0D0] bg-[#36E0D0]/12 border-[#36E0D0]/30'
        : 'text-amber-300 bg-amber-400/12 border-amber-400/30';

  /* Slim, single-row top bar so jobs appear IMMEDIATELY above the fold */
  const compactToolbar = (
    <div ref={listTopRef} className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-baseline gap-2.5">
          <h1 className="font-display text-xl font-extrabold tracking-tight text-white sm:text-2xl">
            Matched Jobs
          </h1>
          <span className="font-mono text-xs text-[#36E0D0]">
            {filteredJobs.length} roles · {jobFeedMode === 'live' && liveJobs.length > 0 ? 'Live' : 'Preview'}
          </span>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#0D1424] p-0.5 text-[11px]">
          <button
            type="button"
            onClick={() => setJobFeedMode('live')}
            className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
              jobFeedMode === 'live' ? 'bg-[#55E6A5]/20 text-[#55E6A5]' : 'text-slate-400 hover:text-white'
            }`}
          >
            Live ({liveJobs.length})
          </button>
          <button
            type="button"
            onClick={() => setJobFeedMode('preview')}
            className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
              jobFeedMode === 'preview' ? 'bg-white/12 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Sample
          </button>
        </div>
      </div>

      {/* Single compact search + % match chips + collapsible Filters toggle */}
      <form
        onSubmit={handleRunScan}
        className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/[0.08] bg-[#101827]/85 p-2 backdrop-blur-xl"
      >
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              setFilters((f) => ({ ...f, searchQuery: e.target.value }));
            }}
            placeholder="Role, skill, or Boolean query (optional)…"
            className="h-9 w-full rounded-xl bg-[#070B14] pl-9 pr-3 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-[#4DA3FF]/60"
          />
        </div>

        {/* Instant % Match Chips */}
        <div className="flex items-center gap-1 rounded-xl bg-[#070B14] p-0.5">
          {MATCH_PRESETS.map((p) => {
            const active =
              p.value === 0
                ? filters.minMatchScore <= 30
                : filters.minMatchScore === p.value;
            return (
              <button
                key={p.label}
                type="button"
                onClick={() => setFilters((f) => ({ ...f, minMatchScore: p.value }))}
                className={`h-8 rounded-lg px-2.5 font-mono text-[11px] font-semibold transition-colors ${
                  active
                    ? 'bg-[#55E6A5]/20 text-[#55E6A5]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        <button
          type="submit"
          disabled={isSearchingJobs}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-[#4DA3FF] px-3.5 text-xs font-bold text-[#060A14] hover:bg-[#6CB5FF] disabled:opacity-60"
        >
          {isSearchingJobs ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Globe className="h-3.5 w-3.5" />}
          <span>{isSearchingJobs ? 'Scanning…' : 'Scan Jobs'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setPlatformsHubOpen((v) => !v);
            setFiltersPanelOpen(false);
          }}
          className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors ${
            platformsHubOpen
              ? 'border-[#4DA3FF]/60 bg-[#4DA3FF]/18 text-white'
              : 'border-white/10 bg-[#070B14] text-slate-300 hover:text-white'
          }`}
        >
          <Building2 className="h-3.5 w-3.5 text-[#36E0D0]" />
          <span>Platforms ({CONNECTABLE_PLATFORMS.length + externalPlatformLinks.length})</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setFiltersPanelOpen((v) => !v);
            setPlatformsHubOpen(false);
          }}
          className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors ${
            filtersPanelOpen || activeFilterChips.length > 0
              ? 'border-[#36E0D0]/50 bg-[#36E0D0]/12 text-[#36E0D0]'
              : 'border-white/10 bg-[#070B14] text-slate-300 hover:text-white'
          }`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span>Filters{activeFilterChips.length > 0 ? ` (${activeFilterChips.length})` : ''}</span>
        </button>
      </form>

      {/* Universal Role Function & Seniority Level Strip (Entry to CEO) + LinkedIn / Naukri Smart Bridge */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-[#0D1424]/80 px-3 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by role function"
            value={filters.roleFunction || 'All'}
            onChange={(e) => setFilters((f) => ({ ...f, roleFunction: e.target.value as RoleFunction }))}
            className="h-8 rounded-lg border border-white/10 bg-[#070B14] px-2.5 text-[11px] font-medium text-white focus:border-[#36E0D0] focus:outline-none"
          >
            {ROLE_FUNCTIONS.map((rf) => (
              <option key={rf.id} value={rf.id}>{rf.label}</option>
            ))}
          </select>

          <select
            aria-label="Filter by seniority level"
            value={filters.roleLevel}
            onChange={(e) => setFilters((f) => ({ ...f, roleLevel: e.target.value as 'All' | RoleLevel }))}
            className="h-8 rounded-lg border border-white/10 bg-[#070B14] px-2.5 text-[11px] font-medium text-white focus:border-[#36E0D0] focus:outline-none"
          >
            {ALL_ROLE_LEVELS.map((lv) => (
              <option key={lv.id} value={lv.id}>{lv.label}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {externalPlatformLinks
            .filter((lnk) => lnk.id === 'linkedin' || lnk.id === 'naukri')
            .map((lnk) => (
              <a
                key={lnk.id}
                href={lnk.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/12 bg-white/[0.04] px-2.5 text-[11px] font-semibold text-slate-200 transition-colors hover:border-[#4DA3FF]/50 hover:text-white"
              >
                <span>{lnk.id === 'linkedin' ? 'LinkedIn' : 'Naukri'}</span>
                <ExternalLink className="h-3 w-3 text-[#36E0D0]" />
              </a>
            ))}
          <button
            type="button"
            disabled={isSyncingAlerts}
            onClick={() => void syncJobAlertsFromGmail()}
            className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#36E0D0]/35 bg-[#36E0D0]/10 px-2.5 text-[11px] font-semibold text-[#36E0D0] transition-colors hover:bg-[#36E0D0]/20 disabled:opacity-55"
          >
            {isSyncingAlerts ? <Loader2 className="h-3 w-3 animate-spin" /> : <Mail className="h-3 w-3" />}
            <span>{isSyncingAlerts ? 'Syncing…' : 'Sync Gmail Alerts'}</span>
          </button>
        </div>
      </div>

      {/* Removable active filter pills (ONLY rendered when active) */}
      {activeFilterChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {activeFilterChips.map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={chip.onRemove}
              className="inline-flex items-center gap-1 rounded-full border border-[#4DA3FF]/35 bg-[#4DA3FF]/12 px-2.5 py-0.5 text-[10px] font-semibold text-[#B9DBFF] hover:border-rose-400/50 hover:text-rose-200"
            >
              <span>{chip.label}</span>
              <X className="h-2.5 w-2.5" />
            </button>
          ))}
          <button
            type="button"
            onClick={resetFilters}
            className="ml-1 inline-flex items-center gap-1 text-[10px] text-slate-400 hover:text-white"
          >
            <RotateCcw className="h-2.5 w-2.5" /> Reset
          </button>
        </div>
      )}

      {platformsHubOpen && (
        <AllPlatformsHub
          connectedPlatforms={connectedPlatforms}
          onTogglePlatform={toggleConnectedPlatform}
          externalLinks={externalPlatformLinks}
          isSearching={isSearchingJobs}
          isSyncingAlerts={isSyncingAlerts}
          onScanAll={() => void scanAllConnectedPlatforms(searchInput)}
          onSyncGmailAlerts={() => void syncJobAlertsFromGmail()}
          onImportAtsBoard={(provider, slug) => void fetchAtsBoardJobs(provider, slug, searchInput)}
          onQuickTrackExternal={(platformLabel, prefillUrl) => {
            setPlatformsHubOpen(false);
            setExtUrl(prefillUrl);
            setExtJdText(`Applied / discovered via ${platformLabel}.`);
            setPanelTab('paste-jd');
            setFiltersPanelOpen(true);
          }}
          onClose={() => setPlatformsHubOpen(false)}
        />
      )}

      {/* Collapsible Drawer: Filters | Platforms & ATS | Paste JD */}
      {filtersPanelOpen && (
        <div className="animate-panel-enter space-y-3 rounded-2xl border border-white/12 bg-[#0D1526]/98 p-4 shadow-2xl">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] pb-2.5">
            <div className="flex gap-1">
              {[
                { id: 'filters' as const, label: 'Filters' },
                { id: 'platforms' as const, label: `Platforms & ATS (${connectedPlatforms.length})` },
                { id: 'paste-jd' as const, label: 'Paste External JD' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPanelTab(tab.id)}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                    panelTab === tab.id ? 'bg-white/12 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setFiltersPanelOpen(false)}
              className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {panelTab === 'filters' && (
            <div className="space-y-3 text-xs">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <label className="block">
                  <span className="mb-1 block text-[11px] text-slate-400">Work Mode</span>
                  <select
                    value={filters.workMode}
                    onChange={(e) => setFilters((f) => ({ ...f, workMode: e.target.value as 'All' | WorkMode }))}
                    className="h-8 w-full rounded-lg border border-white/10 bg-[#070B14] px-2.5 text-xs text-white"
                  >
                    {WORK_MODES.map((m) => <option key={m} value={m}>{m}</option>)}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-[11px] text-slate-400">Level</span>
                  <select
                    value={filters.roleLevel}
                    onChange={(e) => setFilters((f) => ({ ...f, roleLevel: e.target.value as 'All' | RoleLevel }))}
                    className="h-8 w-full rounded-lg border border-white/10 bg-[#070B14] px-2.5 text-xs text-white"
                  >
                    {ALL_ROLE_LEVELS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-[11px] text-slate-400">Region</span>
                  <select
                    value={filters.country}
                    onChange={(e) => setFilters((f) => ({ ...f, country: e.target.value }))}
                    className="h-8 w-full rounded-lg border border-white/10 bg-[#070B14] px-2.5 text-xs text-white"
                  >
                    {['All', 'India', 'International'].map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-[11px] text-slate-400">Posted</span>
                  <select
                    value={filters.freshnessDays}
                    onChange={(e) => setFilters((f) => ({ ...f, freshnessDays: Number(e.target.value) }))}
                    className="h-8 w-full rounded-lg border border-white/10 bg-[#070B14] px-2.5 text-xs text-white"
                  >
                    {FRESHNESS_OPTIONS.map((o) => <option key={o.days} value={o.days}>{o.label}</option>)}
                  </select>
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <label className="flex items-center gap-2 text-[11px] text-slate-300">
                  <span>Min Match:</span>
                  <input
                    type="range"
                    min={0}
                    max={90}
                    step={5}
                    value={filters.minMatchScore}
                    onChange={(e) => setFilters((f) => ({ ...f, minMatchScore: Number(e.target.value) }))}
                    className="w-24 accent-[#55E6A5]"
                  />
                  <span className="font-mono font-bold text-[#55E6A5]">{filters.minMatchScore}%</span>
                </label>
                <label className="flex items-center gap-1.5 text-[11px] text-slate-300">
                  <span>Notice:</span>
                  <select
                    value={filters.noticePeriod || 'Any'}
                    onChange={(e) => setFilters((f) => ({ ...f, noticePeriod: e.target.value as NoticePeriodOption }))}
                    className="h-7 rounded-md border border-white/10 bg-[#070B14] px-2 text-[11px] text-white"
                  >
                    {NOTICE_PERIODS.map((np) => <option key={np} value={np}>{np}</option>)}
                  </select>
                </label>
                {[
                  { key: 'hideUndisclosedSalary' as const, label: 'Disclosed salary' },
                  { key: 'antiGhostOnly' as const, label: 'Direct ATS only' },
                  { key: 'equityOnly' as const, label: 'ESOP / Equity' },
                  { key: 'visaOnly' as const, label: 'Visa sponsorship' },
                ].map((tog) => (
                  <label key={tog.key} className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-slate-300">
                    <input
                      type="checkbox"
                      checked={Boolean(filters[tog.key])}
                      onChange={(e) => setFilters((f) => ({ ...f, [tog.key]: e.target.checked }))}
                      className="accent-[#4DA3FF]"
                    />
                    <span>{tog.label}</span>
                  </label>
                ))}
              </div>

              {/* Explicit App / Platform Picker (choose exactly which platform to search) */}
              <div className="space-y-2 border-t border-white/[0.06] pt-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-slate-200">
                    Filter by Platform (Live In-App Feeds)
                  </span>
                  {(filters.selectedSources?.length ?? 0) > 0 && (
                    <button
                      type="button"
                      onClick={() => setFilters((f) => ({ ...f, selectedSources: [] }))}
                      className="text-[10px] text-[#4DA3FF] hover:underline"
                    >
                      Show all sources
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {CONNECTABLE_PLATFORMS.map((p) => {
                    const selected = filters.selectedSources?.includes(p.id) ?? false;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => toggleSourceFilter(p.id)}
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                          selected
                            ? 'border-[#4DA3FF]/60 bg-[#4DA3FF]/18 text-white'
                            : 'border-white/10 bg-[#070B14] text-slate-400 hover:text-white'
                        }`}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>

                <div className="pt-1.5">
                  <span className="mb-1.5 block text-[11px] font-semibold text-slate-200">
                    Or Open Pre-Filled Search on a Specific Job App
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {externalPlatformLinks.map((lnk) => {
                      const act = focusedExternalPortal === lnk.id;
                      return (
                        <button
                          key={lnk.id}
                          type="button"
                          onClick={() => setFocusedExternalPortal(act ? null : lnk.id)}
                          className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                            act
                              ? 'border-[#55E6A5]/60 bg-[#55E6A5]/15 text-[#55E6A5]'
                              : 'border-white/10 bg-[#070B14] text-slate-300 hover:border-white/25'
                          }`}
                        >
                          {lnk.label}
                          <span className="ml-1 text-[9px] text-slate-500">{lnk.region === 'India' ? 'IN' : ''}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {panelTab === 'platforms' && (
            <div className="space-y-3 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[11px] text-slate-400">Included in Scan:</span>
                {CONNECTABLE_PLATFORMS.map((p) => {
                  const on = connectedPlatforms.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => toggleConnectedPlatform(p.id)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                        on
                          ? 'border-[#36E0D0]/50 bg-[#36E0D0]/15 text-[#36E0D0]'
                          : 'border-white/10 bg-white/[0.03] text-slate-400'
                      }`}
                    >
                      {p.label}
                    </button>
                  );
                })}
                <span className="ml-auto font-mono text-[10px] text-slate-500">
                  {savedWatchlist.length} watchlist boards
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                <select
                  value={atsProvider}
                  onChange={(e) => setAtsProvider(e.target.value as AtsProvider)}
                  className="h-8 rounded-lg border border-white/12 bg-[#070B14] px-2.5 text-xs text-white"
                >
                  <option value="greenhouse">Greenhouse</option>
                  <option value="lever">Lever</option>
                  <option value="ashby">Ashby</option>
                </select>
                <input
                  value={atsSlug}
                  onChange={(e) => setAtsSlug(e.target.value)}
                  placeholder="Company board handle (e.g. stripe)"
                  className="h-8 min-w-[160px] flex-1 rounded-lg border border-white/12 bg-[#070B14] px-3 text-xs text-white"
                />
                <button
                  type="button"
                  disabled={isSearchingJobs || !atsSlug.trim()}
                  onClick={() => void fetchAtsBoardJobs(atsProvider, atsSlug.trim(), searchInput)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#36E0D0] px-3 text-xs font-bold text-[#060A14] disabled:opacity-50"
                >
                  <Building2 className="h-3.5 w-3.5" />
                  <span>Import Board</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5">
                <div className="flex flex-wrap gap-1.5">
                  {SUGGESTED_ATS_BOARDS.map((preset) => (
                    <button
                      key={`${preset.provider}-${preset.slug}`}
                      type="button"
                      onClick={() => void fetchAtsBoardJobs(preset.provider, preset.slug)}
                      className="rounded-md border border-white/10 bg-white/[0.03] px-2 py-0.5 text-[10px] text-slate-300 hover:border-[#36E0D0]/45 hover:text-white"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {externalPlatformLinks.map((lnk) => (
                    <a
                      key={lnk.id}
                      href={lnk.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium text-slate-200 hover:border-[#4DA3FF]/45"
                    >
                      <span>{lnk.label}</span>
                      <ExternalLink className="h-2.5 w-2.5 text-[#36E0D0]" />
                    </a>
                  ))}
                </div>
              </div>
            </div>
          )}

          {panelTab === 'paste-jd' && (
            <form onSubmit={handleImportExternalJd} className="space-y-2.5">
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <input required value={extCompany} onChange={(e) => setExtCompany(e.target.value)} placeholder="Company *" className="h-8 rounded-lg border border-white/12 bg-[#070B14] px-2.5 text-xs text-white" />
                <input required value={extRole} onChange={(e) => setExtRole(e.target.value)} placeholder="Role title *" className="h-8 rounded-lg border border-white/12 bg-[#070B14] px-2.5 text-xs text-white" />
                <input value={extLocation} onChange={(e) => setExtLocation(e.target.value)} placeholder="Location" className="h-8 rounded-lg border border-white/12 bg-[#070B14] px-2.5 text-xs text-white" />
                <input value={extUrl} onChange={(e) => setExtUrl(e.target.value)} placeholder="Job URL (optional)" className="h-8 rounded-lg border border-white/12 bg-[#070B14] px-2.5 text-xs text-white" />
              </div>
              <textarea rows={3} value={extJdText} onChange={(e) => setExtJdText(e.target.value)} placeholder="Paste the job description from LinkedIn, Naukri, or Indeed…" className="w-full rounded-lg border border-white/12 bg-[#070B14] p-2.5 text-xs text-slate-200" />
              <div className="flex justify-end">
                <button type="submit" className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#9275FF] px-4 text-xs font-bold text-[#060A14]">
                  <ClipboardPaste className="h-3.5 w-3.5" />
                  <span>Import &amp; Tailor</span>
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {activeExternalLink && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#55E6A5]/30 bg-[#55E6A5]/8 px-4 py-3 text-xs">
          <div>
            <p className="font-semibold text-white">
              Focused on {activeExternalLink.label}{' '}
              <span className="font-mono text-[10px] text-[#55E6A5]">({activeExternalLink.region})</span>
            </p>
            <p className="text-[11px] text-slate-300">
              {activeExternalLink.note}. External portals do not allow third-party scraping — open directly, then paste any JD you like into &ldquo;Paste External JD&rdquo; for AI matching.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={activeExternalLink.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#55E6A5] px-3.5 text-xs font-bold text-[#060A14] hover:bg-[#73EBB6]"
            >
              <span>Search {activeExternalLink.label}</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <button
              type="button"
              onClick={() => {
                setPanelTab('paste-jd');
                setFiltersPanelOpen(true);
              }}
              className="h-8 rounded-lg border border-white/15 px-3 text-xs text-slate-200 hover:bg-white/[0.06]"
            >
              Paste JD
            </button>
            <button
              type="button"
              onClick={() => setFocusedExternalPortal(null)}
              aria-label="Clear external portal focus"
              className="p-1 text-slate-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {jobSearchError && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-400/35 bg-amber-400/10 px-3 py-2 text-[11px] text-amber-200">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{jobSearchError}</span>
        </div>
      )}
      {jobWarnings.length > 0 && (
        <p className="text-[10px] text-slate-400">{jobWarnings.join(' ')}</p>
      )}
    </div>
  );

  // Mobile Swipe/Tap Deck
  if (isMobileMode) {
    const topCard = mobileStack[0] ?? null;
    const saved = topCard ? savedJobIds.includes(topCard.job.id) : false;
    const app = topCard ? appliedMap.get(topCard.job.id) : undefined;
    return (
      <div className="flex flex-col gap-3">
        {compactToolbar}
        {!topCard ? (
          <div className="rounded-2xl border border-white/[0.08] bg-[#101827]/72 p-8 text-center">
            <p className="font-display text-base font-bold text-white">Deck complete</p>
            <div className="mt-4 flex justify-center gap-2">
              <button type="button" onClick={resetSkippedJobs} className="h-9 rounded-lg bg-[#4DA3FF] px-4 text-xs font-bold text-[#060A14]">Restore Deck</button>
              <button type="button" onClick={resetFilters} className="h-9 rounded-lg border border-white/12 px-4 text-xs text-slate-200">Reset Filters</button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3.5 rounded-3xl border border-white/[0.1] bg-[#101827]/88 p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <CompanyMark company={topCard.job.company} monogram={topCard.job.monogram} accentColor={topCard.job.accentColor} size="lg" />
                <div>
                  <h3 className="font-display text-lg font-bold text-white">{topCard.job.company}</h3>
                  <p className="text-xs text-slate-300">{topCard.job.role}</p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    {topCard.job.workMode} · {topCard.job.location}
                  </p>
                </div>
              </div>
              <span className={`rounded-lg border px-2 py-1 font-mono text-sm font-bold ${fitTone(topCard.match.total)}`}>
                {topCard.match.total}%
              </span>
            </div>
            <p className={`text-xs font-mono text-slate-200 ${salaryClass}`}>
              {topCard.job.salaryDisclosed !== false
                ? formatSalaryRange(topCard.job.salaryMin, topCard.job.salaryMax, currency)
                : 'Salary undisclosed'}
            </p>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => skipJob(topCard.job.id)} aria-label="Skip role" className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/12 text-slate-300">
                <X className="h-5 w-5" />
              </button>
              <button type="button" onClick={() => toggleSaveJob(topCard.job.id)} aria-label="Save role" className={`flex h-11 w-11 items-center justify-center rounded-xl border ${saved ? 'border-[#36E0D0]/50 bg-[#36E0D0]/15 text-[#36E0D0]' : 'border-white/12 text-slate-300'}`}>
                <Bookmark className="h-5 w-5" fill={saved ? 'currentColor' : 'none'} />
              </button>
              <button
                type="button"
                onClick={() => openPreflightForJob(topCard.job.id)}
                className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#4DA3FF] px-4 text-xs font-bold text-[#060A14]"
              >
                <Sparkles className="h-4 w-4" />
                <span>{app?.appliedAt ? 'View Applied Pack' : 'Preview & 1-Click Apply'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3.5">
      {compactToolbar}

      {jobFeedMode === 'live' && liveJobs.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.08] bg-[#101827]/72 p-10 text-center">
          <Globe className="mx-auto h-7 w-7 text-[#36E0D0]" />
          <p className="mt-2 font-display text-base font-bold text-white">Ready to match live jobs to your resume</p>
          <p className="mt-1 text-xs text-slate-400">
            Click Scan Jobs above — or upload your resume so the bot scores roles for you automatically.
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <button type="button" onClick={() => void scanAllConnectedPlatforms()} className="h-9 rounded-xl bg-[#4DA3FF] px-5 text-xs font-bold text-[#060A14]">
              Scan Live Jobs
            </button>
            <button type="button" onClick={() => setImportModalOpen(true)} className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/15 px-4 text-xs font-semibold text-white">
              <Upload className="h-3.5 w-3.5" /> Upload Resume
            </button>
          </div>
        </div>
      ) : filteredJobs.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.08] bg-[#101827]/70 p-10 text-center">
          <p className="font-display text-base font-bold text-white">No jobs above {filters.minMatchScore}% match with current filters</p>
          <div className="mt-4 flex justify-center gap-2">
            <button type="button" onClick={() => setFilters((f) => ({ ...f, minMatchScore: Math.max(0, f.minMatchScore - 15) }))} className="h-9 rounded-xl bg-[#36E0D0] px-4 text-xs font-bold text-[#060A14]">
              Lower Match %
            </button>
            <button type="button" onClick={resetFilters} className="h-9 rounded-xl border border-white/15 px-4 text-xs font-semibold text-white">
              Show All Jobs
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_390px]">
          {/* Immediately visible matched job cards */}
          <div className="custom-scroll flex flex-col gap-2.5 lg:max-h-[calc(100vh-14.5rem)] lg:overflow-y-auto lg:pr-1">
            {filteredJobs.map(({ job, match }) => {
              const isSel = activeDesktopScored?.job.id === job.id;
              const isSaved = savedJobIds.includes(job.id);
              const existingApp = appliedMap.get(job.id);
              return (
                <div
                  key={job.id}
                  onClick={() => setSelectedJobId(job.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setSelectedJobId(job.id); }}
                  className={`flex cursor-pointer flex-col gap-2.5 rounded-xl border p-3.5 transition-all sm:flex-row sm:items-center sm:justify-between ${
                    isSel
                      ? 'border-[#4DA3FF]/55 bg-[#141F33]/95 shadow-lg'
                      : 'border-white/[0.07] bg-[#101827]/70 hover:border-white/20'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <CompanyMark company={job.company} monogram={job.monogram} accentColor={job.accentColor} />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 text-xs">
                        <span className="font-display text-sm font-bold text-white">{job.company}</span>
                        {job.antiGhostVerified && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[#36E0D0]">
                            <ShieldCheck className="h-3 w-3" /> Direct
                          </span>
                        )}
                        <span className="text-[10px] text-slate-500">{job.postedLabel}</span>
                        {existingApp?.appliedAt && (
                          <span className="text-[10px] font-semibold text-[#55E6A5]">· Applied</span>
                        )}
                      </div>
                      <p className="truncate text-xs font-medium text-slate-200">{job.role}</p>
                      <p className="mt-0.5 truncate font-mono text-[11px] text-slate-400">
                        <span className={salaryClass}>
                          {job.salaryDisclosed !== false
                            ? formatSalaryRange(job.salaryMin, job.salaryMax, currency)
                            : 'Undisclosed'}
                        </span>
                        {' · '}
                        {job.workMode}
                        {' · '}
                        {job.location}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2 sm:flex-col sm:items-end">
                    <div className="flex items-center gap-1.5">
                      {isSaved && <Bookmark className="h-3.5 w-3.5 text-[#36E0D0]" fill="currentColor" />}
                      <span className={`rounded-lg border px-2 py-0.5 font-mono text-xs font-bold ${fitTone(match.total)}`}>
                        {match.total}% match
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openPreflightForJob(job.id);
                      }}
                      className="inline-flex h-7 items-center gap-1 rounded-lg bg-[#4DA3FF] px-3 text-[11px] font-bold text-[#060A14] hover:bg-[#6CB5FF]"
                    >
                      <Sparkles className="h-3 w-3" />
                      <span>{existingApp?.appliedAt ? 'View Pack' : 'Preview & Apply'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right sticky instant preview pane */}
          {activeDesktopScored && (
            <aside className="sticky top-20 flex flex-col gap-3.5 rounded-2xl border border-white/[0.08] bg-[#101827]/88 p-5 backdrop-blur-xl">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className={`inline-block rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold ${fitTone(activeDesktopScored.match.total)}`}>
                    {activeDesktopScored.match.total}% Match
                  </span>
                  <h3 className="mt-1.5 truncate font-display text-lg font-bold text-white">
                    {activeDesktopScored.job.company}
                  </h3>
                  <p className="truncate text-xs text-slate-300">{activeDesktopScored.job.role}</p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleSaveJob(activeDesktopScored.job.id)}
                  aria-label="Save job"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 text-slate-300 hover:bg-white/[0.08]"
                >
                  <Bookmark className="h-4 w-4" fill={savedJobIds.includes(activeDesktopScored.job.id) ? '#36E0D0' : 'none'} />
                </button>
              </div>

              <p className="line-clamp-4 text-xs leading-relaxed text-slate-300">
                {activeDesktopScored.job.jdSummary}
              </p>

              <div className="space-y-1.5 border-y border-white/[0.06] py-3 text-[11px]">
                <p className="text-slate-200">{activeDesktopScored.match.explanation}</p>
                <p className="text-[#55E6A5]">
                  Matched: {activeDesktopScored.match.matchedKeywords.join(', ') || '—'}
                </p>
                {activeDesktopScored.match.missingKeywords.length > 0 && (
                  <p className="text-amber-300">
                    Missing: {activeDesktopScored.match.missingKeywords.join(', ')}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => openPreflightForJob(activeDesktopScored.job.id)}
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#4DA3FF] px-4 text-xs font-bold text-[#060A14] hover:bg-[#6CB5FF]"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>One-Click Preview &amp; Apply</span>
                </button>
                <button
                  type="button"
                  onClick={() => launchRealityCheckForJobs([activeDesktopScored.job.id])}
                  className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-[#9275FF]/40 bg-[#9275FF]/12 px-4 text-xs font-semibold text-[#DDD6FE] hover:bg-[#9275FF]/22"
                >
                  <BrainCircuit className="h-3.5 w-3.5 text-[#A78BFA]" />
                  <span>Reality AI: Should I Apply?</span>
                </button>
                {activeApplyUrl && (
                  <a
                    href={activeApplyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-xl text-[11px] font-medium text-slate-400 hover:bg-white/[0.05] hover:text-white"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Open Original Posting</span>
                  </a>
                )}
              </div>
            </aside>
          )}
        </div>
      )}
    </div>
  );
}

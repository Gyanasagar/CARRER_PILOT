import { useState } from 'react';
import {
  Building2,
  Check,
  ExternalLink,
  Globe,
  Loader2,
  Mail,
  Plus,
  X,
} from 'lucide-react';
import type { LivePlatformId } from '../../types/career';
import type { AtsProvider, ExternalPlatformLink } from '../../services/jobConnectors';
import { SUGGESTED_ATS_BOARDS } from '../../services/jobConnectors';

const LIVE_FEED_META: Array<{ id: LivePlatformId; label: string; desc: string }> = [
  { id: 'remotive', label: 'Remotive', desc: 'Global remote roles' },
  { id: 'arbeitnow', label: 'Arbeitnow', desc: 'Global & EU direct' },
  { id: 'remoteok', label: 'RemoteOK', desc: 'Live remote tech & ops' },
  { id: 'jobicy', label: 'Jobicy', desc: 'Verified remote listings' },
  { id: 'greenhouse', label: 'Greenhouse', desc: 'Direct company ATS' },
  { id: 'lever', label: 'Lever', desc: 'Direct company ATS' },
  { id: 'ashby', label: 'Ashby', desc: 'Direct startup ATS' },
];

interface AllPlatformsHubProps {
  connectedPlatforms: LivePlatformId[];
  onTogglePlatform: (id: LivePlatformId) => void;
  externalLinks: ExternalPlatformLink[];
  isSearching: boolean;
  isSyncingAlerts: boolean;
  onScanAll: () => void;
  onSyncGmailAlerts: () => void;
  onImportAtsBoard: (provider: AtsProvider, slug: string) => void;
  onQuickTrackExternal: (platformLabel: string, prefillUrl: string) => void;
  onClose: () => void;
}

export function AllPlatformsHub({
  connectedPlatforms,
  onTogglePlatform,
  externalLinks,
  isSearching,
  isSyncingAlerts,
  onScanAll,
  onSyncGmailAlerts,
  onImportAtsBoard,
  onQuickTrackExternal,
  onClose,
}: AllPlatformsHubProps) {
  const [regionFilter, setRegionFilter] = useState<'All' | 'India' | 'Global'>('All');
  const [atsProvider, setAtsProvider] = useState<AtsProvider>('greenhouse');
  const [atsSlug, setAtsSlug] = useState('');

  const visibleExternal = externalLinks.filter((lnk) => {
    if (regionFilter === 'All') return true;
    if (regionFilter === 'India') return lnk.region === 'India' || lnk.region === 'India & Global';
    return lnk.region === 'Global' || lnk.region === 'India & Global';
  });

  const handleAddBoard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!atsSlug.trim()) return;
    onImportAtsBoard(atsProvider, atsSlug.trim().toLowerCase());
    setAtsSlug('');
  };

  return (
    <div className="animate-panel-enter space-y-5 rounded-2xl border border-white/12 bg-[#0D1526]/98 p-4 shadow-2xl sm:p-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.08] pb-3.5">
        <div>
          <h2 className="font-display text-base font-bold text-white">
            All Searching Platforms Hub ({LIVE_FEED_META.length + externalLinks.length})
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            7 live direct API/ATS feeds scanned in-app + 10 major India &amp; Global job boards pre-filled with your active role and level.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isSyncingAlerts}
            onClick={onSyncGmailAlerts}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#36E0D0]/40 bg-[#36E0D0]/12 px-3 text-[11px] font-semibold text-[#36E0D0] hover:bg-[#36E0D0]/22 disabled:opacity-55"
          >
            {isSyncingAlerts ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Mail className="h-3.5 w-3.5" />}
            <span>Sync Gmail Alerts</span>
          </button>
          <button
            type="button"
            disabled={isSearching}
            onClick={onScanAll}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#4DA3FF] px-3 text-[11px] font-bold text-[#060A14] hover:bg-[#6CB5FF] disabled:opacity-55"
          >
            {isSearching ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Globe className="h-3.5 w-3.5" />}
            <span>Scan All Live</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close platforms hub"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Section 1: 7 Live Direct Feeds */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Live Direct API &amp; ATS Feeds ({connectedPlatforms.length}/{LIVE_FEED_META.length} active)
          </span>
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {LIVE_FEED_META.map((feed) => {
            const active = connectedPlatforms.includes(feed.id);
            return (
              <button
                key={feed.id}
                type="button"
                onClick={() => onTogglePlatform(feed.id)}
                className={`flex items-start justify-between gap-2 rounded-xl border p-2.5 text-left transition-colors ${
                  active
                    ? 'border-[#55E6A5]/45 bg-[#55E6A5]/10 text-white'
                    : 'border-white/[0.08] bg-[#070B14] text-slate-400 hover:border-white/20 hover:text-slate-200'
                }`}
              >
                <div>
                  <p className="text-xs font-semibold">{feed.label}</p>
                  <p className="text-[10px] text-slate-400">{feed.desc}</p>
                </div>
                <span
                  className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                    active ? 'border-[#55E6A5] bg-[#55E6A5] text-[#060A14]' : 'border-white/20'
                  }`}
                >
                  {active && <Check className="h-2.5 w-2.5" />}
                </span>
              </button>
            );
          })}
        </div>

        {/* Connect any custom company ATS board */}
        <form onSubmit={handleAddBoard} className="flex flex-wrap items-center gap-2 pt-1">
          <select
            value={atsProvider}
            onChange={(e) => setAtsProvider(e.target.value as AtsProvider)}
            className="h-8 rounded-lg border border-white/12 bg-[#070B14] px-2.5 text-[11px] text-white"
          >
            <option value="greenhouse">Greenhouse</option>
            <option value="lever">Lever</option>
            <option value="ashby">Ashby</option>
          </select>
          <input
            value={atsSlug}
            onChange={(e) => setAtsSlug(e.target.value)}
            placeholder="Connect company board handle (e.g. razorpay, stripe, notion)"
            className="h-8 min-w-[200px] flex-1 rounded-lg border border-white/12 bg-[#070B14] px-3 text-[11px] text-white placeholder:text-slate-500"
          />
          <button
            type="submit"
            disabled={isSearching || !atsSlug.trim()}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#36E0D0]/45 bg-[#36E0D0]/12 px-3 text-[11px] font-semibold text-[#36E0D0] hover:bg-[#36E0D0]/22 disabled:opacity-50"
          >
            <Building2 className="h-3.5 w-3.5" />
            <span>Import Board</span>
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] text-slate-500">Quick company boards:</span>
          {SUGGESTED_ATS_BOARDS.slice(0, 10).map((b) => (
            <button
              key={`${b.provider}-${b.slug}`}
              type="button"
              onClick={() => onImportAtsBoard(b.provider, b.slug)}
              className="rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 text-[10px] text-slate-300 hover:border-[#36E0D0]/40 hover:text-white"
            >
              {b.label}
            </button>
          ))}
        </div>
      </div>

      {/* Section 2: 10 Major Job Boards (India & Global) */}
      <div className="space-y-2.5 border-t border-white/[0.08] pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Major Job Portals — Smart Role Links &amp; Quick Track
            </span>
            <p className="text-[11px] text-slate-500">
              Login-walled portals block bot scraping, so each opens pre-filled with your role &amp; level. Click + Track to log any application into your 3-day follow-up tracker.
            </p>
          </div>
          <div className="flex gap-1 rounded-lg border border-white/10 bg-[#070B14] p-0.5 text-[10px]">
            {(['All', 'India', 'Global'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRegionFilter(r)}
                className={`rounded-md px-2.5 py-1 font-semibold transition-colors ${
                  regionFilter === r ? 'bg-white/12 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {visibleExternal.map((lnk) => (
            <div
              key={lnk.id}
              className="flex flex-col justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#070B14] p-3 transition-colors hover:border-[#4DA3FF]/40"
            >
              <div>
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-bold text-white">{lnk.label}</span>
                  <span className="font-mono text-[9px] text-slate-400">
                    {lnk.region === 'India' ? 'IN' : lnk.region === 'Global' ? 'GLB' : 'IN+GLB'}
                  </span>
                </div>
                <p className="mt-0.5 text-[10px] leading-snug text-slate-400">{lnk.note}</p>
              </div>
              <div className="flex items-center gap-1.5">
                <a
                  href={lnk.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-7 flex-1 items-center justify-center gap-1 rounded-md bg-white/[0.06] px-2 text-[10px] font-semibold text-slate-100 hover:bg-[#4DA3FF]/25 hover:text-white"
                >
                  <span>Open</span>
                  <ExternalLink className="h-2.5 w-2.5 text-[#36E0D0]" />
                </a>
                <button
                  type="button"
                  onClick={() => onQuickTrackExternal(lnk.label, lnk.url)}
                  title={`Log a role applied on ${lnk.label} into your follow-up tracker`}
                  className="inline-flex h-7 items-center gap-1 rounded-md border border-[#55E6A5]/30 bg-[#55E6A5]/10 px-2 text-[10px] font-semibold text-[#55E6A5] hover:bg-[#55E6A5]/20"
                >
                  <Plus className="h-2.5 w-2.5" />
                  <span>Track</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

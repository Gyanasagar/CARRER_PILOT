import { useState } from 'react';
import { CheckCircle2, Link2, Plus, Trash2 } from 'lucide-react';
import { useCareerStore } from '../../store/useCareerStore';
import { useAuth } from '../../context/AuthContext';
import type { LivePlatformId } from '../../types/career';
import { SUGGESTED_ATS_BOARDS, type AtsProvider } from '../../services/jobConnectors';

const PLATFORMS: Array<{ id: LivePlatformId; label: string; desc: string }> = [
  { id: 'remotive', label: 'Remotive', desc: 'Remote global tech listings' },
  { id: 'arbeitnow', label: 'Arbeitnow', desc: 'Europe & remote engineering roles' },
  { id: 'remoteok', label: 'RemoteOK', desc: 'Global remote engineering feed' },
  { id: 'jobicy', label: 'Jobicy', desc: 'Curated remote product & tech jobs' },
  { id: 'greenhouse', label: 'Greenhouse', desc: 'Direct employer ATS API' },
  { id: 'lever', label: 'Lever', desc: 'Direct startup ATS API' },
  { id: 'ashby', label: 'Ashby', desc: 'Modern product company ATS API' },
];

export function ConnectedAccountsCard() {
  const { isCloudConnected } = useAuth();
  const {
    engineHealth,
    connectedPlatforms,
    toggleConnectedPlatform,
    savedWatchlist,
    addWatchlistBoard,
    removeWatchlistBoard,
  } = useCareerStore();

  const [provider, setProvider] = useState<AtsProvider>('greenhouse');
  const [slug, setSlug] = useState('');

  const items = [
    {
      name: 'Gemini AI Engine (Server-Side)',
      desc: 'Resume parsing, JD tailoring, Reality AI, Interview Coach & AI Twin',
      status: engineHealth.aiConfigured ? `Active (${engineHealth.model})` : 'Fallback mode',
      active: engineHealth.aiConfigured,
    },
    {
      name: 'Authorized Public Job & ATS Boards',
      desc: 'Remotive, Arbeitnow, RemoteOK, Jobicy, Greenhouse, Lever & Ashby',
      status: engineHealth.jobSources.length > 0 ? `${engineHealth.jobSources.length} feeds live` : 'Checking',
      active: engineHealth.jobSources.length > 0,
    },
    {
      name: 'Cloud Account Sync (Firebase & Firestore)',
      desc: 'Google Sign-In & per-user cross-device cloud storage',
      status: isCloudConnected ? 'Connected' : 'Demo sandbox (local)',
      active: isCloudConnected,
    },
    {
      name: 'Direct Portal Auto-Submit / OAuth',
      desc: 'No unauthorized scraping — export locked packs & submit via official portals',
      status: 'Manual portal confirm',
      active: false,
    },
  ];

  const quickPresets = SUGGESTED_ATS_BOARDS.filter(
    (p) => !savedWatchlist.some((w) => w.provider === p.provider && w.slug === p.slug)
  ).slice(0, 10);

  return (
    <section className="space-y-5 rounded-xl border border-white/[0.07] bg-[#0E1422] p-5 lg:col-span-2">
      <div>
        <div className="mb-3 flex items-center gap-2">
          <Link2 className="h-4 w-4 text-[#36E0D0]" />
          <h2 className="font-display text-base font-bold text-white">Connected Services &amp; Job Sources</h2>
        </div>
        <div className="divide-y divide-white/[0.06] text-xs">
          {items.map((item) => (
            <div key={item.name} className="flex items-center justify-between gap-2 py-2.5">
              <div>
                <p className="font-medium text-slate-200">{item.name}</p>
                <p className="text-[11px] text-slate-500">{item.desc}</p>
              </div>
              <span
                className={`inline-flex shrink-0 items-center gap-1 font-mono text-[10.5px] ${
                  item.active ? 'text-[#55E6A5]' : 'text-amber-300'
                }`}
              >
                {item.active && <CheckCircle2 className="h-3 w-3" />}
                {item.status}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Connected Job Searching Platforms */}
      <div className="border-t border-white/[0.07] pt-4">
        <p className="mb-2 text-xs font-semibold text-white">Active Job Feeds (Used by “Scan Jobs”)</p>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {PLATFORMS.map((p) => {
            const on = connectedPlatforms.includes(p.id);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => toggleConnectedPlatform(p.id)}
                className={`flex items-start justify-between rounded-lg border p-2.5 text-left transition-colors ${
                  on
                    ? 'border-[#36E0D0]/45 bg-[#36E0D0]/10'
                    : 'border-white/10 bg-[#090D16] opacity-70 hover:opacity-100'
                }`}
              >
                <div>
                  <p className="text-xs font-semibold text-white">{p.label}</p>
                  <p className="text-[10px] text-slate-400">{p.desc}</p>
                </div>
                <span
                  className={`rounded px-1.5 py-0.5 text-[9px] font-bold ${
                    on ? 'bg-[#36E0D0]/20 text-[#36E0D0]' : 'bg-white/10 text-slate-400'
                  }`}
                >
                  {on ? 'ON' : 'OFF'}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Saved Company ATS Watchlist */}
      <div className="space-y-3 border-t border-white/[0.07] pt-4">
        <p className="text-xs font-semibold text-white">
          Company ATS Watchlist ({savedWatchlist.length})
        </p>

        <div className="flex flex-wrap gap-1.5">
          {savedWatchlist.map((b) => (
            <span
              key={b.id}
              className="inline-flex items-center gap-1.5 rounded-md border border-white/12 bg-white/[0.04] px-2.5 py-1 text-[11px] text-slate-200"
            >
              <span>{b.label}</span>
              <span className="font-mono text-[9px] text-slate-500">{b.provider}</span>
              <button
                type="button"
                onClick={() => removeWatchlistBoard(b.id)}
                aria-label={`Remove ${b.label}`}
                className="text-slate-400 hover:text-rose-300"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <select
            value={provider}
            onChange={(e) => setProvider(e.target.value as AtsProvider)}
            className="h-8 rounded-lg border border-white/12 bg-[#090D16] px-2.5 text-xs text-white"
          >
            <option value="greenhouse">Greenhouse</option>
            <option value="lever">Lever</option>
            <option value="ashby">Ashby</option>
          </select>
          <input
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder="Company board handle (e.g. razorpay, databricks, cloudflare)"
            className="h-8 min-w-[200px] flex-1 rounded-lg border border-white/12 bg-[#090D16] px-3 text-xs text-white focus:border-[#36E0D0] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => {
              if (!slug.trim()) return;
              addWatchlistBoard(provider, slug);
              setSlug('');
            }}
            className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#36E0D0] px-3 text-xs font-bold text-[#060A14]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Board</span>
          </button>
        </div>

        {quickPresets.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-[10px] text-slate-500">Quick add:</span>
            {quickPresets.map((preset) => (
              <button
                key={`${preset.provider}-${preset.slug}`}
                type="button"
                onClick={() => addWatchlistBoard(preset.provider, preset.slug, preset.label)}
                className="rounded-md border border-white/10 bg-[#090D16] px-2 py-0.5 text-[10px] text-slate-300 hover:border-[#36E0D0]/45 hover:text-white"
              >
                + {preset.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

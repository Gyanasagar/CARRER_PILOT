import { useState } from 'react';
import {
  ExternalLink,
  Loader2,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { PortfolioTheme } from '../../types/career';
import { useCareerStore } from '../../store/useCareerStore';
import { generateCaseStudyViaAI } from '../../services/aiService';

const THEMES: Array<{ id: PortfolioTheme; label: string; color: string }> = [
  { id: 'obsidian-grid', label: 'Obsidian Grid', color: '#36E0D0' },
  { id: 'cobalt-glass', label: 'Cobalt Glass', color: '#4DA3FF' },
  { id: 'emerald-minimal', label: 'Emerald Minimal', color: '#55E6A5' },
];

export function PortfolioEditor({ onNavigatePath }: { onNavigatePath: (path: string) => void }) {
  const {
    profile,
    milestones,
    portfolioCaseStudies,
    addCaseStudy,
    removeCaseStudy,
    publishedPortfolioSlug,
    publishPublicPortfolio,
    engineHealth,
    showToast,
  } = useCareerStore();

  const defaultSlug =
    publishedPortfolioSlug ||
    (profile.fullName || 'candidate')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

  const [slug, setSlug] = useState(defaultSlug);
  const [theme, setTheme] = useState<PortfolioTheme>('obsidian-grid');
  const [allowAiTwin, setAllowAiTwin] = useState(true);
  const [openRoles, setOpenRoles] = useState((profile.targetRoles || []).join(', '));

  const [selectedMilestoneId, setSelectedMilestoneId] = useState(milestones[milestones.length - 1]?.id || '');
  const [projectTitle, setProjectTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [generating, setGenerating] = useState(false);

  const handlePublish = () => {
    const rolesList = openRoles
      .split(',')
      .map((r) => r.trim())
      .filter(Boolean)
      .slice(0, 5);
    publishPublicPortfolio({
      slug,
      theme,
      allowAiTwin,
      openToRoles: rolesList,
    });
  };

  const handleGenerateCaseStudy = async () => {
    const ms = milestones.find((m) => m.id === selectedMilestoneId) || milestones[milestones.length - 1];
    if (!ms) {
      showToast('Add a career milestone first.');
      return;
    }
    setGenerating(true);
    try {
      const draft = await generateCaseStudyViaAI({
        milestone: ms,
        projectTitle: projectTitle.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      addCaseStudy({
        id: `cs-${Date.now()}`,
        company: ms.company,
        role: ms.role,
        title: draft.title,
        problem: draft.problem,
        approach: draft.approach,
        outcome: draft.outcome,
        tags: draft.tags,
        createdAt: new Date().toISOString(),
      });
      setProjectTitle('');
      setNotes('');
    } catch (err) {
      // Honest factual local draft if server key isn't available
      addCaseStudy({
        id: `cs-${Date.now()}`,
        company: ms.company,
        role: ms.role,
        title: projectTitle.trim() || `${ms.company} — ${ms.role} Impact`,
        problem: `Delivered core engineering ownership as ${ms.role} at ${ms.company}.`,
        approach:
          notes.trim() ||
          ms.responsibilities[0] ||
          `Applied ${ms.skills.slice(0, 3).join(', ') || 'modern engineering practices'} to ship milestone deliverables.`,
        outcome: 'Add verified outcome details here before publishing.',
        tags: ms.skills.slice(0, 4),
        createdAt: new Date().toISOString(),
      });
      showToast(err instanceof Error ? `${err.message} Created local draft instead.` : 'Created local case study draft.');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="space-y-5">
        {/* Publish Controls */}
        <section className="rounded-2xl border border-white/[0.08] bg-[#101827]/78 p-5">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-white">Public Portfolio Publisher</h2>
              <p className="text-xs text-slate-400">
                Creates an unauthenticated showcase page at <code>/u/{slug || 'slug'}</code>.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-1 text-[10px] font-semibold text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Salaries Permanently Stripped</span>
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-[11px] font-medium text-slate-400">Public URL Slug</span>
              <div className="flex h-9 items-center overflow-hidden rounded-lg border border-white/10 bg-[#070B14]">
                <span className="border-r border-white/10 px-2.5 font-mono text-[11px] text-slate-500">/u/</span>
                <input
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  className="h-full w-full bg-transparent px-2.5 font-mono text-xs text-white focus:outline-none"
                />
              </div>
            </label>
            <label className="block">
              <span className="mb-1 block text-[11px] font-medium text-slate-400">Open To Roles</span>
              <input
                value={openRoles}
                onChange={(e) => setOpenRoles(e.target.value)}
                placeholder="Staff Frontend Engineer, Engineering Lead"
                className="h-9 w-full rounded-lg border border-white/10 bg-[#070B14] px-3 text-xs text-white focus:outline-none"
              />
            </label>
          </div>

          <div className="mt-4">
            <span className="mb-2 block text-[11px] font-medium text-slate-400">Visual Theme</span>
            <div className="grid grid-cols-3 gap-2">
              {THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTheme(t.id)}
                  className={`flex items-center gap-2 rounded-xl border p-2.5 text-xs font-semibold transition-colors ${
                    theme === t.id
                      ? 'border-white/30 bg-white/[0.08] text-white'
                      : 'border-white/[0.07] bg-[#070B14]/70 text-slate-400 hover:text-white'
                  }`}
                >
                  <span className="h-3 w-3 rounded-full" style={{ backgroundColor: t.color }} />
                  <span className="truncate">{t.label}</span>
                </button>
              ))}
            </div>
          </div>

          <label className="mt-4 flex cursor-pointer items-center justify-between rounded-xl border border-white/[0.07] bg-[#070B14]/60 px-3.5 py-2.5 text-xs">
            <div>
              <p className="font-semibold text-white">Enable “Ask My AI Twin” for Recruiters</p>
              <p className="text-[11px] text-slate-400">Strictly grounded in public milestones — never discloses private salaries.</p>
            </div>
            <input
              type="checkbox"
              checked={allowAiTwin}
              onChange={(e) => setAllowAiTwin(e.target.checked)}
              className="h-4 w-4 accent-[#4DA3FF]"
            />
          </label>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handlePublish}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#55E6A5] px-5 text-xs font-bold text-[#060A14] hover:bg-[#73EBB6]"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>Publish Portfolio Snapshot</span>
            </button>
            {publishedPortfolioSlug && (
              <button
                type="button"
                onClick={() => onNavigatePath(`/u/${publishedPortfolioSlug}`)}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.04] px-4 text-xs font-semibold text-white hover:bg-white/[0.08]"
              >
                <ExternalLink className="h-3.5 w-3.5 text-[#36E0D0]" />
                <span>View /u/{publishedPortfolioSlug}</span>
              </button>
            )}
          </div>
        </section>

        {/* AI Case Study Generator */}
        <section className="rounded-2xl border border-white/[0.08] bg-[#101827]/78 p-5">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="font-display text-base font-bold text-white">AI Case Study Writer</h3>
              <p className="text-[11px] text-slate-400">
                Strict factual mode — uses only your milestone notes, never invents metrics.
              </p>
            </div>
            <span className="font-mono text-[10px] text-[#9275FF]">
              {engineHealth.aiConfigured ? 'Gemini Ready' : 'Local Draft Mode'}
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <select
              value={selectedMilestoneId}
              onChange={(e) => setSelectedMilestoneId(e.target.value)}
              className="h-9 rounded-lg border border-white/10 bg-[#070B14] px-3 text-xs text-white"
            >
              {milestones.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.company} — {m.role}
                </option>
              ))}
            </select>
            <input
              value={projectTitle}
              onChange={(e) => setProjectTitle(e.target.value)}
              placeholder="Project title (optional)"
              className="h-9 rounded-lg border border-white/10 bg-[#070B14] px-3 text-xs text-white placeholder:text-slate-600"
            />
          </div>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Paste factual context (architecture choices, challenge faced, actual result)…"
            className="mt-2.5 w-full rounded-lg border border-white/10 bg-[#070B14] px-3 py-2 text-xs text-white placeholder:text-slate-600 focus:outline-none"
          />
          <button
            type="button"
            disabled={generating}
            onClick={() => void handleGenerateCaseStudy()}
            className="mt-2.5 inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#9275FF] px-4 text-xs font-bold text-white hover:bg-[#A68EFF] disabled:opacity-50"
          >
            {generating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
            <span>{generating ? 'Writing Case Study…' : 'Generate Factual Case Study'}</span>
          </button>

          {portfolioCaseStudies.length > 0 && (
            <div className="mt-4 space-y-2.5 border-t border-white/[0.06] pt-4">
              {portfolioCaseStudies.map((cs) => (
                <div key={cs.id} className="rounded-xl border border-white/[0.07] bg-[#070B14]/70 p-3.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[10px] text-slate-400">{cs.company} · {cs.role}</p>
                      <p className="font-bold text-white">{cs.title}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeCaseStudy(cs.id)}
                      aria-label="Remove case study"
                      className="rounded p-1 text-slate-500 hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="mt-1.5 text-slate-300">{cs.problem}</p>
                  <p className="mt-1 text-emerald-300">{cs.outcome}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Live Preview Card (Strictly NO salary) */}
      <aside className="rounded-2xl border border-white/10 bg-[#0D1526]/90 p-5">
        <p className="mb-3 font-mono text-[10px] uppercase tracking-wider text-slate-400">
          Public Snapshot Preview (Zero Salary Data)
        </p>
        <div className="rounded-xl border border-white/[0.07] bg-[#070B14] p-4">
          <p className="text-[10px] font-semibold text-[#36E0D0]">/u/{slug || 'candidate'}</p>
          <h3 className="mt-1 font-display text-lg font-bold text-white">{profile.fullName}</h3>
          <p className="text-xs text-slate-400">{profile.headline}</p>
          <p className="mt-2.5 text-[11px] leading-relaxed text-slate-300">
            {profile.summary.slice(0, 180)}{profile.summary.length > 180 ? '…' : ''}
          </p>
          <div className="mt-3 flex flex-wrap gap-1">
            {profile.coreSkills.slice(0, 6).map((s) => (
              <span key={s} className="rounded bg-white/[0.06] px-2 py-0.5 text-[10px] text-slate-200">{s}</span>
            ))}
          </div>
          <div className="mt-3 border-t border-white/[0.06] pt-2.5 text-[11px] text-slate-400">
            {milestones.filter((m) => m.employmentType !== 'Employment Break').length} verified roles ·{' '}
            {portfolioCaseStudies.length} case studies
            {allowAiTwin && <span className="ml-1 text-[#55E6A5]">· AI Twin ON</span>}
          </div>
        </div>
        <button
          type="button"
          onClick={handlePublish}
          className="mt-3 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-[#55E6A5]/35 bg-[#55E6A5]/10 text-xs font-semibold text-[#55E6A5]"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Sync &amp; Publish Latest Changes</span>
        </button>
      </aside>
    </div>
  );
}

import { useMemo, useRef, useState } from 'react';
import {
  ExternalLink,
  GraduationCap,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import type { PortfolioTheme } from '../../types/career';
import { useCareerStore } from '../../store/useCareerStore';
import { TrainJourney3D, type TrainPortfolioData } from './TrainJourney3D';
import { InteractivePortfolioSession } from './InteractivePortfolioSession';

const THEMES: Array<{ id: PortfolioTheme; label: string; color: string; desc: string }> = [
  { id: 'obsidian-grid', label: 'Obsidian Grid', color: '#36E0D0', desc: 'Clean engineering dark grid' },
  { id: 'cobalt-glass', label: 'Cobalt Glass', color: '#4DA3FF', desc: 'Executive product showcase' },
  { id: 'emerald-minimal', label: 'Emerald Minimal', color: '#55E6A5', desc: 'Minimal editorial layout' },
];

export function PortfolioEditor({ onNavigatePath }: { onNavigatePath: (path: string) => void }) {
  const {
    profile,
    updateProfile,
    milestones,
    education,
    portfolioCaseStudies,
    addCaseStudy,
    removeCaseStudy,
    publishedPortfolioSlug,
    publishPublicPortfolio,
    showToast,
  } = useCareerStore();

  const defaultSlug =
    publishedPortfolioSlug ||
    (profile.fullName || 'candidate')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

  const [mode, setMode] = useState<'create' | 'reimagine'>('create');
  const [previewStyle, setPreviewStyle] = useState<'interactive' | '3d'>('interactive');
  const [slug, setSlug] = useState(defaultSlug);
  const [theme, setTheme] = useState<PortfolioTheme>('obsidian-grid');
  const [allowAiTwin, setAllowAiTwin] = useState(true);
  const [openRoles, setOpenRoles] = useState((profile.targetRoles || []).join(', '));

  // Reimagine existing portfolio state (client-side only — no arbitrary URL fetching)
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [existingUrl, setExistingUrl] = useState(profile.portfolioUrl || '');
  const [existingRawText, setExistingRawText] = useState('');
  const [reimaginedDiff, setReimaginedDiff] = useState<{
    originalSummary: string;
    improvedHeadline: string;
    detectedSkills: string[];
    sectionsCount: number;
  } | null>(null);

  const [projectTitle, setProjectTitle] = useState('');
  const [projectOrg, setProjectOrg] = useState('');
  const [projectOutcome, setProjectOutcome] = useState('');
  const [projectTags, setProjectTags] = useState('');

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

  const handleUploadExistingPortfolio = async (file: File) => {
    try {
      const text = await file.text();
      const plain = text
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 8000);
      setExistingRawText(plain);
      showToast(`Imported "${file.name}" for review & redesign.`);
    } catch {
      showToast('Could not read file. Try uploading an .html, .txt, or .md file.');
    }
  };

  const handleAnalyzeAndReimagine = () => {
    const cleaned = existingRawText.trim();
    if (cleaned.length < 20) {
      showToast('Upload your existing portfolio file or paste its text first.');
      return;
    }
    const commonSkills = [
      'TypeScript', 'JavaScript', 'React', 'Next.js', 'Node.js', 'Python', 'Go', 'Java',
      'SQL', 'PostgreSQL', 'AWS', 'Docker', 'Kubernetes', 'GraphQL', 'System Design',
      'Tailwind CSS', 'Figma', 'Product Management', 'Machine Learning', 'LLM',
    ];
    const detectedSkills = commonSkills.filter((sk) =>
      cleaned.toLowerCase().includes(sk.toLowerCase())
    );
    const sectionsCount = (cleaned.match(/\b(about|experience|projects|skills|work|contact|case studies|writing)\b/gi) || []).length;
    const improvedHeadline =
      profile.headline ||
      `${detectedSkills.slice(0, 3).join(' · ') || 'Product Engineer'} — Portfolio`;
    setReimaginedDiff({
      originalSummary: cleaned.slice(0, 260) + (cleaned.length > 260 ? '…' : ''),
      improvedHeadline,
      detectedSkills,
      sectionsCount: Math.max(1, sectionsCount),
    });
    if (existingUrl.trim()) {
      updateProfile({ portfolioUrl: existingUrl.trim() });
    }
    if (detectedSkills.length > 0) {
      const merged = Array.from(new Set([...profile.coreSkills, ...detectedSkills]));
      updateProfile({ coreSkills: merged });
    }
    showToast('Analyzed your existing portfolio — review the comparison before publishing.');
  };

  const handleAddProject = () => {
    if (!projectTitle.trim()) {
      showToast('Enter a project title first.');
      return;
    }
    const tags = projectTags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 5);
    addCaseStudy({
      id: `proj-${Date.now()}`,
      company: projectOrg.trim() || 'Featured Work',
      role: profile.headline?.split('·')[0]?.trim() || 'Builder',
      title: projectTitle.trim(),
      problem: '',
      approach: '',
      outcome: projectOutcome.trim() || 'Shipped end-to-end project.',
      tags,
      createdAt: new Date().toISOString(),
    });
    setProjectTitle('');
    setProjectOrg('');
    setProjectOutcome('');
    setProjectTags('');
    showToast('Added project to your 3D portfolio.');
  };

  const worldPortfolio: TrainPortfolioData = useMemo(
    () => ({
      fullName: profile.fullName,
      headline: profile.headline,
      location: profile.location,
      summary: profile.summary,
      skills: profile.coreSkills,
      milestones: milestones
        .filter((m) => m.employmentType !== 'Employment Break')
        .map((m) => ({
          company: m.company,
          role: m.role,
          employmentType: m.employmentType,
          startDate: m.startDate,
          endDate: m.endDate,
          isCurrent: m.isCurrent,
          location: m.location,
          monogram: m.monogram,
          accentColor: m.accentColor,
          skills: m.skills,
          responsibilities: m.responsibilities,
          projects: m.projects,
        })),
      education,
      caseStudies: portfolioCaseStudies,
      openToRoles: openRoles
        .split(',')
        .map((r) => r.trim())
        .filter(Boolean)
        .slice(0, 5),
      theme,
      portfolioUrl: profile.portfolioUrl || undefined,
    }),
    [profile, milestones, education, portfolioCaseStudies, openRoles, theme]
  );

  return (
    <div className="space-y-5">
      {/* Live Dual-Mode Portfolio Preview (Interactive Editorial ↔ 3D Studio Stage) */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-white">
              Interactive Portfolio Preview
            </h2>
            <p className="text-xs text-slate-400">
              Switch between the split-pane editorial portfolio (skill filtering, timeline, project inspector, Q&amp;A) and the 3D studio stage.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-white/[0.09] bg-[#0E1422] p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setPreviewStyle('interactive')}
                className={`rounded-md px-3 py-1 font-semibold transition-colors ${
                  previewStyle === 'interactive'
                    ? 'bg-[#4DA3FF] text-[#060A14]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Interactive Editorial
              </button>
              <button
                type="button"
                onClick={() => setPreviewStyle('3d')}
                className={`rounded-md px-3 py-1 font-semibold transition-colors ${
                  previewStyle === '3d'
                    ? 'bg-[#36E0D0] text-[#060A14]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                3D Train Stage
              </button>
            </div>
            <span className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-[#0E1422] px-2.5 py-1 text-[11px] text-slate-300">
              <GraduationCap className="h-3.5 w-3.5 text-[#36E0D0]" />
              <span>{education.length} edu · {portfolioCaseStudies.length} projects</span>
            </span>
          </div>
        </div>
        {previewStyle === 'interactive' ? (
          <InteractivePortfolioSession
            compact
            portfolio={{ ...worldPortfolio, slug: slug || 'preview', allowAiTwin }}
          />
        ) : (
          <TrainJourney3D portfolio={worldPortfolio} heightClass="h-[520px] sm:h-[600px]" />
        )}
      </section>

      {/* Workflow Mode Switcher: Create New vs. Reimagine Existing */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-white/[0.08] bg-[#0E1422] p-1">
          <button
            type="button"
            onClick={() => setMode('create')}
            className={`h-8 rounded-md px-3.5 text-xs font-medium transition-colors ${
              mode === 'create' ? 'bg-white/[0.1] text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Create from Resume
          </button>
          <button
            type="button"
            onClick={() => setMode('reimagine')}
            className={`h-8 rounded-md px-3.5 text-xs font-medium transition-colors ${
              mode === 'reimagine' ? 'bg-white/[0.1] text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Reimagine Existing Portfolio
          </button>
        </div>

        <span className="inline-flex items-center gap-1.5 text-[11px] text-[#55E6A5]">
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>Salaries &amp; private contacts are always stripped on publish</span>
        </span>
      </div>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_390px]">
        <div className="space-y-5">
          {mode === 'reimagine' && (
            <section className="space-y-4 rounded-xl border border-white/[0.07] bg-[#0E1422] p-5">
              <div>
                <h2 className="font-display text-base font-bold text-white">
                  Upload &amp; Reimagine Existing Portfolio
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Import an existing HTML/Markdown portfolio file or paste its content to reorganize it into a cleaner CareerChoice showcase while preserving your real work.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-[11px] text-slate-400">Existing Portfolio URL (reference link)</span>
                  <input
                    value={existingUrl}
                    onChange={(e) => setExistingUrl(e.target.value)}
                    placeholder="https://your-site.dev"
                    className="h-9 w-full rounded-lg border border-white/10 bg-[#090D16] px-3 text-xs text-white focus:border-[#4DA3FF] focus:outline-none"
                  />
                </label>
                <div className="flex items-end">
                  <input
                    ref={fileRef}
                    type="file"
                    accept=".html,.htm,.txt,.md"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleUploadExistingPortfolio(f);
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-white/20 bg-[#090D16] px-3 text-xs font-medium text-slate-200 hover:border-[#4DA3FF]/50 hover:text-white"
                  >
                    <Upload className="h-3.5 w-3.5 text-[#36E0D0]" />
                    <span>Upload .html / .md / .txt</span>
                  </button>
                </div>
              </div>

              <textarea
                rows={4}
                value={existingRawText}
                onChange={(e) => setExistingRawText(e.target.value)}
                placeholder="Or paste your current portfolio copy, bio, and project highlights here…"
                className="w-full rounded-lg border border-white/10 bg-[#090D16] p-3 text-xs leading-relaxed text-slate-200 placeholder:text-slate-600 focus:border-[#4DA3FF] focus:outline-none"
              />

              <button
                type="button"
                onClick={handleAnalyzeAndReimagine}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#4DA3FF] px-4 text-xs font-semibold text-[#060A14] hover:bg-[#6CB5FF]"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Analyze &amp; Merge Skills</span>
              </button>

              {reimaginedDiff && (
                <div className="grid gap-3 border-t border-white/[0.07] pt-4 sm:grid-cols-2">
                  <div className="rounded-lg border border-white/[0.07] bg-[#090D16] p-3 text-[11px]">
                    <p className="mb-1 font-mono text-[10px] uppercase text-slate-500">Original Snippet</p>
                    <p className="leading-relaxed text-slate-400">{reimaginedDiff.originalSummary}</p>
                  </div>
                  <div className="rounded-lg border border-[#36E0D0]/30 bg-[#36E0D0]/5 p-3 text-[11px]">
                    <p className="mb-1 font-mono text-[10px] uppercase text-[#36E0D0]">Redesigned Structure</p>
                    <p className="font-semibold text-white">{reimaginedDiff.improvedHeadline}</p>
                    <p className="mt-1 text-slate-300">
                      Detected {reimaginedDiff.detectedSkills.length} skills · {reimaginedDiff.sectionsCount} sections preserved.
                    </p>
                    {reimaginedDiff.detectedSkills.length > 0 && (
                      <p className="mt-1 text-[#55E6A5]">{reimaginedDiff.detectedSkills.join(' · ')}</p>
                    )}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Publish Controls */}
          <section className="rounded-xl border border-white/[0.07] bg-[#0E1422] p-5">
            <div className="mb-4">
              <h2 className="font-display text-base font-bold text-white">Public Portfolio Settings</h2>
              <p className="text-xs text-slate-400">
                Publishes a clean shareable snapshot at <code className="text-slate-200">/u/{slug || 'slug'}</code>.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-[11px] font-medium text-slate-400">Public URL Slug</span>
                <div className="flex h-9 items-center overflow-hidden rounded-lg border border-white/10 bg-[#090D16]">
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
                  className="h-9 w-full rounded-lg border border-white/10 bg-[#090D16] px-3 text-xs text-white focus:outline-none"
                />
              </label>
            </div>

            <div className="mt-4">
              <span className="mb-2 block text-[11px] font-medium text-slate-400">Design Mode</span>
              <div className="grid gap-2 sm:grid-cols-3">
                {THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTheme(t.id)}
                    className={`rounded-lg border p-3 text-left transition-colors ${
                      theme === t.id
                        ? 'border-white/30 bg-white/[0.08] text-white'
                        : 'border-white/[0.07] bg-[#090D16] text-slate-400 hover:text-white'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-xs font-semibold">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: t.color }} />
                      <span>{t.label}</span>
                    </div>
                    <p className="mt-1 text-[10px] text-slate-500">{t.desc}</p>
                  </button>
                ))}
              </div>
            </div>

            <label className="mt-4 flex cursor-pointer items-center justify-between rounded-lg border border-white/[0.07] bg-[#090D16] px-3.5 py-2.5 text-xs">
              <div>
                <p className="font-semibold text-white">Enable “Ask My AI Twin”</p>
                <p className="text-[11px] text-slate-400">Answers recruiter questions strictly from published facts.</p>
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
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#55E6A5] px-5 text-xs font-bold text-[#060A14] hover:bg-[#73EBB6]"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>Publish Snapshot</span>
              </button>
              {publishedPortfolioSlug && (
                <button
                  type="button"
                  onClick={() => onNavigatePath(`/u/${publishedPortfolioSlug}`)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-4 text-xs font-semibold text-white hover:bg-white/[0.08]"
                >
                  <ExternalLink className="h-3.5 w-3.5 text-[#36E0D0]" />
                  <span>Open /u/{publishedPortfolioSlug}</span>
                </button>
              )}
            </div>
          </section>

          {/* Direct Featured Projects Manager (no AI Case Study Writer clutter) */}
          <section className="rounded-xl border border-white/[0.07] bg-[#0E1422] p-5">
            <div className="mb-3">
              <h3 className="font-display text-base font-bold text-white">Featured Projects</h3>
              <p className="text-[11px] text-slate-400">
                Add key projects you want highlighted in your 3D portfolio showcase.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <input
                value={projectTitle}
                onChange={(e) => setProjectTitle(e.target.value)}
                placeholder="Project name (e.g. Realtime Payments UI)"
                className="h-9 rounded-lg border border-white/10 bg-[#090D16] px-3 text-xs text-white placeholder:text-slate-600 focus:border-[#4DA3FF] focus:outline-none"
              />
              <input
                value={projectOrg}
                onChange={(e) => setProjectOrg(e.target.value)}
                placeholder="Company or Personal (optional)"
                className="h-9 rounded-lg border border-white/10 bg-[#090D16] px-3 text-xs text-white placeholder:text-slate-600 focus:border-[#4DA3FF] focus:outline-none"
              />
            </div>
            <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
              <input
                value={projectOutcome}
                onChange={(e) => setProjectOutcome(e.target.value)}
                placeholder="Short highlight or outcome"
                className="h-9 rounded-lg border border-white/10 bg-[#090D16] px-3 text-xs text-white placeholder:text-slate-600 focus:border-[#4DA3FF] focus:outline-none"
              />
              <input
                value={projectTags}
                onChange={(e) => setProjectTags(e.target.value)}
                placeholder="Tags (comma separated, e.g. React, Go)"
                className="h-9 rounded-lg border border-white/10 bg-[#090D16] px-3 text-xs text-white placeholder:text-slate-600 focus:border-[#4DA3FF] focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={handleAddProject}
              className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#4DA3FF] px-4 text-xs font-semibold text-[#060A14] hover:bg-[#6CB5FF]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Project</span>
            </button>

            {portfolioCaseStudies.length > 0 && (
              <div className="mt-4 divide-y divide-white/[0.06] border-t border-white/[0.07]">
                {portfolioCaseStudies.map((cs) => (
                  <div key={cs.id} className="flex items-start justify-between gap-3 py-3 text-xs">
                    <div>
                      <p className="text-[10px] text-slate-400">{cs.company}</p>
                      <p className="font-semibold text-white">{cs.title}</p>
                      <p className="mt-0.5 text-slate-300">{cs.outcome || cs.problem}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeCaseStudy(cs.id)}
                      aria-label="Remove project"
                      className="rounded p-1 text-slate-500 hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right: Snapshot Readiness & Sync Panel */}
        <aside className="rounded-xl border border-white/[0.07] bg-[#0E1422] p-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
              Portfolio Contents
            </span>
            <span className="font-mono text-[10px] text-[#55E6A5]">Privacy Clean</span>
          </div>

          <div className="space-y-2 rounded-xl border border-white/[0.08] bg-[#090D16] p-3.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Public Link</span>
              <code className="font-mono text-[11px] text-white">/u/{slug || 'candidate'}</code>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Education</span>
              <span className="font-semibold text-white">{education.length} entries</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Featured Projects</span>
              <span className="font-semibold text-white">{portfolioCaseStudies.length} cards</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Experience</span>
              <span className="font-semibold text-white">
                {milestones.filter((m) => m.employmentType !== 'Employment Break').length} roles
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Salaries / Private Contacts</span>
              <span className="font-semibold text-[#55E6A5]">Stripped</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">AI Twin Q&amp;A</span>
              <span className={allowAiTwin ? 'font-semibold text-[#4DA3FF]' : 'text-slate-500'}>
                {allowAiTwin ? 'Enabled' : 'Off'}
              </span>
            </div>
          </div>

          <p className="mt-3 text-[11px] leading-relaxed text-slate-400">
            Switching themes transforms the 3D glass sculpture lighting, rim hues, and gallery backdrop live above.
          </p>

          <button
            type="button"
            onClick={handlePublish}
            className="mt-3 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-[#55E6A5]/35 bg-[#55E6A5]/10 text-xs font-semibold text-[#55E6A5] hover:bg-[#55E6A5]/18"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Sync &amp; Publish 3D Portfolio</span>
          </button>
        </aside>
      </div>
    </div>
  );
}

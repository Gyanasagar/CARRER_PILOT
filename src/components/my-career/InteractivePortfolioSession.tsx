import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Bot,
  Briefcase,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  GraduationCap,
  Layers,
  MapPin,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import type { PortfolioCaseStudy, PortfolioTheme, PublicPortfolio } from '../../types/career';
import { askPortfolioAiTwin } from '../../services/aiService';
import { safeExternalUrl } from '../../utils/resumeExport';

export type InteractivePortfolioData = Pick<
  PublicPortfolio,
  | 'fullName'
  | 'headline'
  | 'location'
  | 'summary'
  | 'skills'
  | 'milestones'
  | 'education'
  | 'caseStudies'
  | 'openToRoles'
  | 'theme'
  | 'portfolioUrl'
> & {
  slug?: string;
  allowAiTwin?: boolean;
};

const THEME_ACCENTS: Record<PortfolioTheme, { accent: string; softBg: string; border: string; glow: string }> = {
  'obsidian-grid': {
    accent: '#36E0D0',
    softBg: 'rgba(54, 224, 208, 0.1)',
    border: 'rgba(54, 224, 208, 0.35)',
    glow: 'radial-gradient(600px circle at 10% 10%, rgba(54,224,208,0.11), transparent 55%)',
  },
  'cobalt-glass': {
    accent: '#4DA3FF',
    softBg: 'rgba(77, 163, 255, 0.1)',
    border: 'rgba(77, 163, 255, 0.35)',
    glow: 'radial-gradient(600px circle at 10% 10%, rgba(77,163,255,0.13), transparent 55%)',
  },
  'emerald-minimal': {
    accent: '#34D399',
    softBg: 'rgba(52, 211, 153, 0.1)',
    border: 'rgba(52, 211, 153, 0.35)',
    glow: 'radial-gradient(600px circle at 10% 10%, rgba(52,211,153,0.12), transparent 55%)',
  },
};

const QUICK_PITCH_PROMPTS = [
  'Summarize strongest impact',
  'Top skills & tech stack',
  'Roles open to',
  'Most recent experience',
];

type SectionKey = 'about' | 'experience' | 'projects' | 'education' | 'twin';

export function InteractivePortfolioSession({
  portfolio,
  compact = false,
}: {
  portfolio: InteractivePortfolioData;
  compact?: boolean;
}) {
  const palette = THEME_ACCENTS[portfolio.theme] || THEME_ACCENTS['obsidian-grid'];
  const [activeSection, setActiveSection] = useState<SectionKey>('about');
  const [selectedSkill, setSelectedSkill] = useState<string | null>(null);
  const [expandedRoleIdx, setExpandedRoleIdx] = useState<number>(0);
  const [selectedProject, setSelectedProject] = useState<PortfolioCaseStudy | null>(null);
  const [copiedPitch, setCopiedPitch] = useState(false);

  const [question, setQuestion] = useState('');
  const [chat, setChat] = useState<Array<{ role: 'user' | 'twin'; text: string }>>([]);
  const [asking, setAsking] = useState(false);

  const orderedMilestones = useMemo(() => {
    const list = [...(portfolio.milestones || [])];
    return list.sort((a, b) => (b.startDate || '').localeCompare(a.startDate || ''));
  }, [portfolio.milestones]);

  const filteredMilestones = useMemo(() => {
    if (!selectedSkill) return orderedMilestones;
    const sk = selectedSkill.toLowerCase();
    return orderedMilestones.filter((m) =>
      [...(m.skills || []), m.role, m.company, ...(m.responsibilities || [])]
        .join(' ')
        .toLowerCase()
        .includes(sk)
    );
  }, [orderedMilestones, selectedSkill]);

  const filteredProjects = useMemo(() => {
    const list = portfolio.caseStudies || [];
    if (!selectedSkill) return list;
    const sk = selectedSkill.toLowerCase();
    return list.filter((p) =>
      [p.title, p.company, p.problem, p.approach, p.outcome, ...(p.tags || [])]
        .join(' ')
        .toLowerCase()
        .includes(sk)
    );
  }, [portfolio.caseStudies, selectedSkill]);

  const totalYears = useMemo(() => {
    if (orderedMilestones.length === 0) return null;
    const years = orderedMilestones
      .map((m) => Number((m.startDate || '').slice(0, 4)))
      .filter((y) => Number.isFinite(y) && y >= 1975 && y <= 2030);
    if (years.length === 0) return null;
    const span = Math.max(0, new Date().getFullYear() - Math.min(...years));
    return span > 0 ? `${span}+ yrs` : '<1 yr';
  }, [orderedMilestones]);

  const safePortfolioHref = safeExternalUrl(portfolio.portfolioUrl);

  const handleJump = (section: SectionKey) => {
    setActiveSection(section);
    const el = document.getElementById(`pf-sec-${section}`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleCopyPitch = async () => {
    const text = [
      portfolio.fullName,
      portfolio.headline,
      portfolio.location,
      '',
      portfolio.summary,
      portfolio.openToRoles.length > 0 ? `Open to: ${portfolio.openToRoles.join(', ')}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedPitch(true);
      window.setTimeout(() => setCopiedPitch(false), 1800);
    } catch {
      // Clipboard blocked in restricted contexts
    }
  };

  const submitTwinQuestion = async (rawQ: string) => {
    const q = rawQ.trim();
    if (!q || asking) return;
    setQuestion('');
    setChat((prev) => [...prev, { role: 'user', text: q }]);
    setAsking(true);
    try {
      const publicPayload: PublicPortfolio = {
        slug: portfolio.slug || 'preview',
        publishedAt: new Date().toISOString(),
        theme: portfolio.theme,
        fullName: portfolio.fullName,
        headline: portfolio.headline,
        location: portfolio.location,
        summary: portfolio.summary,
        skills: portfolio.skills,
        milestones: portfolio.milestones,
        education: portfolio.education,
        caseStudies: portfolio.caseStudies,
        openToRoles: portfolio.openToRoles,
        portfolioUrl: portfolio.portfolioUrl,
        allowAiTwin: portfolio.allowAiTwin ?? true,
      };
      const answer = await askPortfolioAiTwin({ question: q, portfolio: publicPayload });
      setChat((prev) => [...prev, { role: 'twin', text: answer }]);
    } catch {
      const topSkills = portfolio.skills.slice(0, 6).join(', ');
      setChat((prev) => [
        ...prev,
        {
          role: 'twin',
          text: `${portfolio.fullName} focuses on ${portfolio.headline || 'delivering measurable product outcomes'}${topSkills ? ` with core strengths in ${topSkills}` : ''}.`,
        },
      ]);
    } finally {
      setAsking(false);
    }
  };

  const handleTwinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submitTwinQuestion(question);
  };

  const navItems: Array<{ id: SectionKey; num: string; label: string; show: boolean }> = [
    { id: 'about', num: '01', label: 'About & Skills', show: true },
    { id: 'experience', num: '02', label: 'Experience', show: orderedMilestones.length > 0 },
    { id: 'projects', num: '03', label: 'Projects', show: (portfolio.caseStudies || []).length > 0 },
    { id: 'education', num: '04', label: 'Education', show: (portfolio.education || []).length > 0 },
    { id: 'twin', num: '05', label: 'Interactive Q&A', show: portfolio.allowAiTwin !== false },
  ];

  return (
    <div
      className="relative overflow-hidden rounded-3xl border border-white/10 bg-[#070B14] text-[#F8FAFC]"
      style={{ backgroundImage: palette.glow }}
    >
      <div
        className={`grid gap-8 ${compact ? 'p-5 sm:p-7' : 'p-6 sm:p-10'} lg:grid-cols-[310px_1fr] lg:gap-12`}
      >
        {/* Sticky Editorial Identity Rail */}
        <aside className="lg:sticky lg:top-6 lg:self-start">
          <div className="space-y-5">
            <div>
              {portfolio.slug && (
                <p className="font-mono text-[10px] uppercase tracking-[0.2em]" style={{ color: palette.accent }}>
                  /u/{portfolio.slug}
                </p>
              )}
              <h2 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                {portfolio.fullName || 'Candidate Name'}
              </h2>
              <p className="mt-2 text-sm font-medium leading-snug text-slate-300">
                {portfolio.headline || 'CareerChoice Interactive Portfolio'}
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-400">
                {portfolio.location && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" style={{ color: palette.accent }} />
                    {portfolio.location}
                  </span>
                )}
                {totalYears && (
                  <span className="font-mono text-[11px] text-slate-300">{totalYears} exp</span>
                )}
              </div>

              {portfolio.openToRoles.length > 0 && (
                <div
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium text-emerald-300"
                  style={{ borderColor: 'rgba(52,211,153,0.3)', background: 'rgba(52,211,153,0.08)' }}
                >
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  <span>Open to {portfolio.openToRoles.slice(0, 2).join(' · ')}</span>
                </div>
              )}
            </div>

            {/* Section Index Nav */}
            <nav aria-label="Portfolio sections" className="hidden space-y-1 border-t border-white/[0.08] pt-4 lg:block">
              {navItems
                .filter((n) => n.show)
                .map((n) => {
                  const active = activeSection === n.id;
                  return (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => handleJump(n.id)}
                      className="group flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left text-xs transition-colors hover:bg-white/[0.04]"
                    >
                      <span
                        className="font-mono text-[10px] transition-colors"
                        style={{ color: active ? palette.accent : '#64748B' }}
                      >
                        {n.num}
                      </span>
                      <span
                        className={`h-px transition-all ${active ? 'w-8' : 'w-4 bg-slate-600 group-hover:w-6'}`}
                        style={active ? { backgroundColor: palette.accent } : undefined}
                      />
                      <span className={`font-semibold tracking-wide ${active ? 'text-white' : 'text-slate-400 group-hover:text-slate-200'}`}>
                        {n.label}
                      </span>
                    </button>
                  );
                })}
            </nav>

            {/* Quick Recruiter Actions */}
            <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.08] pt-4">
              <button
                type="button"
                onClick={() => void handleCopyPitch()}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-3 text-[11px] font-semibold text-slate-200 transition-colors hover:bg-white/[0.08]"
              >
                {copiedPitch ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedPitch ? 'Pitch Copied' : 'Copy Summary'}</span>
              </button>
              {safePortfolioHref && (
                <a
                  href={safePortfolioHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/12 bg-white/[0.04] px-3 text-[11px] font-semibold text-slate-200 transition-colors hover:bg-white/[0.08]"
                >
                  <span>Website</span>
                  <ArrowUpRight className="h-3.5 w-3.5" style={{ color: palette.accent }} />
                </a>
              )}
            </div>
          </div>
        </aside>

        {/* Scrollable Interactive Story Column */}
        <div className="space-y-9">
          {/* 01 About & Interactive Skill Cross-Filter */}
          <section id="pf-sec-about" className="scroll-mt-8 space-y-4">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">
              <Sparkles className="h-3.5 w-3.5" style={{ color: palette.accent }} />
              <span>About</span>
            </div>
            <p className="text-sm leading-relaxed text-slate-300">
              {portfolio.summary || 'Add your short career story in Settings → Profile to introduce yourself to hiring teams.'}
            </p>

            {/* Interactive Skill Filter */}
            {portfolio.skills.length > 0 && (
              <div className="rounded-2xl border border-white/[0.08] bg-[#0D1424]/75 p-4">
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold text-slate-300">
                    Click a skill to highlight matching roles &amp; projects
                  </p>
                  {selectedSkill && (
                    <button
                      type="button"
                      onClick={() => setSelectedSkill(null)}
                      className="inline-flex items-center gap-1 text-[11px] font-medium hover:underline"
                      style={{ color: palette.accent }}
                    >
                      <X className="h-3 w-3" />
                      <span>
                        Clear &ldquo;{selectedSkill}&rdquo; ({filteredMilestones.length} roles · {filteredProjects.length} projects)
                      </span>
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {portfolio.skills.map((skill) => {
                    const active = selectedSkill === skill;
                    return (
                      <button
                        key={skill}
                        type="button"
                        onClick={() => setSelectedSkill(active ? null : skill)}
                        className="rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-all"
                        style={
                          active
                            ? { borderColor: palette.border, background: palette.softBg, color: '#FFFFFF' }
                            : { borderColor: 'rgba(255,255,255,0.09)', background: 'rgba(255,255,255,0.03)', color: '#CBD5E1' }
                        }
                      >
                        {skill}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* 02 Interactive Experience Timeline */}
          {orderedMilestones.length > 0 && (
            <section id="pf-sec-experience" className="scroll-mt-8 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">
                  <Briefcase className="h-3.5 w-3.5" style={{ color: palette.accent }} />
                  <span>Experience ({filteredMilestones.length})</span>
                </h3>
                {selectedSkill && filteredMilestones.length === 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedSkill(null)}
                    className="text-[11px] underline"
                    style={{ color: palette.accent }}
                  >
                    Show all roles
                  </button>
                )}
              </div>

              <div className="space-y-2.5">
                {filteredMilestones.map((m, idx) => {
                  const open = expandedRoleIdx === idx || filteredMilestones.length <= 2;
                  return (
                    <div
                      key={`${m.company}-${idx}`}
                      className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0D1424]/75 transition-colors hover:border-white/20"
                    >
                      <button
                        type="button"
                        onClick={() => setExpandedRoleIdx(open && expandedRoleIdx === idx ? -1 : idx)}
                        className="flex w-full items-start justify-between gap-4 p-4 text-left"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-baseline gap-2">
                            <span className="text-sm font-bold text-white">{m.role}</span>
                            <span className="text-xs font-medium" style={{ color: palette.accent }}>
                              · {m.company}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-400">
                            {m.employmentType}
                            {m.location ? ` · ${m.location}` : ''}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="font-mono text-[11px] text-slate-400">
                            {m.startDate} — {m.isCurrent ? 'Present' : m.endDate || 'Present'}
                          </span>
                          {open ? (
                            <ChevronUp className="h-4 w-4 text-slate-400" />
                          ) : (
                            <ChevronDown className="h-4 w-4 text-slate-400" />
                          )}
                        </div>
                      </button>

                      {open && (
                        <div className="border-t border-white/[0.06] px-4 pb-4 pt-3 text-xs">
                          {m.responsibilities.length > 0 && (
                            <ul className="list-disc space-y-1.5 pl-4 text-slate-300">
                              {m.responsibilities.map((r, i) => (
                                <li key={i}>{r}</li>
                              ))}
                            </ul>
                          )}
                          {m.skills && m.skills.length > 0 && (
                            <div className="mt-3 flex flex-wrap gap-1.5">
                              {m.skills.map((s) => (
                                <span
                                  key={s}
                                  className="rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 text-[10px] text-slate-300"
                                >
                                  {s}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* 03 Featured Projects Grid + Interactive Inspector */}
          {(portfolio.caseStudies || []).length > 0 && (
            <section id="pf-sec-projects" className="scroll-mt-8 space-y-3">
              <h3 className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">
                <Layers className="h-3.5 w-3.5" style={{ color: palette.accent }} />
                <span>Featured Projects ({filteredProjects.length})</span>
              </h3>

              <div className="grid gap-3 sm:grid-cols-2">
                {filteredProjects.map((cs) => (
                  <button
                    key={cs.id}
                    type="button"
                    onClick={() => setSelectedProject(cs)}
                    className="group rounded-2xl border border-white/[0.08] bg-[#0D1424]/75 p-4 text-left transition-all hover:border-white/25 hover:bg-[#111B30]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                        {cs.company || 'Featured'}
                      </p>
                      <ArrowUpRight className="h-3.5 w-3.5 text-slate-500 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-white" />
                    </div>
                    <h4 className="mt-1 text-sm font-bold text-white">{cs.title}</h4>
                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-300">
                      {cs.outcome || cs.problem}
                    </p>
                    {cs.tags.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1">
                        {cs.tags.slice(0, 4).map((t) => (
                          <span
                            key={t}
                            className="rounded border border-white/[0.08] bg-white/[0.03] px-1.5 py-0.5 text-[10px] text-slate-400"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    )}
                  </button>
                ))}
              </div>

              {selectedProject && (
                <div className="animate-panel-enter rounded-2xl border border-white/15 bg-[#0F172A] p-5 text-xs">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-wider" style={{ color: palette.accent }}>
                        {selectedProject.company} {selectedProject.role ? `· ${selectedProject.role}` : ''}
                      </p>
                      <h4 className="mt-0.5 font-display text-base font-bold text-white">
                        {selectedProject.title}
                      </h4>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedProject(null)}
                      aria-label="Close project details"
                      className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="mt-3 grid gap-3 sm:grid-cols-3">
                    <div className="rounded-xl bg-white/[0.03] p-3">
                      <p className="text-[10px] font-semibold uppercase text-slate-400">Context</p>
                      <p className="mt-1 leading-relaxed text-slate-300">{selectedProject.problem || 'Project scope & goal.'}</p>
                    </div>
                    <div className="rounded-xl bg-white/[0.03] p-3">
                      <p className="text-[10px] font-semibold uppercase text-slate-400">Approach</p>
                      <p className="mt-1 leading-relaxed text-slate-300">{selectedProject.approach || 'Execution & craft.'}</p>
                    </div>
                    <div className="rounded-xl border border-emerald-400/20 bg-emerald-500/8 p-3">
                      <p className="text-[10px] font-semibold uppercase text-emerald-300">Outcome</p>
                      <p className="mt-1 leading-relaxed text-emerald-100">{selectedProject.outcome || 'Delivered impact.'}</p>
                    </div>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* 04 Education */}
          {(portfolio.education || []).length > 0 && (
            <section id="pf-sec-education" className="scroll-mt-8 space-y-3">
              <h3 className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">
                <GraduationCap className="h-3.5 w-3.5" style={{ color: palette.accent }} />
                <span>Education</span>
              </h3>
              <div className="grid gap-3 sm:grid-cols-2">
                {(portfolio.education || []).map((edu) => (
                  <div key={edu.id} className="rounded-2xl border border-white/[0.08] bg-[#0D1424]/75 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                          {edu.level === 'school' ? 'Schooling' : edu.level === 'college' ? 'College' : 'Certification'}
                        </p>
                        <h4 className="mt-0.5 text-sm font-bold text-white">{edu.institution}</h4>
                        <p className="text-xs text-slate-300">
                          {edu.degree}
                          {edu.field ? ` · ${edu.field}` : ''}
                        </p>
                      </div>
                      <span className="shrink-0 font-mono text-[11px] text-slate-400">
                        {edu.startYear} — {edu.endYear || 'Present'}
                      </span>
                    </div>
                    {edu.highlights && (
                      <p className="mt-2 text-xs leading-relaxed text-slate-400">{edu.highlights}</p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 05 Interactive Recruiter Q&A Session */}
          {portfolio.allowAiTwin !== false && (
            <section
              id="pf-sec-twin"
              className="scroll-mt-8 rounded-2xl border bg-[#0D1424]/85 p-5"
              style={{ borderColor: palette.border }}
            >
              <div className="mb-3 flex items-center gap-2.5">
                <div
                  className="flex h-8 w-8 items-center justify-center rounded-lg"
                  style={{ backgroundColor: palette.softBg, color: palette.accent }}
                >
                  <Bot className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="font-display text-sm font-bold text-white">
                    Interactive Q&amp;A with {(portfolio.fullName || 'Candidate').split(' ')[0]}&rsquo;s Portfolio
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Grounded strictly in this public snapshot — private salary &amp; contact details stay hidden.
                  </p>
                </div>
              </div>

              <div className="mb-3 flex flex-wrap gap-1.5">
                {QUICK_PITCH_PROMPTS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    disabled={asking}
                    onClick={() => void submitTwinQuestion(chip)}
                    className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-slate-200 transition-colors hover:border-white/25 hover:bg-white/[0.08] disabled:opacity-50"
                  >
                    {chip}
                  </button>
                ))}
              </div>

              {chat.length > 0 && (
                <div className="mb-3 max-h-56 space-y-2 overflow-y-auto pr-1">
                  {chat.map((msg, i) => (
                    <div
                      key={i}
                      className={`rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                        msg.role === 'user'
                          ? 'ml-auto max-w-[85%] bg-[#4DA3FF]/20 text-white'
                          : 'mr-auto max-w-[92%] border border-white/10 bg-white/[0.04] text-slate-200'
                      }`}
                    >
                      {msg.text}
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={handleTwinSubmit} className="flex gap-2">
                <input
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder="Ask about skills, featured projects, or availability…"
                  className="h-9 flex-1 rounded-xl border border-white/10 bg-[#070B14] px-3 text-xs text-white placeholder:text-slate-500 focus:border-[#4DA3FF]/60 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={asking || !question.trim()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-bold text-[#060A14] disabled:opacity-50"
                  style={{ backgroundColor: palette.accent }}
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>{asking ? 'Thinking…' : 'Ask'}</span>
                </button>
              </form>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bot,
  Briefcase,
  CheckCircle2,
  GraduationCap,
  MapPin,
  Send,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { PublicPortfolio } from '../../types/career';
import { askPortfolioAiTwin } from '../../services/aiService';
import { fetchPublicPortfolioBySlug } from '../../services/firestoreService';
import { TrainJourney3D } from './TrainJourney3D';
import { InteractivePortfolioSession } from './InteractivePortfolioSession';

const PUBLIC_PORTFOLIOS_KEY = 'cc_os_public_portfolios_v1';

export function loadPublicPortfolioBySlug(slug: string): PublicPortfolio | null {
  try {
    const raw = window.localStorage.getItem(PUBLIC_PORTFOLIOS_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, PublicPortfolio>;
    return map[slug.toLowerCase()] ?? null;
  } catch {
    return null;
  }
}

export function PublicPortfolioPage({
  slug,
  onBackToApp,
}: {
  slug: string;
  onBackToApp: () => void;
}) {
  const [portfolio, setPortfolio] = useState<PublicPortfolio | null>(() =>
    loadPublicPortfolioBySlug(slug)
  );
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'interactive' | '3d'>('interactive');
  const [question, setQuestion] = useState('');
  const [chat, setChat] = useState<Array<{ role: 'user' | 'twin'; text: string }>>([]);
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchPublicPortfolioBySlug(slug)
      .then((cloudDoc) => {
        if (!active) return;
        if (cloudDoc) {
          setPortfolio(cloudDoc);
        } else {
          setPortfolio(loadPublicPortfolioBySlug(slug));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  async function handleAskTwin(e: React.FormEvent) {
    e.preventDefault();
    if (!portfolio || !question.trim() || asking) return;
    const q = question.trim();
    setQuestion('');
    setChat((prev) => [...prev, { role: 'user', text: q }]);
    setAsking(true);
    try {
      const answer = await askPortfolioAiTwin({ question: q, portfolio });
      setChat((prev) => [...prev, { role: 'twin', text: answer }]);
    } catch (err) {
      setChat((prev) => [
        ...prev,
        {
          role: 'twin',
          text:
            err instanceof Error
              ? err.message
              : 'AI Twin could not respond right now. Review the published milestones above.',
        },
      ]);
    } finally {
      setAsking(false);
    }
  }

  if (loading && !portfolio) {
    return (
      <div className="relative z-10 flex min-h-screen items-center justify-center px-5 text-xs text-slate-400">
        Loading portfolio /u/{slug}…
      </div>
    );
  }

  if (!portfolio) {
    return (
      <div className="relative z-10 flex min-h-screen items-center justify-center px-5">
        <div className="max-w-md rounded-2xl border border-white/10 bg-[#101827]/95 p-7 text-center">
          <Sparkles className="mx-auto mb-3 h-7 w-7 text-slate-400" />
          <h1 className="font-display text-xl font-bold text-white">Portfolio not published yet</h1>
          <p className="mt-2 text-xs text-slate-400">
            No public CareerChoice portfolio was found at <code>/u/{slug}</code>. Open My Career → Public Portfolio to publish it.
          </p>
          <button
            type="button"
            onClick={onBackToApp}
            className="mt-5 inline-flex h-10 items-center gap-2 rounded-xl bg-[#4DA3FF] px-5 text-xs font-bold text-[#060A14]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to CareerChoice</span>
          </button>
        </div>
      </div>
    );
  }

  const themeAccent =
    portfolio.theme === 'emerald-minimal'
      ? '#55E6A5'
      : portfolio.theme === 'cobalt-glass'
        ? '#4DA3FF'
        : '#36E0D0';

  return (
    <div className="relative z-10 min-h-screen bg-[#070B14] px-4 py-8 text-[#F8FAFC] sm:px-6">
      <div className="mx-auto max-w-4xl">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackToApp}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/[0.08]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Workspace</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-white/10 bg-[#0D1424] p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setViewMode('interactive')}
                className={`rounded-lg px-3 py-1 font-semibold transition-colors ${
                  viewMode === 'interactive' ? 'bg-[#4DA3FF] text-[#060A14]' : 'text-slate-400 hover:text-white'
                }`}
              >
                Interactive Session
              </button>
              <button
                type="button"
                onClick={() => setViewMode('3d')}
                className={`rounded-lg px-3 py-1 font-semibold transition-colors ${
                  viewMode === '3d' ? 'bg-[#36E0D0] text-[#060A14]' : 'text-slate-400 hover:text-white'
                }`}
              >
                3D Train Stage
              </button>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Private Salary Fields Stripped</span>
            </span>
          </div>
        </div>

        {viewMode === 'interactive' ? (
          <InteractivePortfolioSession portfolio={portfolio} />
        ) : (
          <>
            {/* Full 3D Nighttime Career Train */}
            <section className="mb-6">
              <TrainJourney3D portfolio={portfolio} heightClass="h-[480px] sm:h-[580px]" />
            </section>

            {/* Hero Card */}
            <section className="rounded-3xl border border-white/10 bg-[#0D1526]/90 p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-widest" style={{ color: themeAccent }}>
                /u/{portfolio.slug}
              </p>
              <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-white">
                {portfolio.fullName}
              </h1>
              <p className="mt-1 text-sm font-medium text-slate-300">{portfolio.headline}</p>
              <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                {portfolio.location && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" />
                    {portfolio.location}
                  </span>
                )}
                {portfolio.openToRoles.length > 0 && (
                  <span className="inline-flex items-center gap-1 text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Open to: {portfolio.openToRoles.join(', ')}
                  </span>
                )}
              </div>
            </div>
          </div>

          <p className="mt-5 text-sm leading-relaxed text-slate-300">{portfolio.summary}</p>

          <div className="mt-5 flex flex-wrap gap-1.5">
            {portfolio.skills.map((s) => (
              <span
                key={s}
                className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-slate-200"
              >
                {s}
              </span>
            ))}
          </div>
        </section>

        {/* Education (Schooling & College) */}
        {(portfolio.education || []).length > 0 && (
          <section className="mt-6 rounded-3xl border border-white/10 bg-[#0D1526]/85 p-6">
            <h2 className="mb-4 flex items-center gap-2 font-display text-lg font-bold text-white">
              <GraduationCap className="h-4 w-4" style={{ color: themeAccent }} />
              <span>Schooling &amp; College</span>
            </h2>
            <div className="grid gap-3 md:grid-cols-2">
              {(portfolio.education || []).map((edu) => (
                <div key={edu.id} className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                        {edu.level === 'school' ? 'Schooling' : edu.level === 'college' ? 'College' : 'Certification'}
                      </p>
                      <h3 className="mt-0.5 text-sm font-bold text-white">{edu.institution}</h3>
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

        {/* Career Timeline (NO SALARY) */}
        <section className="mt-6 rounded-3xl border border-white/10 bg-[#0D1526]/85 p-6">
          <h2 className="mb-4 flex items-center gap-2 font-display text-lg font-bold text-white">
            <Briefcase className="h-4 w-4" style={{ color: themeAccent }} />
            <span>Career Journey</span>
          </h2>
          <div className="space-y-4">
            {portfolio.milestones.map((m, idx) => (
              <div key={`${m.company}-${idx}`} className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-white">{m.role}</h3>
                    <p className="text-xs text-slate-400">
                      {m.company} · {m.employmentType}
                      {m.location ? ` · ${m.location}` : ''}
                    </p>
                  </div>
                  <span className="font-mono text-[11px] text-slate-400">
                    {m.startDate} — {m.isCurrent ? 'Present' : m.endDate || 'Present'}
                  </span>
                </div>
                {m.responsibilities.length > 0 && (
                  <ul className="mt-2.5 list-disc space-y-1 pl-4 text-xs text-slate-300">
                    {m.responsibilities.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* AI Case Studies */}
        {portfolio.caseStudies.length > 0 && (
          <section className="mt-6 rounded-3xl border border-white/10 bg-[#0D1526]/85 p-6">
            <h2 className="mb-4 flex items-center gap-2 font-display text-lg font-bold text-white">
              <Sparkles className="h-4 w-4 text-[#9275FF]" />
              <span>Featured Case Studies</span>
            </h2>
            <div className="grid gap-4 md:grid-cols-2">
              {portfolio.caseStudies.map((cs) => (
                <article key={cs.id} className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    {cs.company} · {cs.role}
                  </p>
                  <h3 className="mt-1 text-sm font-bold text-white">{cs.title}</h3>
                  <p className="mt-2 text-xs text-slate-300">
                    <strong className="text-slate-100">Problem:</strong> {cs.problem}
                  </p>
                  <p className="mt-1.5 text-xs text-slate-300">
                    <strong className="text-slate-100">Approach:</strong> {cs.approach}
                  </p>
                  <p className="mt-1.5 text-xs text-emerald-300">
                    <strong className="text-emerald-200">Outcome:</strong> {cs.outcome}
                  </p>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* Ask My AI Twin */}
        {portfolio.allowAiTwin && (
          <section className="mt-6 rounded-3xl border border-[#4DA3FF]/25 bg-[#0D1526]/90 p-6">
            <div className="mb-3 flex items-center gap-2">
              <Bot className="h-5 w-5 text-[#4DA3FF]" />
              <div>
                <h2 className="font-display text-base font-bold text-white">
                  Ask {portfolio.fullName.split(' ')[0]}’s AI Twin
                </h2>
                <p className="text-[11px] text-slate-400">
                  Strictly grounded in this public portfolio — private compensation is never disclosed.
                </p>
              </div>
            </div>

            {chat.length > 0 && (
              <div className="mb-4 space-y-2.5">
                {chat.map((msg, i) => (
                  <div
                    key={i}
                    className={`rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                      msg.role === 'user'
                        ? 'ml-auto max-w-[85%] bg-[#4DA3FF]/20 text-white'
                        : 'mr-auto max-w-[90%] border border-white/10 bg-white/[0.04] text-slate-200'
                    }`}
                  >
                    {msg.text}
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleAskTwin} className="flex gap-2">
              <input
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask about skills, architecture experience, or availability…"
                className="h-10 flex-1 rounded-xl border border-white/10 bg-[#070B14] px-3.5 text-xs text-white placeholder:text-slate-500 focus:border-[#4DA3FF]/60 focus:outline-none"
              />
              <button
                type="submit"
                disabled={asking || !question.trim()}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#4DA3FF] px-4 text-xs font-bold text-[#060A14] disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                <span>{asking ? 'Thinking…' : 'Ask'}</span>
              </button>
            </form>
          </section>
        )}
          </>
        )}
      </div>
    </div>
  );
}

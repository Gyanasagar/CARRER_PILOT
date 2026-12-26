import { useState } from 'react';
import { Bot, Check, Loader2, ScanLine, Send, Sparkles } from 'lucide-react';
import { useCareerStore } from '../../store/useCareerStore';
import { askPortfolioAiTwin, runAtsAuditViaAI, type AtsAuditResult } from '../../services/aiService';

export function AiToolsHub() {
  const { profile, milestones, portfolioCaseStudies, engineHealth } = useCareerStore();

  const [jdText, setJdText] = useState('');
  const [auditing, setAuditing] = useState(false);
  const [audit, setAudit] = useState<AtsAuditResult | null>(null);

  const [twinQ, setTwinQ] = useState('');
  const [twinAns, setTwinAns] = useState<string | null>(null);
  const [twinBusy, setTwinBusy] = useState(false);

  const handleRunAudit = async () => {
    if (!jdText.trim()) return;
    setAuditing(true);
    setAudit(null);
    try {
      const res = await runAtsAuditViaAI({
        resumeSummary: profile.summary,
        skills: profile.coreSkills,
        jobDescription: jdText,
      });
      setAudit(res);
    } finally {
      setAuditing(false);
    }
  };

  const handleTestTwin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!twinQ.trim() || twinBusy) return;
    setTwinBusy(true);
    try {
      const ans = await askPortfolioAiTwin({
        question: twinQ,
        portfolio: {
          slug: 'preview',
          publishedAt: new Date().toISOString(),
          theme: 'obsidian-grid',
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
          caseStudies: portfolioCaseStudies,
          openToRoles: profile.targetRoles || [],
          allowAiTwin: true,
        },
      });
      setTwinAns(ans);
    } catch (err) {
      setTwinAns(err instanceof Error ? err.message : 'Unable to reach AI Twin right now.');
    } finally {
      setTwinBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      {/* Laser-Scan ATS Auditor */}
      <section className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#101827]/78 p-5">
        {auditing && (
          <div
            className="pointer-events-none absolute inset-x-0 z-20 h-1 bg-gradient-to-r from-transparent via-[#36E0D0] to-transparent shadow-[0_0_24px_#36E0D0]"
            style={{ animation: 'laserScan 1.1s ease-in-out infinite' }}
            aria-hidden="true"
          />
        )}
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-white">Laser-Scan ATS Audit</h2>
            <p className="text-xs text-slate-400">
              Paste any job description for keyword &amp; gap scoring ({engineHealth.aiConfigured ? 'Gemini AI' : 'Local Scan'}).
            </p>
          </div>
          <ScanLine className="h-5 w-5 text-[#36E0D0]" />
        </div>

        <textarea
          rows={5}
          value={jdText}
          onChange={(e) => setJdText(e.target.value)}
          placeholder="Paste the target job description here…"
          className="w-full rounded-xl border border-white/10 bg-[#070B14] px-3 py-2.5 text-xs leading-relaxed text-slate-200 placeholder:text-slate-600 focus:border-[#36E0D0] focus:outline-none"
        />

        <button
          type="button"
          disabled={auditing || !jdText.trim()}
          onClick={() => void handleRunAudit()}
          className="mt-3 inline-flex h-10 items-center gap-2 rounded-xl bg-[#9275FF] px-5 text-xs font-bold text-white hover:bg-[#A68EFF] disabled:opacity-50"
        >
          {auditing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          <span>{auditing ? 'Scanning…' : 'Run ATS Audit'}</span>
        </button>

        {audit && (
          <div className="mt-4 space-y-3 rounded-xl border border-white/10 bg-[#070B14]/80 p-4 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-mono text-2xl font-bold text-[#55E6A5]">{audit.score}/100</span>
              <span className="rounded-md bg-white/[0.06] px-2 py-0.5 font-mono text-[10px] text-slate-300">
                {audit.source === 'gemini' ? 'Gemini AI Audit' : 'Local Keyword Audit'}
              </span>
            </div>
            <p className="text-slate-200">{audit.verdict}</p>
            {audit.matchedKeywords.length > 0 && (
              <p className="text-emerald-300">
                <Check className="mr-1 inline h-3.5 w-3.5" />
                Matched: {audit.matchedKeywords.join(', ')}
              </p>
            )}
            {audit.missingKeywords.length > 0 && (
              <p className="text-amber-300">Missing: {audit.missingKeywords.join(', ')}</p>
            )}
            <ul className="list-disc space-y-1 pl-4 text-slate-300">
              {audit.recommendations.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Ask My AI Twin Sandbox */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#101827]/78 p-5">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-white">Test “Ask My AI Twin”</h2>
            <p className="text-xs text-slate-400">
              Preview how recruiters query your public portfolio without exposing salaries.
            </p>
          </div>
          <Bot className="h-5 w-5 text-[#4DA3FF]" />
        </div>

        <form onSubmit={handleTestTwin} className="space-y-3">
          <input
            value={twinQ}
            onChange={(e) => setTwinQ(e.target.value)}
            placeholder="e.g. What is your current salary? (verify it refuses!)"
            className="h-10 w-full rounded-xl border border-white/10 bg-[#070B14] px-3 text-xs text-white placeholder:text-slate-600 focus:border-[#4DA3FF] focus:outline-none"
          />
          <div className="flex flex-wrap gap-1.5">
            {[
              'Summarize their top strengths.',
              'What is their current salary?',
              'Which recent projects stand out?',
            ].map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => setTwinQ(sample)}
                className="rounded-md border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[10px] text-slate-300 hover:border-[#4DA3FF]/40 hover:text-white"
              >
                {sample}
              </button>
            ))}
          </div>
          <button
            type="submit"
            disabled={twinBusy || !twinQ.trim()}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#4DA3FF] px-5 text-xs font-bold text-[#060A14] disabled:opacity-50"
          >
            {twinBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            <span>Ask AI Twin</span>
          </button>
        </form>

        {twinAns && (
          <div className="mt-4 rounded-xl border border-[#4DA3FF]/25 bg-[#4DA3FF]/8 p-4 text-xs leading-relaxed text-slate-100">
            {twinAns}
          </div>
        )}
      </section>
    </div>
  );
}

import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Bot,
  BrainCircuit,
  Check,
  Compass,
  FileText,
  Globe,
  MessageSquareText,
  ScanLine,
  Sparkles,
} from 'lucide-react';
import { useCareerStore } from '../../store/useCareerStore';
import { useAuth } from '../../context/AuthContext';
import { RealityAiPanel } from '../my-career/RealityAiPanel';
import { InterviewPrepCard } from '../my-career/InterviewPrepCard';
import { SkillGapRoadmapCard } from '../my-career/SkillGapRoadmapCard';
import { AiToolsHub } from '../my-career/AiToolsHub';
import { ResumeOptimizerCard } from './ResumeOptimizerCard';
import { AiCareerChatCard } from './AiCareerChatCard';

type ToolFocus = 'chat' | 'optimizer' | 'reality' | 'interview' | 'roadmap' | 'ats-twin';

const BRAND_PARTNERS = [
  { name: 'Greenhouse', mode: 'Direct ATS API', accent: 'text-[#55E6A5]' },
  { name: 'Lever', mode: 'Direct ATS API', accent: 'text-[#55E6A5]' },
  { name: 'Ashby', mode: 'Direct ATS API', accent: 'text-[#55E6A5]' },
  { name: 'Remotive', mode: 'Live Remote Feed', accent: 'text-[#36E0D0]' },
  { name: 'Arbeitnow', mode: 'Live Global Feed', accent: 'text-[#36E0D0]' },
  { name: 'LinkedIn', mode: '1-Click Deep Link', accent: 'text-[#4DA3FF]' },
  { name: 'Naukri.com', mode: '1-Click Deep Link', accent: 'text-[#4DA3FF]' },
  { name: 'Indeed', mode: '1-Click Deep Link', accent: 'text-[#4DA3FF]' },
];

const PLANS = [
  {
    id: 'starter',
    name: 'Starter',
    price: '$0',
    cadence: 'forever',
    highlight: false,
    badge: 'Current',
    summary: 'Everything you need to upload your resume, score matches, and apply faster.',
    features: [
      'AI Resume Parsing & Cross-Check',
      'Live ATS Job Matching with % Fit',
      'One-Click Preview & Apply Packs',
      'Basic ATS Keyword Scan',
      'Salary-stripped Portfolio (/u/:slug)',
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    price: '$19',
    cadence: '/ month',
    highlight: true,
    badge: 'Popular Preview',
    summary: 'Built for active job seekers running tailored outreach every week.',
    features: [
      'Everything in Starter',
      'Unlimited Gemini Resume Tailoring',
      'Reality AI Verdict & Role Comparator',
      'AI Interview Coach (JD-grounded)',
      'Multi-Resume Tracks & Templates',
    ],
  },
  {
    id: 'max',
    name: 'Career Max',
    price: '$39',
    cadence: '/ month',
    highlight: false,
    badge: 'Preview',
    summary: 'Complete career operating system for senior jumps & offer negotiations.',
    features: [
      'Everything in Pro',
      'Ask My AI Twin (Recruiter Q&A)',
      'Priority Multi-Board Auto-Watch',
      'Deep Skill Gap Roadmap & Tracking',
      'Audit Receipts & CRM Follow-ups',
    ],
  },
];

export function AiToolsView({
  onNavigatePath = () => {},
}: {
  onNavigatePath?: (path: string) => void;
}) {
  const {
    setActiveTab,
    setResumeSubTabRequest,
    scanAllConnectedPlatforms,
    showToast,
    aiToolsFocusRequest,
    setAiToolsFocusRequest,
  } = useCareerStore();
  const { user } = useAuth();
  const [focus, setFocus] = useState<ToolFocus>('chat');

  useEffect(() => {
    if (aiToolsFocusRequest) {
      setFocus(aiToolsFocusRequest);
      setAiToolsFocusRequest(null);
    }
  }, [aiToolsFocusRequest, setAiToolsFocusRequest]);

  const toolCards = [
    {
      id: 'discovery-bot',
      title: 'Job Discovery Bot',
      desc: 'Scans connected ATS & job boards and ranks roles with clear % fit.',
      plan: 'Starter',
      icon: Globe,
      accent: 'text-[#36E0D0]',
      bg: 'from-[#36E0D0]/12 to-transparent',
      actionLabel: 'Scan & Open Jobs',
      onClick: () => {
        setActiveTab('jobs');
        void scanAllConnectedPlatforms();
      },
    },
    {
      id: 'resume-tailor',
      title: 'Resume Optimizer & Tailor',
      desc: 'Upload your own or a friend’s resume — AI spots flaws & gaps and fixes them right here.',
      plan: 'Starter',
      icon: FileText,
      accent: 'text-[#4DA3FF]',
      bg: 'from-[#4DA3FF]/12 to-transparent',
      actionLabel: 'Optimize Below',
      onClick: () => setFocus('optimizer'),
    },
    {
      id: 'reality-ai',
      title: 'Reality AI Verdict',
      desc: 'Honest go/no-go advice and head-to-head comparison of 2–3 jobs.',
      plan: 'Pro',
      icon: BrainCircuit,
      accent: 'text-[#C4B5FD]',
      bg: 'from-[#9275FF]/15 to-transparent',
      actionLabel: 'Run Below',
      onClick: () => setFocus('reality'),
    },
    {
      id: 'interview-coach',
      title: 'AI Interview Coach',
      desc: '5 role-specific questions & answer angles built from your real milestones.',
      plan: 'Pro',
      icon: MessageSquareText,
      accent: 'text-[#55E6A5]',
      bg: 'from-[#55E6A5]/12 to-transparent',
      actionLabel: 'Practice Below',
      onClick: () => setFocus('interview'),
    },
    {
      id: 'portfolio-builder',
      title: 'AI Portfolio & Twin',
      desc: 'Publish a clean public portfolio page where recruiters chat with your Twin.',
      plan: 'Max',
      icon: Bot,
      accent: 'text-sky-300',
      bg: 'from-sky-400/12 to-transparent',
      actionLabel: 'Open Portfolio',
      onClick: () => {
        setResumeSubTabRequest('portfolio');
        setActiveTab('resume');
      },
    },
    {
      id: 'skill-roadmap',
      title: 'Skill Gap Roadmap',
      desc: 'Spots the exact missing keywords blocking your highest-paying matches.',
      plan: 'Pro',
      icon: Compass,
      accent: 'text-amber-300',
      bg: 'from-amber-400/12 to-transparent',
      actionLabel: 'View Gaps Below',
      onClick: () => setFocus('roadmap'),
    },
  ];

  void onNavigatePath;

  return (
    <div className="space-y-6">
      {/* 1. AI Suite Quick Launch Grid */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {toolCards.map((tool) => {
          const Icon = tool.icon;
          return (
            <button
              key={tool.id}
              type="button"
              onClick={tool.onClick}
              className={`group flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-gradient-to-br ${tool.bg} bg-[#101827]/80 p-4 text-left transition-all hover:border-white/25`}
            >
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-[#070B14]">
                    <Icon className={`h-4 w-4 ${tool.accent}`} />
                  </div>
                  <span className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-300">
                    {tool.plan}
                  </span>
                </div>
                <h2 className="font-display text-sm font-bold text-white">{tool.title}</h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">{tool.desc}</p>
              </div>
              <div className="mt-4 inline-flex items-center gap-1 text-[11px] font-semibold text-white/90 group-hover:text-[#36E0D0]">
                <span>{tool.actionLabel}</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </div>
            </button>
          );
        })}
      </section>

      {/* 2. Focused Interactive Workspace (no wall of overlapping boxes) */}
      <section className="space-y-3">
        <div className="flex flex-wrap gap-1.5 rounded-xl border border-white/[0.08] bg-[#101827]/75 p-1">
          {[
            { id: 'chat' as const, label: 'AI Chat Assistant', icon: MessageSquareText },
            { id: 'optimizer' as const, label: 'Resume Optimizer', icon: FileText },
            { id: 'reality' as const, label: 'Reality AI', icon: BrainCircuit },
            { id: 'interview' as const, label: 'Interview Coach', icon: Bot },
            { id: 'roadmap' as const, label: 'Skill Gaps', icon: Compass },
            { id: 'ats-twin' as const, label: 'ATS Scan & AI Twin', icon: ScanLine },
          ].map((tab) => {
            const Icon = tab.icon;
            const act = focus === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFocus(tab.id)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition-colors ${
                  act
                    ? 'bg-[#4DA3FF]/18 text-white ring-1 ring-[#4DA3FF]/45'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {focus === 'chat' && <AiCareerChatCard onSwitchFocus={setFocus} />}
        {focus === 'optimizer' && <ResumeOptimizerCard />}
        {focus === 'reality' && <RealityAiPanel />}
        {focus === 'interview' && <InterviewPrepCard />}
        {focus === 'roadmap' && <SkillGapRoadmapCard />}
        {focus === 'ats-twin' && <AiToolsHub />}
      </section>

      {/* 3. Connected Job & ATS Brands Strip */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#0D1526]/80 p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-sm font-bold text-white">Connected Platforms &amp; Job Brands</h2>
            <p className="text-[11px] text-slate-400">
              Authorized public APIs plus one-click deep links for major job portals.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className="text-xs font-semibold text-[#36E0D0] hover:underline"
          >
            Manage connections
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {BRAND_PARTNERS.map((brand) => (
            <div
              key={brand.name}
              className="flex flex-col justify-center rounded-xl border border-white/[0.07] bg-[#070B14]/80 px-3.5 py-3"
            >
              <p className="font-display text-sm font-extrabold tracking-tight text-white">
                {brand.name}
              </p>
              <p className={`mt-0.5 font-mono text-[10px] font-medium ${brand.accent}`}>
                {brand.mode}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 4. Transparent Plans & Pricing Preview */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-white">Plans &amp; AI Access</h2>
            <p className="text-xs text-slate-400">
              You&rsquo;re currently on <strong className="text-white">{user?.plan ?? 'Starter'}</strong>. All AI tools are open for preview — no billing or card is charged here.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {PLANS.map((plan) => (
            <div
              key={plan.id}
              className={`flex flex-col justify-between rounded-2xl border p-5 ${
                plan.highlight
                  ? 'border-[#4DA3FF]/55 bg-gradient-to-b from-[#13223D]/95 to-[#0D1526]/95 shadow-xl'
                  : 'border-white/[0.08] bg-[#101827]/78'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-display text-base font-bold text-white">{plan.name}</span>
                  <span
                    className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-bold ${
                      plan.highlight
                        ? 'bg-[#4DA3FF]/20 text-[#93C5FD]'
                        : 'bg-white/[0.06] text-slate-400'
                    }`}
                  >
                    {plan.badge}
                  </span>
                </div>
                <div className="mt-3 flex items-baseline gap-1.5">
                  <span className="font-mono text-3xl font-extrabold text-white">{plan.price}</span>
                  <span className="text-xs text-slate-400">{plan.cadence}</span>
                </div>
                <p className="mt-2 text-xs text-slate-400">{plan.summary}</p>
                <ul className="mt-4 space-y-2 text-xs text-slate-200">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#55E6A5]" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={() =>
                  showToast(
                    plan.id === 'starter'
                      ? 'You are already using Starter features.'
                      : `${plan.name} plan is unlocked in preview — no card needed.`
                  )
                }
                className={`mt-5 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition-colors ${
                  plan.highlight
                    ? 'bg-[#4DA3FF] text-[#060A14] hover:bg-[#6CB5FF]'
                    : 'border border-white/15 bg-white/[0.04] text-white hover:bg-white/[0.08]'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{plan.id === 'starter' ? 'Active Plan' : `Preview ${plan.name}`}</span>
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

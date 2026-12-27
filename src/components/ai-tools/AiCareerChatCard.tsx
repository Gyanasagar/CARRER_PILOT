import { useRef, useState } from 'react';
import { ArrowRight, Loader2, MessageCircle, Send } from 'lucide-react';
import { useCareerStore } from '../../store/useCareerStore';
import {
  askCareerAssistantViaAI,
  type CareerChatAction,
  type CareerChatActionTarget,
} from '../../services/aiService';

interface ChatMessage {
  id: string;
  role: 'assistant' | 'user';
  text: string;
  actions?: CareerChatAction[];
}

const QUICK_PROMPTS = [
  'What should I do today?',
  'Who needs a 3-day follow-up?',
  'Optimize my resume',
  'Help me prep for interviews',
  'Find executive or fresher roles',
];

export function AiCareerChatCard({
  onSwitchFocus,
}: {
  onSwitchFocus: (tab: 'optimizer' | 'reality' | 'interview' | 'roadmap' | 'ats-twin') => void;
}) {
  const {
    profile,
    applications,
    overdueFollowUps,
    recentClosedApps,
    archivedClosedApps,
    gmailConnected,
    notifications,
    setActiveTab,
    setResumeSubTabRequest,
    openApplicationsAt,
  } = useCareerStore();

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: `Hi ${profile.fullName?.split(' ')[0] || 'there'}! Ask me what to do next, which recruiters need a 3-day follow-up, how to fix a resume, or where to find roles from entry-level to CEO.`,
      actions: [
        { label: 'Review Follow-Ups', target: 'applications' },
        { label: 'Resume Optimizer', target: 'optimizer' },
        { label: 'Job Discovery', target: 'discover' },
      ],
    },
  ]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const navigateAction = (target: CareerChatActionTarget) => {
    if (target === 'optimizer' || target === 'interview' || target === 'reality' || target === 'roadmap') {
      onSwitchFocus(target);
      return;
    }
    if (target === 'discover') {
      setActiveTab('jobs');
      return;
    }
    if (target === 'applications') {
      openApplicationsAt('applied');
      return;
    }
    if (target === 'portfolio') {
      setResumeSubTabRequest('portfolio');
      setActiveTab('resume');
      return;
    }
    setActiveTab('settings');
  };

  const sendMessage = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || busy) return;
    setInput('');

    const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: 'user', text };
    setMessages((prev) => [...prev, userMsg]);
    setBusy(true);

    try {
      const sentApps = applications.filter((a) => a.approvalStatus !== 'Discovered');
      const reply = await askCareerAssistantViaAI(text, {
        candidateName: profile.fullName || 'Candidate',
        headline: profile.headline || '',
        topSkills: (profile.coreSkills || []).slice(0, 10),
        targetRoles: (profile.targetRoles || []).slice(0, 5),
        appliedCount: sentApps.filter((a) => a.approvalStatus !== 'Rejected' && a.approvalStatus !== 'Expired').length,
        overdueFollowUpCount: overdueFollowUps.length,
        overdueCompanies: overdueFollowUps.map((a) => a.company).slice(0, 5),
        interviewCount: sentApps.filter((a) => a.stage === 'Interview' && a.approvalStatus !== 'Rejected').length,
        offerCount: sentApps.filter((a) => a.stage === 'Offer' && a.approvalStatus !== 'Rejected').length,
        closedRecentCount: recentClosedApps.length,
        archivedCount: archivedClosedApps.length,
        gmailConnected,
        alertCadence: notifications.schedule || 'daily',
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: reply.reply,
          actions: reply.suggestedActions,
        },
      ]);
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border border-white/[0.08] bg-[#0E1422] p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] pb-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#36E0D0]/15 text-[#36E0D0]">
            <MessageCircle className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-display text-sm font-bold text-white">CareerChoice Assistant</h2>
            <p className="text-[11px] text-slate-400">
              Guided help across follow-ups, resumes, interviews, alerts &amp; discovery
            </p>
          </div>
        </div>
        <span className="font-mono text-[11px] tabular-nums text-slate-400">
          {overdueFollowUps.length} follow-up{overdueFollowUps.length === 1 ? '' : 's'} due
        </span>
      </div>

      {/* Conversation thread */}
      <div className="custom-scroll mt-3 max-h-[340px] space-y-3 overflow-y-auto pr-1">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[88%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-[#4DA3FF] font-medium text-[#060A14]'
                  : 'border border-white/[0.08] bg-[#070B14] text-slate-200'
              }`}
            >
              {msg.text}
            </div>
            {msg.actions && msg.actions.length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {msg.actions.map((act) => (
                  <button
                    key={`${msg.id}-${act.target}-${act.label}`}
                    type="button"
                    onClick={() => navigateAction(act.target)}
                    className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#36E0D0]/35 bg-[#36E0D0]/10 px-2.5 text-[11px] font-medium text-[#36E0D0] transition-colors hover:bg-[#36E0D0]/20"
                  >
                    <span>{act.label}</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
        {busy && (
          <div className="inline-flex items-center gap-2 rounded-xl border border-white/[0.08] bg-[#070B14] px-3 py-2 text-xs text-slate-400">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#36E0D0]" />
            <span>Thinking…</span>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Quick prompt starters */}
      <div className="mt-3 flex flex-wrap gap-1.5 border-t border-white/[0.06] pt-3">
        {QUICK_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={busy}
            onClick={() => void sendMessage(prompt)}
            className="h-7 rounded-lg border border-white/10 bg-[#070B14] px-2.5 text-[11px] text-slate-300 transition-colors hover:border-[#4DA3FF]/45 hover:text-white disabled:opacity-50"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Input box */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage(input);
        }}
        className="mt-3 flex items-center gap-2"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask what to do next, draft a follow-up, or jump to a tool…"
          className="h-10 min-w-0 flex-1 rounded-xl border border-white/12 bg-[#070B14] px-3.5 text-xs text-white placeholder:text-slate-500 focus:border-[#36E0D0] focus:outline-none"
        />
        <button
          type="submit"
          disabled={busy || !input.trim()}
          className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-[#36E0D0] px-4 text-xs font-bold text-[#060A14] transition-colors hover:bg-[#59E9DB] disabled:opacity-50"
        >
          <Send className="h-3.5 w-3.5" />
          <span>Ask</span>
        </button>
      </form>
    </div>
  );
}

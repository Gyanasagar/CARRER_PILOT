import type {
  CareerMilestone,
  InterviewPrepResult,
  MatchBreakdown,
  MatchedJob,
  PortfolioCaseStudy,
  PublicPortfolio,
  RealityCheckResult,
  ResumeProfile,
} from '../types/career';
import type { ParsedResumeResult } from '../utils/resumeParser';

export interface EngineHealth {
  status: 'checking' | 'ok' | 'offline';
  aiConfigured: boolean;
  model: string | null;
  jobSources: string[];
}

export async function fetchEngineHealth(): Promise<EngineHealth> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) throw new Error('Health check failed');
    const data = (await res.json()) as {
      status: string;
      aiConfigured: boolean;
      model: string | null;
      jobSources: string[];
    };
    return {
      status: 'ok',
      aiConfigured: Boolean(data.aiConfigured),
      model: data.model ?? null,
      jobSources: Array.isArray(data.jobSources) ? data.jobSources : [],
    };
  } catch {
    return { status: 'offline', aiConfigured: false, model: null, jobSources: [] };
  }
}

export async function parseResumeViaServer(params: {
  filename: string;
  mimeType: string;
  text?: string;
  base64Data?: string;
}): Promise<ParsedResumeResult> {
  const res = await fetch('/api/resume/parse', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const payload = await res.json();
  if (!res.ok) {
    throw new Error(payload?.error || 'Server resume parsing failed.');
  }
  return payload.result as ParsedResumeResult;
}

export async function tailorApplicationViaServer(params: {
  job: MatchedJob;
  profile: ResumeProfile;
  milestones: CareerMilestone[];
}): Promise<{
  tailoredSummary: string;
  coverLetter: string;
  emailSubject: string;
  screeningAnswer: string;
}> {
  const res = await fetch('/api/bot/tailor', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const payload = await res.json();
  if (!res.ok) {
    throw new Error(payload?.error || 'AI tailoring failed.');
  }
  return {
    tailoredSummary: payload.tailoredSummary,
    coverLetter: payload.coverLetter,
    emailSubject: payload.emailSubject,
    screeningAnswer: payload.screeningAnswer,
  };
}

export async function generateCaseStudyViaAI(params: {
  milestone: CareerMilestone;
  projectTitle?: string;
  notes?: string;
}): Promise<Omit<PortfolioCaseStudy, 'id' | 'company' | 'role' | 'createdAt'>> {
  const res = await fetch('/api/ai/case-study', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const payload = await res.json();
  if (!res.ok) {
    throw new Error(payload?.error || 'Could not generate case study.');
  }
  return payload.caseStudy;
}

export async function askPortfolioAiTwin(params: {
  question: string;
  portfolio: PublicPortfolio;
}): Promise<string> {
  const res = await fetch('/api/ai/twin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const payload = await res.json();
  if (!res.ok) {
    throw new Error(payload?.error || 'AI Twin could not answer right now.');
  }
  return String(payload.answer || '');
}

export interface AtsAuditResult {
  source: 'gemini' | 'local';
  score: number;
  matchedKeywords: string[];
  missingKeywords: string[];
  recommendations: string[];
  verdict: string;
}

export async function runAtsAuditViaAI(params: {
  resumeSummary: string;
  skills: string[];
  jobDescription: string;
}): Promise<AtsAuditResult> {
  try {
    const res = await fetch('/api/ai/ats-audit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    if (res.ok) {
      const data = await res.json();
      return {
        source: 'gemini',
        score: data.score,
        matchedKeywords: data.matchedKeywords,
        missingKeywords: data.missingKeywords,
        recommendations: data.recommendations,
        verdict: data.verdict,
      };
    }
  } catch {
    // Fall through to deterministic local scan
  }

  // Deterministic local fallback when AI key is absent
  const jdLow = params.jobDescription.toLowerCase();
  const matched: string[] = [];
  const commonStack = [
    'TypeScript', 'JavaScript', 'React', 'Next.js', 'Node.js', 'Python', 'Go', 'Java',
    'AWS', 'Docker', 'Kubernetes', 'SQL', 'PostgreSQL', 'GraphQL', 'REST', 'CI/CD',
    'System Design', 'Tailwind', 'Testing', 'Redis', 'Microservices', 'Agile',
  ];
  const jdRequired = commonStack.filter((kw) => jdLow.includes(kw.toLowerCase()));
  const skillSet = new Set(params.skills.map((s) => s.toLowerCase()));
  const missing: string[] = [];

  for (const kw of jdRequired) {
    if (skillSet.has(kw.toLowerCase()) || params.resumeSummary.toLowerCase().includes(kw.toLowerCase())) {
      matched.push(kw);
    } else {
      missing.push(kw);
    }
  }

  const ratio = jdRequired.length > 0 ? matched.length / jdRequired.length : 0.72;
  const score = Math.min(96, Math.max(42, Math.round(ratio * 68 + 26)));

  return {
    source: 'local',
    score,
    matchedKeywords: matched,
    missingKeywords: missing,
    recommendations: [
      missing.length > 0
        ? `Add verified project examples mentioning ${missing.slice(0, 3).join(', ')} if you have real experience with them.`
        : 'Strong keyword coverage against the pasted description.',
      'Place your primary target role title and top 4 matching stack keywords in the first 2 lines of your summary.',
      'Quantify real outcomes (latency, reliability, adoption, or shipped scope) without inventing numbers.',
    ],
    verdict:
      score >= 80
        ? 'High ATS keyword alignment — ready to tailor cover letter and export.'
        : score >= 60
          ? 'Solid partial alignment — clarify overlapping project responsibilities.'
          : 'Low keyword overlap — verify role fit before spending time applying.',
  };
}

export async function runRealityCheckViaAI(params: {
  profile: ResumeProfile;
  milestones: CareerMilestone[];
  jobs: Array<{
    id: string;
    company: string;
    role: string;
    location: string;
    workMode: string;
    salaryMin: number;
    salaryMax: number;
    requiredSkills: string[];
    match?: MatchBreakdown;
  }>;
}): Promise<RealityCheckResult> {
  try {
    const res = await fetch('/api/ai/reality-check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        profile: {
          fullName: params.profile.fullName,
          headline: params.profile.headline,
          location: params.profile.location,
          coreSkills: params.profile.coreSkills,
          yearsExperience: params.profile.yearsExperience,
        },
        milestones: params.milestones.map((m) => ({
          company: m.company,
          role: m.role,
          startDate: m.startDate,
          endDate: m.endDate,
          isCurrent: m.isCurrent,
          skills: m.skills,
        })),
        jobs: params.jobs.map((j) => ({
          id: j.id,
          company: j.company,
          role: j.role,
          location: j.location,
          workMode: j.workMode,
          salaryMin: j.salaryMin,
          salaryMax: j.salaryMax,
          requiredSkills: j.requiredSkills,
          matchScore: j.match?.total,
          missingKeywords: j.match?.missingKeywords,
          projectedJumpPercent: j.match?.projectedJumpPercent,
        })),
      }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.result) {
        return {
          source: 'gemini',
          verdict: data.result.verdict,
          recommendedJobId: data.result.recommendedJobId ?? null,
          confidence: Number(data.result.confidence ?? 72),
          headline: String(data.result.headline ?? ''),
          honestSummary: String(data.result.honestSummary ?? ''),
          greenFlags: Array.isArray(data.result.greenFlags) ? data.result.greenFlags : [],
          redFlags: Array.isArray(data.result.redFlags) ? data.result.redFlags : [],
          timeToReady: String(data.result.timeToReady ?? 'Ready now'),
          nextBestAction: String(data.result.nextBestAction ?? ''),
        };
      }
    }
  } catch {
    // Fall through to deterministic honest local analysis
  }

  const ranked = [...params.jobs].sort(
    (a, b) => (b.match?.total ?? 50) - (a.match?.total ?? 50)
  );
  const best = ranked[0];
  if (!best) {
    return {
      source: 'local',
      verdict: 'Skip / Low ROI',
      recommendedJobId: null,
      confidence: 60,
      headline: 'Select at least one role for an honest reality check.',
      honestSummary: 'Pick a single job to evaluate or compare 2–3 jobs head-to-head.',
      greenFlags: [],
      redFlags: ['No job selected yet.'],
      timeToReady: 'N/A',
      nextBestAction: 'Choose 1–3 jobs from Discover Jobs and run Reality AI again.',
    };
  }

  const score = best.match?.total ?? 60;
  const missing = best.match?.missingKeywords ?? [];
  const jump = best.match?.projectedJumpPercent ?? null;
  const isCompare = params.jobs.length > 1;

  const verdict: RealityCheckResult['verdict'] = isCompare
    ? 'Pick Winner'
    : score >= 75
      ? 'Apply Now'
      : score >= 55
        ? 'Stretch Bet'
        : 'Skip / Low ROI';

  return {
    source: 'local',
    verdict,
    recommendedJobId: best.id,
    confidence: Math.min(92, Math.max(52, Math.round(score * 0.85 + 14))),
    headline: isCompare
      ? `${best.company} — ${best.role} edges out the alternatives (${score}% fit).`
      : verdict === 'Apply Now'
        ? `Strong odds at ${best.company} — apply before this listing gets crowded.`
        : verdict === 'Stretch Bet'
          ? `Winnable stretch at ${best.company}, but close ${missing.slice(0, 2).join(' & ') || 'key gaps'} first.`
          : `Low ROI right now — ${best.company} asks for too much unverified overlap.`,
    honestSummary: isCompare
      ? `Comparing ${params.jobs.length} roles side-by-side, ${best.company} offers the best balance of verified skill overlap (${score}%), role relevance, and realistic prep effort${jump !== null ? ` (~${jump > 0 ? '+' : ''}${jump}% vs. latest comp)` : ''}.`
      : `Based purely on your saved milestones and skills, your current match is ${score}%. ${missing.length > 0 ? `Your main blind spot is ${missing.slice(0, 3).join(', ')}.` : 'You cover the core requested stack without major red flags.'}`,
    greenFlags: [
      `${score}% verified overlap with your existing resume skills & roles.`,
      best.workMode === 'Remote' ? 'Remote flexibility lowers relocation friction.' : `Clear ${best.workMode} setup in ${best.location}.`,
      ...(jump !== null && jump > 10 ? [`Potential +${jump}% compensation jump over your latest recorded role.`] : []),
    ],
    redFlags:
      missing.length > 0
        ? [
            `Missing explicit keywords: ${missing.slice(0, 4).join(', ')}.`,
            score < 60
              ? 'High screening drop-off risk unless you prove adjacent experience in your summary.'
              : 'Recruiter may probe depth on one or two uncovered requirements.',
          ]
        : ['No major keyword gaps, though hiring bar & interview loop difficulty still apply.'],
    timeToReady:
      score >= 78 ? 'Ready today (15-min tailoring)' : score >= 58 ? '2–5 days targeted prep' : '2–4 weeks skill ramp',
    nextBestAction:
      verdict === 'Skip / Low ROI'
        ? 'Focus energy on a 70%+ match role or build one proof project targeting the missing stack.'
        : `Open ${best.company} in Apply Bot, tailor your summary honestly around your strongest milestone, and verify the diff before exporting.`,
  };
}

export async function generateInterviewPrepViaAI(params: {
  job: {
    company: string;
    role: string;
    requiredSkills: string[];
    jdSummary: string;
  };
  profile: ResumeProfile;
  milestones: CareerMilestone[];
}): Promise<InterviewPrepResult> {
  try {
    const res = await fetch('/api/ai/interview-prep', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        job: params.job,
        profile: {
          fullName: params.profile.fullName,
          headline: params.profile.headline,
          coreSkills: params.profile.coreSkills,
        },
        milestones: params.milestones.slice(-4).map((m) => ({
          company: m.company,
          role: m.role,
          skills: m.skills,
          responsibilities: m.responsibilities,
        })),
      }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.result?.questions?.length) {
        return {
          source: 'gemini',
          focusTip: String(data.result.focusTip || ''),
          questions: data.result.questions,
        };
      }
    }
  } catch {
    // Fall through to deterministic fallback
  }

  const latest = params.milestones[params.milestones.length - 1];
  const topSkill = params.job.requiredSkills[0] || params.profile.coreSkills[0] || 'your core stack';
  const secondSkill = params.job.requiredSkills[1] || params.profile.coreSkills[1] || 'delivery';

  return {
    source: 'local',
    focusTip: `Anchor answers in concrete work you shipped${latest ? ` at ${latest.company}` : ''} and clearly distinguish what you personally owned vs. the wider team.`,
    questions: [
      {
        type: 'Technical',
        question: `Walk through a challenging production problem you solved using ${topSkill}. What trade-offs did you make?`,
        answerAngle: `Pick one concrete example${latest ? ` from ${latest.company}` : ''}, explain the constraint, why you chose that fix, and the outcome.`,
      },
      {
        type: 'System Design',
        question: `If you joined ${params.job.company} as a ${params.job.role}, how would you design a reliable, maintainable feature touching ${topSkill} and ${secondSkill}?`,
        answerAngle: 'Clarify requirements first, sketch simple boundaries, then call out failure modes, observability, and rollout safety.',
      },
      {
        type: 'Role-Specific',
        question: `What excites you about ${params.job.role} at ${params.job.company}, and where would you expect to ramp up fastest?`,
        answerAngle: `Bridge 2 verified skills from your resume directly to the JD and acknowledge 1 honest growth area with a ramp plan.`,
      },
      {
        type: 'Behavioral',
        question: 'Tell me about a time a project drifted off schedule or requirements changed mid-sprint. How did you handle it?',
        answerAngle: 'Use concise STAR framing — show calm prioritization, transparent communication, and measurable follow-through.',
      },
      {
        type: 'Technical',
        question: `How do you keep code quality high and catch regressions early when working across ${secondSkill}?`,
        answerAngle: 'Highlight practical testing habits, code review standards, CI checks, and debugging workflows you actually use.',
      },
    ],
  };
}

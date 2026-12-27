import type {
  CareerMilestone,
  InterviewEvaluationResult,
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
      const qList = Array.isArray(data?.questions)
        ? data.questions
        : Array.isArray(data?.result?.questions)
          ? data.result.questions
          : [];
      if (qList.length > 0) {
        return {
          source: 'gemini',
          focusTip: String(data.focusTip || data.result?.focusTip || ''),
          questions: qList,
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

export interface ReplyClassificationResult {
  source: 'gemini' | 'local';
  sentiment: 'shortlisted' | 'interview' | 'offer' | 'rejected' | 'update';
  confidence: number;
  summary: string;
  isRecruiterReply: boolean;
}

export async function classifyRecruiterReplyViaAI(params: {
  company: string;
  role: string;
  sender: string;
  subject: string;
  snippet: string;
}): Promise<ReplyClassificationResult> {
  try {
    const res = await fetch('/api/ai/classify-reply', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    if (res.ok) {
      const data = await res.json();
      const valid = ['shortlisted', 'interview', 'offer', 'rejected', 'update'];
      return {
        source: 'gemini',
        sentiment: valid.includes(data.sentiment) ? data.sentiment : 'update',
        confidence: Number(data.confidence || 75),
        summary: String(data.summary || ''),
        isRecruiterReply: Boolean(data.isRecruiterReply ?? true),
      };
    }
  } catch {
    // Fall through to deterministic local classifier
  }

  const hay = `${params.subject} ${params.snippet}`.toLowerCase();
  if (/(unfortunately|not moving forward|regret to inform|other candidates|position has been filled|not selected|decided not to proceed|unable to offer)/.test(hay)) {
    return {
      source: 'local',
      sentiment: 'rejected',
      confidence: 86,
      summary: 'Message indicates the team is not moving forward.',
      isRecruiterReply: true,
    };
  }
  if (/(offer letter|pleased to offer|extend an offer|compensation package|welcome aboard|job offer|congratulations.*offer)/.test(hay)) {
    return {
      source: 'local',
      sentiment: 'offer',
      confidence: 88,
      summary: 'Looks like an offer or compensation update!',
      isRecruiterReply: true,
    };
  }
  if (/(schedule.*interview|technical interview|panel interview|zoom link|google meet|calendar invite|next round|coding round|onsite|final round)/.test(hay)) {
    return {
      source: 'local',
      sentiment: 'interview',
      confidence: 84,
      summary: 'Interview invitation or scheduling details detected.',
      isRecruiterReply: true,
    };
  }
  if (/(shortlist|impressed|move forward|intro call|screening call|chat with you|connect this week|recruiter screen|would love to speak)/.test(hay)) {
    return {
      source: 'local',
      sentiment: 'shortlisted',
      confidence: 78,
      summary: 'Recruiter wants to connect or shortlisted your profile.',
      isRecruiterReply: true,
    };
  }
  return {
    source: 'local',
    sentiment: 'update',
    confidence: 55,
    summary: 'Application update received from sender.',
    isRecruiterReply: /(apply|application|candidate|recruiting|talent|interview|career|role|position)/.test(hay),
  };
}

export async function evaluateInterviewAnswerViaAI(params: {
  question: string;
  answer: string;
  company: string;
  role: string;
  wpm?: number | null;
  fillerCount?: number | null;
}): Promise<InterviewEvaluationResult> {
  try {
    const res = await fetch('/api/ai/interview-evaluate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.result) {
        return {
          source: 'gemini',
          overallScore: Number(data.result.overallScore || 72),
          relevanceScore: Number(data.result.relevanceScore || 72),
          structureScore: Number(data.result.structureScore || 70),
          clarityScore: Number(data.result.clarityScore || 74),
          verdict: String(data.result.verdict || ''),
          strengths: Array.isArray(data.result.strengths) ? data.result.strengths : [],
          improvements: Array.isArray(data.result.improvements) ? data.result.improvements : [],
          suggestedRewrite: String(data.result.suggestedRewrite || ''),
        };
      }
    }
  } catch {
    // Fall through to deterministic local rubric
  }

  const text = params.answer.trim();
  const words = text.split(/\s+/).filter(Boolean);
  const wc = words.length;
  const hasAction = /(built|led|designed|shipped|reduced|improved|fixed|created|implemented|owned|coordinated|resolved)/i.test(text);
  const hasOutcome = /(\d+%|faster|latency|saved|users|impact|result|outcome|production|team|launched)/i.test(text);
  const fillers = params.fillerCount ?? 0;

  const relevanceScore = Math.min(95, Math.max(48, 56 + (wc >= 35 ? 20 : wc >= 15 ? 10 : 0) + (hasAction ? 14 : 0)));
  const structureScore = Math.min(94, Math.max(45, 52 + (hasAction ? 18 : 0) + (hasOutcome ? 18 : 0)));
  const clarityPenalty = Math.min(20, fillers * 3);
  const clarityScore = Math.min(95, Math.max(45, 82 - clarityPenalty + (wc >= 25 && wc <= 180 ? 8 : -6)));
  const overallScore = Math.round(relevanceScore * 0.4 + structureScore * 0.35 + clarityScore * 0.25);

  const strengths: string[] = [];
  if (hasAction) strengths.push('Uses clear personal ownership and action verbs.');
  if (hasOutcome) strengths.push('Connects your decisions back to tangible results or context.');
  if (wc >= 30 && wc <= 160) strengths.push('Good answer length for a live hiring manager round.');
  if (strengths.length === 0) strengths.push('Direct attempt at answering the prompt concisely.');

  const improvements: string[] = [];
  if (!hasOutcome) improvements.push('Close with the concrete outcome: what changed after your work shipped.');
  if (wc < 30) improvements.push('Add brief context on the constraint and why you chose your approach (STAR format).');
  if (fillers >= 3) improvements.push(`Try pausing silently instead of filler words (${fillers} detected).`);
  if (params.wpm && params.wpm > 175) improvements.push(`Slow slightly from ${params.wpm} WPM toward 130–160 WPM for calmer executive presence.`);
  if (improvements.length === 0) improvements.push('State your single biggest trade-off up front to sharpen the opening.');

  return {
    source: 'local',
    overallScore,
    relevanceScore,
    structureScore,
    clarityScore,
    verdict:
      overallScore >= 80
        ? 'Clear, well-structured answer — ready for a live interview loop.'
        : overallScore >= 65
          ? 'Solid core idea — sharpen the opening context and closing outcome.'
          : 'Good start — structure it using Situation → Action → Result for stronger signal.',
    strengths: strengths.slice(0, 3),
    improvements: improvements.slice(0, 3),
    suggestedRewrite: `Try framing it as: "At the time, our main constraint was [context]. I personally focused on [your key action from your answer], which helped resolve the issue and taught us [real outcome or takeaway]."`,
  };
}

export interface ResumeIssue {
  severity: 'high' | 'medium' | 'low';
  area: string;
  problem: string;
  fix: string;
}

export interface ResumeOptimizationResult {
  source: 'gemini' | 'local';
  scoreBefore: number;
  scoreAfter: number;
  headline: string;
  summaryFix: string;
  issues: ResumeIssue[];
  matchedKeywords: string[];
  missingKeywords: string[];
  improvedBullets: string[];
  extractedSkills: string[];
  fixedResume: string;
  notice?: string;
}

export async function optimizeResumeViaAI(params: {
  resumeText?: string;
  base64Data?: string;
  filename?: string;
  targetRole?: string;
  jobDescription?: string;
}): Promise<ResumeOptimizationResult> {
  try {
    const res = await fetch('/api/ai/optimize-resume', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
      signal: AbortSignal.timeout(12000),
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.result) {
        return {
          source: data?.source === 'gemini' ? 'gemini' : 'local',
          scoreBefore: Number(data.result.scoreBefore || 60),
          scoreAfter: Number(data.result.scoreAfter || 86),
          headline: String(data.result.headline || ''),
          summaryFix: String(data.result.summaryFix || ''),
          issues: Array.isArray(data.result.issues) ? data.result.issues : [],
          matchedKeywords: Array.isArray(data.result.matchedKeywords) ? data.result.matchedKeywords : [],
          missingKeywords: Array.isArray(data.result.missingKeywords) ? data.result.missingKeywords : [],
          improvedBullets: Array.isArray(data.result.improvedBullets) ? data.result.improvedBullets : [],
          extractedSkills: Array.isArray(data.result.extractedSkills) ? data.result.extractedSkills : [],
          fixedResume: String(data.result.fixedResume || ''),
        };
      }
    }
  } catch {
    // Fall through cleanly to deterministic local optimizer
  }

  // Deterministic local Resume Doctor & Auto-Fixer (always works even if cloud AI is busy)
  const raw = (params.resumeText || '').trim();
  const jd = (params.jobDescription || '').trim();
  const roleLabel = (params.targetRole || 'Software Engineer').trim();
  const hay = `${raw} ${roleLabel}`.toLowerCase();
  const jdLow = jd.toLowerCase();

  const knownStack = [
    'TypeScript', 'JavaScript', 'React', 'Next.js', 'Node.js', 'Python', 'Go', 'Java',
    'SQL', 'PostgreSQL', 'MongoDB', 'Redis', 'AWS', 'Azure', 'GCP', 'Docker',
    'Kubernetes', 'GraphQL', 'REST APIs', 'CI/CD', 'System Design', 'Testing',
    'Tailwind CSS', 'Figma', 'Agile', 'Microservices', 'Machine Learning', 'Git',
  ];

  const extractedSkills = knownStack.filter((sk) => hay.includes(sk.toLowerCase()));
  const jdKeywords = jd
    ? knownStack.filter((sk) => jdLow.includes(sk.toLowerCase()))
    : [];
  const matchedKeywords = jdKeywords.filter((sk) => extractedSkills.includes(sk));
  const missingKeywords = jdKeywords.filter((sk) => !extractedSkills.includes(sk));

  const issues: ResumeIssue[] = [];
  const hasWeakVerbs = /\b(responsible for|worked on|helped with|assisted in|did |made |handled)\b/i.test(raw);
  const hasMetrics = /\d+%|\$\d|\d+\s*(users|ms|x|hours|days|k|million|requests)/i.test(raw);
  const hasEmail = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(raw);
  const hasSummary = /\b(summary|objective|profile|about)\b/i.test(raw);
  const wordCount = raw.split(/\s+/).filter(Boolean).length;

  if (hasWeakVerbs) {
    issues.push({
      severity: 'high',
      area: 'Action Verbs',
      problem: 'Uses passive phrases like "responsible for", "worked on", or "helped with" which hide your ownership.',
      fix: 'Replaced passive openings with strong verbs (Owned, Delivered, Architected, Streamlined, Built).',
    });
  }
  if (!hasMetrics) {
    issues.push({
      severity: 'high',
      area: 'Measurable Impact',
      problem: 'No clear outcome numbers or concrete results were detected in your bullets.',
      fix: 'Framed bullets around clear outcomes and added bracketed placeholders like [real metric] only where you should fill in verified figures.',
    });
  }
  if (missingKeywords.length > 0) {
    issues.push({
      severity: 'high',
      area: 'ATS Keyword Gaps',
      problem: `Target job description mentions ${missingKeywords.slice(0, 4).join(', ')} which were not spotted in this resume.`,
      fix: 'Listed them below so you can add truthful project examples for any you genuinely have experience with.',
    });
  }
  if (!hasSummary) {
    issues.push({
      severity: 'medium',
      area: 'Opening Summary',
      problem: 'Missing a crisp 2-line headline/summary tailored to your target role.',
      fix: `Added a clean, role-focused summary highlighting ${roleLabel} strengths.`,
    });
  }
  if (!hasEmail) {
    issues.push({
      severity: 'medium',
      area: 'Contact Header',
      problem: 'No email address detected in the text layer — recruiters or ATS parsers may miss how to contact you.',
      fix: 'Added a clear contact placeholder line at the top of the fixed draft.',
    });
  }
  if (wordCount > 0 && wordCount < 140) {
    issues.push({
      severity: 'low',
      area: 'Content Depth',
      problem: `Resume text looks brief (${wordCount} words), which can reduce ATS keyword context.`,
      fix: 'Structured sections cleanly (Summary, Core Skills, Experience, Education) so it is easy to expand.',
    });
  }

  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.replace(/^[•\-*]\s*/, '').trim())
    .filter((l) => l.length >= 22);

  const rewriteVerb = (line: string): string => {
    const cleaned = line
      .replace(/^responsible for\s+/i, 'Owned ')
      .replace(/^worked on\s+/i, 'Delivered ')
      .replace(/^helped with\s+/i, 'Collaborated to build ')
      .replace(/^assisted in\s+/i, 'Supported delivery of ')
      .replace(/^handled\s+/i, 'Managed ')
      .replace(/^made\s+/i, 'Built ')
      .replace(/^did\s+/i, 'Executed ');
    return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  };

  const improvedBullets = lines
    .slice(0, 6)
    .map((l) => rewriteVerb(l).replace(/\.?$/, '.'));

  const scoreBefore = Math.max(
    40,
    Math.min(
      82,
      78 -
        issues.filter((i) => i.severity === 'high').length * 10 -
        issues.filter((i) => i.severity === 'medium').length * 6 -
        issues.filter((i) => i.severity === 'low').length * 4
    )
  );
  const scoreAfter = Math.min(94, Math.max(scoreBefore + 14, 82));

  const skillsLine =
    extractedSkills.length > 0
      ? extractedSkills.join(' · ')
      : 'Add your verified technical & domain skills here';

  const summaryFix = `${roleLabel} bringing hands-on experience across ${
    extractedSkills.slice(0, 4).join(', ') || 'modern product delivery and problem solving'
  }. Focused on shipping reliable, maintainable work and collaborating cleanly with cross-functional teams.`;

  const fixedResume = [
    hasEmail ? '' : '[Your Full Name]  |  [you@email.com]  |  [City, Country]  |  [LinkedIn / Portfolio]',
    `TARGET ROLE: ${roleLabel}`,
    '',
    'PROFESSIONAL SUMMARY',
    summaryFix,
    '',
    'CORE SKILLS',
    skillsLine,
    '',
    'EXPERIENCE HIGHLIGHTS (AUTO-POLISHED)',
    ...(improvedBullets.length > 0
      ? improvedBullets.map((b) => `• ${b}`)
      : ['• [Role — Company (Dates)]: Delivered key features with measurable quality and team impact.']),
    '',
    'ORIGINAL CONTENT (CLEANED)',
    raw || 'Paste or upload resume text to generate a full line-by-line rewrite.',
  ]
    .filter((l, idx) => !(idx === 0 && l === ''))
    .join('\n');

  return {
    source: 'local',
    scoreBefore,
    scoreAfter,
    headline:
      issues.length > 0
        ? `Found ${issues.length} fixable gap${issues.length > 1 ? 's' : ''} and polished your draft (+${scoreAfter - scoreBefore} pts estimated).`
        : 'Clean baseline resume — tightened summary and bullet phrasing for sharper recruiter scan.',
    summaryFix,
    issues:
      issues.length > 0
        ? issues
        : [
            {
              severity: 'low',
              area: 'Polish',
              problem: 'No glaring structural blockers spotted.',
              fix: 'Verify your top 2 bullets clearly state the outcome and keep formatting single-column.',
            },
          ],
    matchedKeywords: matchedKeywords.length > 0 ? matchedKeywords : extractedSkills.slice(0, 8),
    missingKeywords,
    improvedBullets,
    extractedSkills,
    fixedResume,
    notice: 'Cloud AI is busy right now — ran instant on-device flaw detection and bullet rewriting.',
  };
}

export interface FollowUpDraftResult {
  source: 'gemini' | 'local';
  subject: string;
  body: string;
}

export async function draftFollowUpEmailViaAI(params: {
  candidateName: string;
  company: string;
  role: string;
  recruiterName?: string;
  appliedAt?: string | null;
  followUpCount?: number;
  notes?: string;
}): Promise<FollowUpDraftResult> {
  const num = Math.min(2, Math.max(1, (params.followUpCount || 0) + 1));
  try {
    const res = await fetch('/api/ai/draft-followup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...params, followUpCount: num }),
      signal: AbortSignal.timeout(9000),
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.subject && data?.body) {
        return {
          source: 'gemini',
          subject: String(data.subject),
          body: String(data.body),
        };
      }
    }
  } catch {
    // Fall back cleanly to deterministic template
  }

  const greeting = params.recruiterName?.trim()
    ? `Hi ${params.recruiterName.trim()},`
    : `Hi ${params.company} Hiring Team,`;
  const appliedPhrase = params.appliedAt ? `on ${params.appliedAt}` : 'a few days ago';
  const subject =
    num === 1
      ? `Following up: ${params.role} application — ${params.candidateName}`
      : `Quick check-in on ${params.role} — ${params.candidateName}`;
  const body =
    num === 1
      ? `${greeting}\n\nI hope your week is going well. I wanted to briefly follow up on my application for the ${params.role} role submitted ${appliedPhrase}. I remain very excited about the opportunity to contribute to ${params.company}.\n\nPlease let me know if there is any additional information I can share, or when I might expect next steps.\n\nWarm regards,\n${params.candidateName}`
      : `${greeting}\n\nI am writing with one final polite check-in regarding the ${params.role} role at ${params.company}. I completely understand hiring timelines can shift, and I would still love to connect whenever the team is ready.\n\nThank you for your time and consideration.\n\nBest regards,\n${params.candidateName}`;

  return { source: 'local', subject, body };
}

export type CareerChatActionTarget =
  | 'optimizer'
  | 'interview'
  | 'reality'
  | 'roadmap'
  | 'discover'
  | 'applications'
  | 'portfolio'
  | 'settings';

export interface CareerChatAction {
  label: string;
  target: CareerChatActionTarget;
}

export interface CareerChatReply {
  source: 'gemini' | 'local';
  reply: string;
  suggestedActions: CareerChatAction[];
}

export interface CareerChatContextSnapshot {
  candidateName: string;
  headline: string;
  topSkills: string[];
  targetRoles: string[];
  appliedCount: number;
  overdueFollowUpCount: number;
  overdueCompanies: string[];
  interviewCount: number;
  offerCount: number;
  closedRecentCount: number;
  archivedCount: number;
  gmailConnected: boolean;
  alertCadence: string;
}

export async function askCareerAssistantViaAI(
  message: string,
  context: CareerChatContextSnapshot
): Promise<CareerChatReply> {
  try {
    const res = await fetch('/api/ai/career-chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, context }),
      signal: AbortSignal.timeout(10000),
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.reply) {
        return {
          source: 'gemini',
          reply: String(data.reply),
          suggestedActions: Array.isArray(data.suggestedActions) ? data.suggestedActions : [],
        };
      }
    }
  } catch {
    // Instant local smart assistant fallback
  }

  const q = message.toLowerCase();
  if (/follow.?up|reply|gmail|nudge|3 day|waiting|no response/.test(q)) {
    const names = context.overdueCompanies.slice(0, 3).join(', ');
    return {
      source: 'local',
      reply:
        context.overdueFollowUpCount > 0
          ? `You have ${context.overdueFollowUpCount} application${context.overdueFollowUpCount === 1 ? '' : 's'} ready for a polite 3-day follow-up (${names}). Open Applications to review the pre-written email and send it in one confirmed click via Gmail.`
          : `You have no overdue 3-day follow-ups right now. ${context.gmailConnected ? 'Your Gmail sync is ready to catch recruiter replies and LinkedIn/Naukri alerts.' : 'Connect Gmail in Settings or Applications to automatically check for replies and job alerts.'}`,
      suggestedActions: [
        { label: 'Review Follow-Ups', target: 'applications' },
        { label: 'Gmail & Alert Settings', target: 'settings' },
      ],
    };
  }
  if (/resume|cv|ats|fix|friend|tailor|gap/.test(q)) {
    return {
      source: 'local',
      reply:
        'Use the standalone Resume Optimizer to upload your own or a friend’s resume. It finds weak verbs, missing ATS keywords, and formatting issues and generates a clean rewritten draft right away.',
      suggestedActions: [
        { label: 'Open Resume Optimizer', target: 'optimizer' },
        { label: 'Check Skill Gaps', target: 'roadmap' },
      ],
    };
  }
  if (/interview|practice|webcam|voice|call|prep/.test(q)) {
    return {
      source: 'local',
      reply:
        context.interviewCount > 0
          ? `You currently have ${context.interviewCount} active interview${context.interviewCount === 1 ? '' : 's'}. Launch Interview Coach to practice role-specific questions with voice and webcam feedback, and export a calendar invite (.ics) from Applications.`
          : 'Open Interview Coach anytime to practice tailored technical and behavioral questions with instant rubric feedback.',
      suggestedActions: [
        { label: 'Open Interview Coach', target: 'interview' },
        { label: 'View Interviews', target: 'applications' },
      ],
    };
  }
  if (/portfolio|3d|showcase|link/.test(q)) {
    return {
      source: 'local',
      reply:
        'Your interactive 3D glass portfolio showcases your intro, education, featured projects, and career chapters while strictly hiding salary and private contact info.',
      suggestedActions: [{ label: 'Open 3D Portfolio', target: 'portfolio' }],
    };
  }
  if (/job|discover|linkedin|naukri|ceo|executive|intern|fresher|alert|daily|weekly|monthly/.test(q)) {
    return {
      source: 'local',
      reply: `Discovery now filters across every function and seniority level from Internship & Fresher up to Director and CEO / C-Suite, with pre-filled LinkedIn & Naukri search links and Gmail job alert syncing. Your automated alert cadence is currently set to ${context.alertCadence}.`,
      suggestedActions: [
        { label: 'Open Job Discovery', target: 'discover' },
        { label: 'Change Alert Cadence', target: 'settings' },
      ],
    };
  }

  // Default: "What should I do today?"
  const parts: string[] = [];
  if (context.overdueFollowUpCount > 0) {
    parts.push(`Follow up on ${context.overdueFollowUpCount} quiet application${context.overdueFollowUpCount === 1 ? '' : 's'} (${context.overdueCompanies.slice(0, 2).join(', ')})`);
  }
  if (context.interviewCount > 0) {
    parts.push(`prepare for ${context.interviewCount} active interview${context.interviewCount === 1 ? '' : 's'} in Interview Coach`);
  }
  if (context.offerCount > 0) {
    parts.push(`review ${context.offerCount} offer package${context.offerCount === 1 ? '' : 's'}`);
  }
  const summary =
    parts.length > 0
      ? `Here is your focused plan for today: ${parts.join(', ')}.`
      : `Everything looks calm right now (${context.appliedCount} applied, ${context.closedRecentCount} in the 48h closed reset window). Run a fresh role scan in Discovery or sharpen your resume for higher match scores.`;

  return {
    source: 'local',
    reply: `${summary} Ask me anytime about follow-ups, resume fixes, LinkedIn/Naukri alerts, interview prep, or your 3D portfolio.`,
    suggestedActions: [
      { label: 'Applications & Follow-Ups', target: 'applications' },
      { label: 'Discover Roles', target: 'discover' },
      { label: 'Resume Optimizer', target: 'optimizer' },
    ],
  };
}




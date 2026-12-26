import type {
  CareerMilestone,
  FilterState,
  MatchBreakdown,
  MatchWeights,
  MatchedJob,
  ResumeProfile,
  TailoredResume,
} from '../types/career';
import { DEFAULT_MATCH_WEIGHTS } from '../types/career';
import { calculateDurationMonths, formatDateRange } from '../data/sampleData';

/**
 * Transparent Weighted Match Formula (configurable weights, default 35/20/20/15/10).
 */
export function computeJobMatch(
  job: MatchedJob,
  milestones: CareerMilestone[],
  profile: ResumeProfile,
  filters: FilterState,
  weights: MatchWeights = DEFAULT_MATCH_WEIGHTS
): MatchBreakdown {
  const weightSum = Math.max(
    1,
    weights.skills + weights.experience + weights.role + weights.location + weights.compensation
  );
  const norm = (w: number) => (w / weightSum) * 100;

  const userSkillSet = new Set<string>();
  profile.coreSkills.forEach((s) => userSkillSet.add(s.toLowerCase().trim()));
  milestones.forEach((m) => m.skills.forEach((s) => userSkillSet.add(s.toLowerCase().trim())));

  const seenKw = new Set<string>();
  const allJobKeywords: string[] = [];
  for (const raw of [...job.requiredSkills, ...job.preferredSkills]) {
    const clean = raw.trim();
    const low = clean.toLowerCase();
    if (!clean || seenKw.has(low)) continue;
    seenKw.add(low);
    allJobKeywords.push(clean);
  }

  const matchedKeywords: string[] = [];
  const missingKeywords: string[] = [];
  const matchedLowerSet = new Set<string>();

  for (const kw of allJobKeywords) {
    const low = kw.toLowerCase();
    const isHit =
      userSkillSet.has(low) ||
      Array.from(userSkillSet).some((us) => us.includes(low) || low.includes(us));
    if (isHit) {
      matchedKeywords.push(kw);
      matchedLowerSet.add(low);
    } else {
      missingKeywords.push(kw);
    }
  }

  const reqHits = job.requiredSkills.filter((kw) => matchedLowerSet.has(kw.trim().toLowerCase())).length;
  const reqRatio = job.requiredSkills.length > 0 ? reqHits / job.requiredSkills.length : 1;
  const prefRatio =
    job.preferredSkills.length > 0
      ? job.preferredSkills.filter((kw) => matchedLowerSet.has(kw.trim().toLowerCase())).length /
        job.preferredSkills.length
      : 0.7;
  const skillsRatio = reqRatio * 0.78 + prefRatio * 0.22;
  const skillsScore = Math.round(skillsRatio * norm(weights.skills));

  const totalYears =
    milestones.reduce(
      (acc, m) =>
        m.employmentType === 'Employment Break'
          ? acc
          : acc + calculateDurationMonths(m.startDate, m.endDate, m.isCurrent),
      0
    ) / 12;

  const expDiff = totalYears - job.minYearsExp;
  const expRatio = expDiff >= 0 ? Math.min(1, 0.88 + expDiff * 0.06) : Math.max(0.42, 1 + expDiff * 0.22);
  const experienceScore = Math.round(expRatio * norm(weights.experience));

  const latestRole = (milestones[milestones.length - 1]?.role ?? profile.headline).toLowerCase();
  const jobRoleLow = job.role.toLowerCase();
  let roleRatio = 0.7;
  if (latestRole.includes('senior') && (job.level === 'Senior' || job.level === 'Staff' || job.level === 'Lead')) {
    roleRatio = 0.96;
  } else if (latestRole.includes('lead') && (job.level === 'Lead' || job.level === 'Staff')) {
    roleRatio = 0.98;
  } else if (job.level === 'Mid-Level' && latestRole.includes('senior')) {
    roleRatio = 0.62;
  }
  if (
    (jobRoleLow.includes('frontend') || jobRoleLow.includes('product') || jobRoleLow.includes('ui') || jobRoleLow.includes('systems')) &&
    (latestRole.includes('software') || latestRole.includes('frontend') || profile.headline.toLowerCase().includes('frontend'))
  ) {
    roleRatio = Math.min(1, roleRatio + 0.04);
  }
  const roleScore = Math.round(roleRatio * norm(weights.role));

  let locRatio = 0.82;
  if (filters.workMode !== 'All') {
    locRatio = job.workMode === filters.workMode ? 1 : 0.45;
  } else if (job.workMode === 'Remote') {
    locRatio = 1;
  } else if (job.location.toLowerCase().includes('bengaluru') || job.location.toLowerCase().includes('remote')) {
    locRatio = 0.94;
  }
  const locationScore = Math.round(locRatio * norm(weights.location));

  const activeSalaries = milestones
    .filter((m) => m.employmentType !== 'Employment Break' && m.salary !== null)
    .map((m) => m.salary as number);
  const currentSalary = activeSalaries[activeSalaries.length - 1] ?? 28;
  const midpoint = (job.salaryMin + job.salaryMax) / 2;
  const projectedJumpPercent =
    currentSalary > 0 ? Math.round(((midpoint - currentSalary) / currentSalary) * 100) : null;

  let compRatio = 0.85;
  if (job.salaryMax >= filters.minSalary && midpoint > currentSalary) {
    compRatio = Math.min(1, 0.72 + ((midpoint - currentSalary) / Math.max(10, currentSalary)) * 0.85);
  } else if (job.salaryMax < filters.minSalary) {
    compRatio = 0.35;
  } else {
    compRatio = 0.6;
  }
  const compensationScore = Math.round(compRatio * norm(weights.compensation));

  const total = Math.max(
    40,
    Math.min(99, skillsScore + experienceScore + roleScore + locationScore + compensationScore)
  );

  const explanation = `Matched ${reqHits}/${job.requiredSkills.length} required skills with ${totalYears.toFixed(1)} yrs experience (${job.minYearsExp}+ expected). ${job.workMode} arrangement and compensation band align ${
    projectedJumpPercent !== null && projectedJumpPercent > 0
      ? `with a projected +${projectedJumpPercent}% step up.`
      : 'with your current career baseline.'
  }`;

  return {
    total,
    skillsScore,
    experienceScore,
    roleScore,
    locationScore,
    compensationScore,
    matchedKeywords,
    missingKeywords,
    projectedJumpPercent,
    explanation,
  };
}

export function buildTailoredResume(
  job: MatchedJob,
  milestones: CareerMilestone[],
  profile: ResumeProfile,
  match: MatchBreakdown
): TailoredResume {
  const orderedHistory = [...milestones]
    .filter((m) => m.employmentType !== 'Employment Break')
    .reverse();

  const emphasizedSkills = [
    ...match.matchedKeywords,
    ...profile.coreSkills.filter(
      (s) => !match.matchedKeywords.some((mk) => mk.toLowerCase() === s.toLowerCase())
    ),
  ].slice(0, 12);

  const focusKeyword = job.requiredSkills[0] ?? 'TypeScript';
  const secondaryKeyword = job.requiredSkills[1] ?? 'System Design';
  const atsScore = Math.min(98, Math.max(76, Math.round(match.total * 0.7 + 28)));

  return {
    jobId: job.id,
    versionLabel: `${profile.fullName.split(' ')[0] || 'Candidate'}_${job.company.replace(/\s+/g, '')}_v1.0`,
    locked: true,
    atsScore,
    headline: `${job.role} Candidate · ${focusKeyword}, ${secondaryKeyword} & Product Architecture`,
    summary: `Targeted for ${job.company}'s ${job.role} charter: ${profile.summary.slice(0, 195).trim()} Specifically brings hands-on strength in ${match.matchedKeywords.slice(0, 4).join(', ') || focusKeyword}.`,
    emphasizedSkills,
    bulletRewrites: orderedHistory.map((m, idx) => ({
      company: m.company,
      role: m.role,
      period: formatDateRange(m, true),
      bullets:
        m.responsibilities.length > 0
          ? m.responsibilities.slice(0, 3).map((b, bi) =>
              idx === 0 && bi === 0 && !b.toLowerCase().includes(focusKeyword.toLowerCase())
                ? `${b} Applied ${focusKeyword} and ${secondaryKeyword} principles aligned with ${job.company}'s scale.`
                : b
            )
          : [`Delivered high-impact ${focusKeyword} solutions and cross-functional engineering milestones.`],
    })),
    updatedAt: new Date().toISOString(),
  };
}

export function draftRecruiterEmail(
  job: MatchedJob,
  profile: ResumeProfile,
  milestones: CareerMilestone[],
  match: MatchBreakdown
): { subject: string; body: string } {
  const latest = milestones.filter((m) => m.employmentType !== 'Employment Break').slice(-1)[0];
  const prevCompanies = milestones
    .filter((m) => m.employmentType !== 'Employment Break')
    .slice(-2)
    .map((m) => m.company)
    .join(', ');

  return {
    subject: `${job.role} — ${profile.fullName} (${prevCompanies || 'Experienced Engineer'})`,
    body: `Hi ${job.recruiterName.split(' ')[0] || 'there'},\n\nI’m reaching out regarding the ${job.role} opportunity at ${job.company}. Currently ${latest?.role ?? 'Senior Software Engineer'} at ${latest?.company ?? 'my current team'}, my background closely aligns (${match.total}% fit) with your focus on ${match.matchedKeywords.slice(0, 3).join(', ') || 'modern web systems'}.\n\nI’ve attached a single-column ATS resume tailored specifically for this role. Would love to share a concise walkthrough of my recent architecture work whenever convenient.\n\nBest,\n${profile.fullName}\n${profile.email}`,
  };
}

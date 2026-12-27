export type EmploymentType =
  | 'Internship'
  | 'Full-time'
  | 'Contract'
  | 'Freelance'
  | 'Employment Break';

export type AnimationSpeed = 'slow' | 'normal' | 'fast';

export type CurrencyFormat = 'INR_LPA' | 'USD_K';

export type WorkMode = 'Remote' | 'Hybrid' | 'Onsite';

export type RoleLevel =
  | 'Fresher'
  | 'Internship'
  | 'Mid-Level'
  | 'Senior'
  | 'Staff'
  | 'Lead'
  | 'Director'
  | 'Executive';

export type RoleFunction =
  | 'All'
  | 'Engineering'
  | 'Product'
  | 'Design'
  | 'Data & AI'
  | 'Sales & Growth'
  | 'Marketing'
  | 'Finance'
  | 'Operations'
  | 'HR & People'
  | 'Legal'
  | 'Support'
  | 'Executive';

export type SubmissionChannel =
  | 'Direct Employer Portal'
  | 'Direct Recruiter Email'
  | 'ATS Portal Bot — Greenhouse'
  | 'ATS Portal Bot — Lever'
  | 'ATS Portal Bot — Ashby'
  | 'ATS Portal Bot — Workday';

export type JobSource = 'remotive' | 'arbeitnow' | 'remoteok' | 'jobicy' | 'greenhouse' | 'lever' | 'ashby' | 'preview';

export type LivePlatformId = 'remotive' | 'arbeitnow' | 'remoteok' | 'jobicy' | 'greenhouse' | 'lever' | 'ashby';

export type ExternalPlatformId =
  | 'naukri'
  | 'linkedin'
  | 'indeed'
  | 'instahyre'
  | 'cutshort'
  | 'wellfound'
  | 'internshala'
  | 'foundit'
  | 'glassdoor'
  | 'yc';

export interface SavedBoardWatch {
  id: string;
  provider: 'greenhouse' | 'lever' | 'ashby';
  slug: string;
  label: string;
}

export type ResumeTemplateId = 'classic-ats' | 'modern-clean' | 'executive';

export type RealityVerdict = 'Apply Now' | 'Stretch Bet' | 'Skip / Low ROI' | 'Pick Winner';

export interface RealityCheckResult {
  source: 'gemini' | 'local';
  verdict: RealityVerdict;
  recommendedJobId: string | null;
  confidence: number;
  headline: string;
  honestSummary: string;
  greenFlags: string[];
  redFlags: string[];
  timeToReady: string;
  nextBestAction: string;
}

export interface InterviewQuestionItem {
  type: 'Technical' | 'Behavioral' | 'System Design' | 'Role-Specific';
  question: string;
  answerAngle: string;
}

export interface InterviewPrepResult {
  source: 'gemini' | 'local';
  focusTip: string;
  questions: InterviewQuestionItem[];
}

export interface InterviewEvaluationResult {
  source: 'gemini' | 'local';
  overallScore: number;
  relevanceScore: number;
  structureScore: number;
  clarityScore: number;
  verdict: string;
  strengths: string[];
  improvements: string[];
  suggestedRewrite: string;
}

export type EducationLevel = 'school' | 'college' | 'certification';

export interface EducationItem {
  id: string;
  level: EducationLevel;
  institution: string;
  degree: string;
  field: string;
  startYear: string;
  endYear: string;
  highlights: string;
}

export type ApprovalStatus =
  | 'Discovered'
  | 'Pending review'
  | 'Approved'
  | 'Paused Verification'
  | 'Applied'
  | 'Rejected'
  | 'Expired';

export type ApplicationStage =
  | 'Applied'
  | 'Screening'
  | 'Interview'
  | 'Offer'
  | 'Offer Accepted';

// 6 focused top-level destinations — AI Tools separated cleanly from My Career
export type AppTab = 'home' | 'jobs' | 'ai-tools' | 'apply-bot' | 'resume' | 'settings';

export type ShellPreviewMode = 'auto' | 'desktop' | 'mobile';

export type DiscoveryCadence = 'manual' | 'daily' | 'weekly' | 'monthly';

export type PortfolioTheme = 'obsidian-grid' | 'cobalt-glass' | 'emerald-minimal';

export type BotStatus = 'idle' | 'scanning' | 'tailoring' | 'paused-verification' | 'ready';

export type NoticePeriodOption = 'Any' | 'Immediate' | '15 days' | '30 days' | '60 days' | '90 days';

export interface LocalUser {
  id: string;
  email: string;
  displayName: string;
  avatarInitials: string;
  photoURL?: string | null;
  emailVerified?: boolean;
  mode: 'firebase-google' | 'demo-sandbox';
  createdAt: string;
  plan: 'Starter' | 'Starter (Demo)' | 'Pro Preview';
}

export interface ActiveSession {
  id: string;
  device: string;
  browser: string;
  locationLabel: string;
  startedAt: string;
  lastActiveAt: string;
  isCurrent: boolean;
}

export interface CareerMilestone {
  id: string;
  company: string;
  role: string;
  employmentType: EmploymentType;
  startDate: string; // YYYY-MM
  endDate: string | null; // YYYY-MM or null when current
  isCurrent: boolean;
  salary: number | null; // INR LPA base units (PRIVATE — stripped before public portfolio publish)
  location?: string;
  monogram: string;
  accentColor: string;
  logoDataUrl?: string | null;
  skills: string[];
  responsibilities: string[];
  projects: string[];
  insight: string;
}

export interface ComputedMilestoneMetrics {
  index: number;
  durationLabel: string;
  durationMonths: number;
  previousSalary: number | null;
  previousRole: string | null;
  previousCompany: string | null;
  growthPercent: number | null;
  absoluteDelta: number | null;
}

export interface AutoFillVault {
  noticePeriod?: string;
  expectedSalary?: string;
  workAuthorization?: string;
  currentCompany?: string;
  preferredLocation?: string;
}

export interface ResumeProfile {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  summary: string;
  portfolioUrl: string;
  githubUrl?: string;
  linkedinUrl?: string;
  certifications?: string[];
  languages?: string[];
  autoFillVault?: AutoFillVault;
  coreSkills: string[];
  targetRoles?: string[];
  yearsExperience?: number;
}

export interface ResumeTrack {
  id: string;
  label: string;
  targetRole: string;
  summary: string;
  highlightedSkills: string[];
  updatedAt: string;
}

export interface MatchBreakdown {
  total: number; // 0..100
  skillsScore: number;
  experienceScore: number;
  roleScore: number;
  locationScore: number;
  compensationScore: number;
  matchedKeywords: string[];
  missingKeywords: string[];
  projectedJumpPercent: number | null;
  explanation: string;
}

export interface MatchedJob {
  id: string;
  company: string;
  monogram: string;
  accentColor: string;
  role: string;
  level: RoleLevel;
  roleFunction?: Exclude<RoleFunction, 'All'>;
  employmentType: EmploymentType;
  workMode: WorkMode;
  country: string;
  state: string;
  city: string;
  location: string;
  salaryMin: number; // INR LPA
  salaryMax: number; // INR LPA
  salaryDisclosed?: boolean;
  hasEquity?: boolean;
  relocationSupport?: boolean;
  visaSponsorship?: boolean;
  noticePeriodMax?: Exclude<NoticePeriodOption, 'Any'>;
  antiGhostVerified?: boolean;
  responseRateLabel?: string;
  minYearsExp: number;
  channel: SubmissionChannel;
  applyUrl?: string;
  source?: JobSource;
  platformSource?: string;
  isLive?: boolean;
  requiresVerification: boolean;
  verificationReason?: 'Email OTP' | 'CAPTCHA Check';
  postedLabel: string;
  postedDaysAgo: number;
  recruiterName: string;
  recruiterEmail: string;
  requiredSkills: string[];
  preferredSkills: string[];
  jdSummary: string;
  highlights: string[];
  screeningQuestions: Array<{
    question: string;
    answer: string;
  }>;
}

export interface TailoredResume {
  jobId: string;
  versionLabel: string;
  locked: boolean;
  atsScore: number;
  headline: string;
  summary: string;
  emphasizedSkills: string[];
  bulletRewrites: Array<{
    company: string;
    role: string;
    period: string;
    bullets: string[];
  }>;
  updatedAt: string;
}

export interface DispatchStep {
  id: string;
  label: string;
  detail: string;
  status: 'pending' | 'active' | 'paused' | 'done';
}

export interface AuditReceipt {
  receiptId: string;
  applicationId: string;
  company: string;
  role: string;
  versionNumber: number;
  sha256Hash: string;
  approvedAt: string;
  exportedAt: string;
  channel: SubmissionChannel;
  fileName: string;
  note: string;
}

export interface ApplicationRecord {
  id: string;
  jobId: string;
  company: string;
  monogram: string;
  accentColor: string;
  role: string;
  level: RoleLevel;
  workMode: WorkMode;
  location: string;
  salaryMin: number;
  salaryMax: number;
  matchScore: number;
  channel: SubmissionChannel;
  approvalStatus: ApprovalStatus;
  stage: ApplicationStage;
  versionNumber: number;
  approvedVersion: number | null;
  sha256Hash?: string | null;
  approvalRevokedReason?: string;
  pausedVerificationReason?: 'Email OTP' | 'CAPTCHA Check' | null;
  appliedAt: string | null; // ISO date when submitted
  updatedAt: string;
  expiresInDays?: number;
  resumeVersion: string;
  tailoredSummary: string;
  coverLetter: string;
  formResponses: Array<{ question: string; answer: string }>;
  emailSubject: string;
  emailBody: string;
  recruiterName?: string;
  recruiterEmail?: string;
  recruiterNotes?: string;
  followUpDate?: string;
  followUpDraftSubject?: string;
  followUpDraftBody?: string;
  followUpCount?: number;
  lastFollowUpSentAt?: string;
  closedAt?: string;
  archivedAt?: string;
  waitExtendedUntil?: string;
  lastReplyCheckedAt?: string;
  interviewDate?: string;
  platformSource?: string;
  offeredSalaryMin?: number;
  offeredSalaryMax?: number;
  offeredCurrency?: CurrencyFormat;
  offeredCompensationNotes?: string;
  offeredAt?: string;
  applyUrl?: string;
  source?: JobSource;
  downloadedPackAt?: string | null;
  auditReceipt?: AuditReceipt | null;
  syncedToGraph: boolean;
}

export interface FilterState {
  minSalary: number;
  maxSalary: number;
  minMatchScore: number;
  workMode: 'All' | WorkMode;
  roleLevel: 'All' | RoleLevel;
  roleFunction?: RoleFunction;
  employmentType: 'All' | EmploymentType;
  country: string;
  state: string;
  city: string;
  company: string;
  freshnessDays: number; // e.g. 30 = any, 1 = last 24h, 3 = 3d, 7 = 7d
  maxExperience: number;
  selectedSkills: string[];
  searchQuery: string;
  noticePeriod?: NoticePeriodOption;
  hideUndisclosedSalary?: boolean;
  equityOnly?: boolean;
  relocationOnly?: boolean;
  visaOnly?: boolean;
  antiGhostOnly?: boolean;
  selectedSources?: JobSource[];
  strictNoticeFilter?: boolean;
}

export interface ActivityEvent {
  id: string;
  timestamp: string;
  title: string;
  detail: string;
  category: 'approval' | 'discovery' | 'resume' | 'graph' | 'system' | 'security';
}

export interface PortfolioCaseStudy {
  id: string;
  title: string;
  company: string;
  role: string;
  problem: string;
  approach: string;
  outcome: string;
  tags: string[];
  createdAt: string;
}

/** Public-safe milestone snapshot — NEVER contains salary/CTC. */
export interface PublicMilestoneSnapshot {
  company: string;
  role: string;
  employmentType: EmploymentType;
  startDate: string;
  endDate: string | null;
  isCurrent: boolean;
  location?: string;
  monogram: string;
  accentColor: string;
  skills: string[];
  responsibilities: string[];
  projects: string[];
}

/** Explicitly published public portfolio stored without ANY private salary/CTC data. */
export interface PublicPortfolio {
  slug: string;
  publishedAt: string;
  theme: PortfolioTheme;
  fullName: string;
  headline: string;
  location: string;
  summary: string;
  skills: string[];
  milestones: PublicMilestoneSnapshot[];
  education?: EducationItem[];
  caseStudies: PortfolioCaseStudy[];
  openToRoles: string[];
  contactEmail?: string;
  portfolioUrl?: string;
  allowAiTwin: boolean;
}

export interface PortfolioProject {
  id: string;
  title: string;
  company: string;
  description: string;
  impact: string;
  tags: string[];
}

export interface NotificationSettings {
  schedule: DiscoveryCadence;
  dailyAlerts: boolean;
  weeklySummary: boolean;
  monthlySummary: boolean;
  expiryAlerts: boolean;
  followUpAfterDays?: number;
  autoCloseAfterDays?: number;
  closedResetHours?: number;
  lastAutoDiscoveryAt?: string;
  lastDigestSummary?: string;
  channels: {
    inApp: boolean;
    browserPush: boolean;
    email: boolean;
    whatsappConsent: boolean;
    sms?: boolean;
    telegram?: boolean;
  };
  contacts?: {
    email?: string;
    whatsapp?: string;
    sms?: string;
    telegramChatId?: string;
  };
  quietHours?: {
    enabled: boolean;
    start: string;
    end: string;
  };
}

export interface MatchWeights {
  skills: number;
  experience: number;
  role: number;
  location: number;
  compensation: number;
}

export const DEFAULT_MATCH_WEIGHTS: MatchWeights = {
  skills: 35,
  experience: 20,
  role: 20,
  location: 15,
  compensation: 10,
};

export const SPEED_CONFIG: Record<
  AnimationSpeed,
  { label: string; segmentMs: number; holdMs: number }
> = {
  slow: { label: 'Slow', segmentMs: 1850, holdMs: 2100 },
  normal: { label: 'Normal', segmentMs: 1150, holdMs: 1450 },
  fast: { label: 'Fast', segmentMs: 680, holdMs: 850 },
};

export const APPLICATION_STAGES: ApplicationStage[] = [
  'Applied',
  'Screening',
  'Interview',
  'Offer',
  'Offer Accepted',
];

export const APPROVAL_STATUS_TABS: Array<'All' | ApprovalStatus> = [
  'All',
  'Discovered',
  'Pending review',
  'Approved',
  'Paused Verification',
  'Applied',
  'Rejected',
  'Expired',
];

export const ACCENT_SWATCHES = [
  '#4DA3FF',
  '#36E0D0',
  '#55E6A5',
  '#9275FF',
  '#F59E0B',
  '#F472B6',
  '#60A5FA',
  '#A78BFA',
];

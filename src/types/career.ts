export type EmploymentType =
  | 'Internship'
  | 'Full-time'
  | 'Contract'
  | 'Freelance'
  | 'Employment Break';

export type AnimationSpeed = 'slow' | 'normal' | 'fast';

export type CurrencyFormat = 'INR_LPA' | 'USD_K';

export type WorkMode = 'Remote' | 'Hybrid' | 'Onsite';

export type RoleLevel = 'Fresher' | 'Internship' | 'Mid-Level' | 'Senior' | 'Staff' | 'Lead';

export type SubmissionChannel =
  | 'Direct Recruiter Email'
  | 'ATS Portal Bot — Greenhouse'
  | 'ATS Portal Bot — Lever'
  | 'ATS Portal Bot — Workday';

export type ApprovalStatus =
  | 'Discovered'
  | 'Pending review'
  | 'Approved'
  | 'Applied'
  | 'Rejected'
  | 'Expired';

export type ApplicationStage =
  | 'Applied'
  | 'Screening'
  | 'Interview'
  | 'Offer'
  | 'Offer Accepted';

// Exactly 5 primary destinations — zero duplicate menus
export type AppTab = 'home' | 'discovery' | 'applications' | 'my-career' | 'settings';

export type MyCareerSubTab =
  | 'resume'
  | 'portfolio'
  | 'advisor'
  | 'interview'
  | 'compare'
  | 'salary'
  | 'analytics';

export type ShellPreviewMode = 'auto' | 'desktop' | 'mobile';

export type DiscoveryCadence = 'manual' | 'daily' | 'weekly' | 'monthly';

export type PortfolioTheme = 'obsidian-grid' | 'cobalt-glass' | 'emerald-minimal';

export interface CareerMilestone {
  id: string;
  company: string;
  role: string;
  employmentType: EmploymentType;
  startDate: string; // YYYY-MM
  endDate: string | null; // YYYY-MM or null when current
  isCurrent: boolean;
  salary: number | null; // INR LPA base units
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

export interface ResumeProfile {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  summary: string;
  portfolioUrl: string;
  coreSkills: string[];
}

export interface MatchBreakdown {
  total: number; // 0..100
  skillsScore: number; // out of 35
  experienceScore: number; // out of 20
  roleScore: number; // out of 20
  locationScore: number; // out of 15
  compensationScore: number; // out of 10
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
  employmentType: EmploymentType;
  workMode: WorkMode;
  country: string;
  state: string;
  city: string;
  location: string;
  salaryMin: number; // INR LPA
  salaryMax: number; // INR LPA
  minYearsExp: number;
  channel: SubmissionChannel;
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
  approvalRevokedReason?: string;
  appliedAt: string | null; // ISO date when submitted
  updatedAt: string;
  expiresInDays?: number;
  resumeVersion: string;
  tailoredSummary: string;
  coverLetter: string;
  formResponses: Array<{ question: string; answer: string }>;
  emailSubject: string;
  emailBody: string;
  syncedToGraph: boolean;
}

export interface FilterState {
  minSalary: number;
  maxSalary: number;
  minMatchScore: number;
  workMode: 'All' | WorkMode;
  roleLevel: 'All' | RoleLevel;
  employmentType: 'All' | EmploymentType;
  country: string;
  state: string;
  city: string;
  company: string;
  freshnessDays: number; // e.g. 30 = any, 1 = last 24h, 3 = 3d, 7 = 7d
  maxExperience: number;
  selectedSkills: string[];
  searchQuery: string;
}

export interface ActivityEvent {
  id: string;
  timestamp: string;
  title: string;
  detail: string;
  category: 'approval' | 'discovery' | 'resume' | 'graph' | 'system';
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
  channels: {
    inApp: boolean;
    browserPush: boolean;
    email: boolean;
    whatsappConsent: boolean;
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

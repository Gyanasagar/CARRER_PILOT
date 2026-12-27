import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type {
  ActivityEvent,
  AnimationSpeed,
  AppTab,
  ApplicationRecord,
  ApplicationStage,
  ApprovalStatus,
  AuditReceipt,
  BotStatus,
  CareerMilestone,
  ComputedMilestoneMetrics,
  CurrencyFormat,
  EducationItem,
  FilterState,
  LivePlatformId,
  MatchBreakdown,
  MatchWeights,
  MatchedJob,
  NotificationSettings,
  PortfolioCaseStudy,
  PortfolioTheme,
  PublicPortfolio,
  ResumeProfile,
  ResumeTemplateId,
  ResumeTrack,
  SavedBoardWatch,
  ShellPreviewMode,
  TailoredResume,
} from '../types/career';
import { DEFAULT_MATCH_WEIGHTS } from '../types/career';
import {
  DEFAULT_ACTIVITY,
  DEFAULT_APPLICATIONS,
  DEFAULT_EDUCATION,
  DEFAULT_MILESTONES,
  DEFAULT_NOTIFICATIONS,
  DEFAULT_PROFILE,
  SAMPLE_MATCHED_JOBS,
  STORAGE_KEYS,
  computeMilestoneMetrics,
  computeOverallStats,
  getCurrentYearMonth,
} from '../data/sampleData';
import { buildTailoredResume, computeJobMatch, draftRecruiterEmail } from '../utils/matchScoring';
import { downloadTailoredResumePack } from '../utils/resumeExport';
import {
  fetchEngineHealth,
  searchLiveJobsViaServer,
  tailorApplicationViaServer,
  type EngineHealth,
} from '../utils/engineApi';
import {
  fetchAuthorizedAtsBoard,
  matchesBooleanQuery,
  scanMultiplePlatforms,
  type AtsProvider,
} from '../services/jobConnectors';
import { buildApplicationHashInput, computeSha256Hex } from '../utils/crypto';
import type { ParsedResumeResult } from '../utils/resumeParser';
import { classifyRecruiterReplyViaAI } from '../services/aiService';
import {
  clearGmailToken,
  connectGmailReadOnly,
  fetchJobAlertEmails,
  fetchRecentRecruiterEmails,
  getGmailConnectedEmail,
  isGmailConnected,
  sendGmailMessage,
} from '../services/gmailService';
import { inferExpandedRoleLevel, inferRoleFunction } from '../utils/roleTaxonomy';
import { useAuth } from '../context/AuthContext';
import {
  deleteApplicationFromCloud,
  deleteCaseStudyFromCloud,
  deleteMilestoneFromCloud,
  deleteResumeTrackFromCloud,
  loadUserCloudState,
  publishPublicPortfolioToCloud,
  saveApplicationToCloud,
  saveCaseStudyToCloud,
  saveMilestoneToCloud,
  saveResumeTrackToCloud,
  saveWorkspaceToCloud,
  seedInitialUserCloudData,
  type WorkspacePayload,
} from '../services/firestoreService';

export interface ScoredJob {
  job: MatchedJob;
  match: MatchBreakdown;
}

export interface CareerMotionEvent {
  id: number;
  type: 'rocket' | 'fireworks' | 'dustbin';
  company: string;
  role?: string;
  headline?: string;
  quote?: string;
}

export type ReplyChannel = 'email' | 'whatsapp' | 'call';
export type ReplySentiment = 'shortlisted' | 'interview' | 'offer' | 'rejected' | 'update';

export interface CompanyReply {
  id: string;
  applicationId: string;
  company: string;
  role: string;
  channel: ReplyChannel;
  sender: string;
  subject: string;
  message: string;
  receivedAt: string;
  sentiment: ReplySentiment;
  read: boolean;
  actioned: boolean;
  isSample?: boolean;
  gmailMessageId?: string;
  autoSynced?: boolean;
}

export type ApplicationsPipelineFilter = 'all' | 'applied' | 'approved' | 'interviews' | 'offers' | 'closed';

const ENCOURAGING_QUOTES = [
  'Every rejection is redirection — you deserve a team that values your craft.',
  'Not the right room yet. Better doors are already opening.',
  'One yes changes everything. Keep showing up.',
  'Even great careers have quiet no’s before the unforgettable yes.',
  'Protecting your energy for the right fit is a strength.',
];

interface ToastState {
  message: string;
  undoLabel?: string;
  onUndo?: () => void;
}

const LIVE_JOBS_KEY = 'cc_v4_live_jobs';
const PRIVACY_BLUR_KEY = 'cc_os_privacy_blur_v1';
const CASE_STUDIES_KEY = 'cc_os_case_studies_v1';
const PUBLISHED_SLUG_KEY = 'cc_os_published_slug_v1';
const PUBLIC_PORTFOLIOS_KEY = 'cc_os_public_portfolios_v1';
const CONNECTED_PLATFORMS_KEY = 'cc_os_connected_platforms_v1';
const WATCHLIST_KEY = 'cc_os_watchlist_boards_v1';
const RESUME_TRACKS_KEY = 'cc_os_resume_tracks_v1';
const ACTIVE_TRACK_KEY = 'cc_os_active_track_v1';
const RESUME_TEMPLATE_KEY = 'cc_os_resume_template_v1';
const COMPANY_REPLIES_KEY = 'cc_os_company_replies_v1';
const EDUCATION_KEY = 'cc_os_education_v1';
const DRAFT_AUDIT_KEY = 'cc_v3_draft_resume_audit';
const DRAFT_TEXT_KEY = 'cc_v3_draft_resume_text';

const DEFAULT_SAMPLE_REPLIES: CompanyReply[] = [
  {
    id: 'reply-sample-stripe',
    applicationId: 'app-stripe-applied',
    company: 'Stripe',
    role: 'Staff Frontend Engineer, Dashboard',
    channel: 'email',
    sender: 'meera.recruiting@stripe.com',
    subject: 'Shortlisted — Next step: Intro call',
    message:
      'Hi Aarav, thanks for applying! The Dashboard team reviewed your profile and would love to invite you for a 25-minute screening call this week.',
    receivedAt: '2h ago',
    sentiment: 'shortlisted',
    read: false,
    actioned: false,
    isSample: true,
  },
  {
    id: 'reply-sample-datadog',
    applicationId: 'app-seed-datadog',
    company: 'Datadog',
    role: 'Senior Engineer, Time-Series UI',
    channel: 'whatsapp',
    sender: 'Daniel · Datadog Talent',
    subject: 'Technical interview update',
    message:
      'Great speaking with the panel! We are wrapping up feedback and should share an offer decision shortly. Will update you here and via email.',
    receivedAt: 'Yesterday',
    sentiment: 'offer',
    read: false,
    actioned: false,
    isSample: true,
  },
];

const DEFAULT_CONNECTED_PLATFORMS: LivePlatformId[] = [
  'remotive',
  'arbeitnow',
  'remoteok',
  'jobicy',
  'greenhouse',
  'lever',
  'ashby',
];

const DEFAULT_WATCHLIST: SavedBoardWatch[] = [
  { id: 'w-stripe', provider: 'greenhouse', slug: 'stripe', label: 'Stripe' },
  { id: 'w-vercel', provider: 'greenhouse', slug: 'vercel', label: 'Vercel' },
  { id: 'w-linear', provider: 'ashby', slug: 'linear', label: 'Linear' },
];

const NOTICE_DAYS_MAP: Record<string, number> = {
  Immediate: 0,
  '15 days': 15,
  '30 days': 30,
  '60 days': 60,
  '90 days': 90,
};

interface CareerContextValue {
  // Engine status & OS chrome
  cloudSyncStatus: 'local' | 'loading' | 'syncing' | 'synced' | 'error';
  syncNowToCloud: () => Promise<void>;
  engineHealth: EngineHealth;
  privacyBlur: boolean;
  togglePrivacyBlur: () => void;
  botStatus: BotStatus;
  publishedPortfolioSlug: string | null;
  portfolioCaseStudies: PortfolioCaseStudy[];
  addCaseStudy: (study: PortfolioCaseStudy) => void;
  removeCaseStudy: (id: string) => void;
  publishPublicPortfolio: (params: {
    slug: string;
    theme: PortfolioTheme;
    allowAiTwin: boolean;
    openToRoles: string[];
  }) => PublicPortfolio;
  liveJobs: MatchedJob[];
  jobFeedMode: 'live' | 'preview';
  setJobFeedMode: (m: 'live' | 'preview') => void;
  isSearchingJobs: boolean;
  jobSearchError: string | null;
  jobWarnings: string[];
  lastJobQuery: string;
  aiTailoringAppId: string | null;

  // Core state
  milestones: CareerMilestone[];
  metrics: ComputedMilestoneMetrics[];
  overallStats: ReturnType<typeof computeOverallStats>;
  profile: ResumeProfile;
  jobs: MatchedJob[];
  scoredJobs: ScoredJob[];
  filteredJobs: ScoredJob[];
  projectedFutureJobs: ScoredJob[];
  applications: ApplicationRecord[];
  activityFeed: ActivityEvent[];
  notifications: NotificationSettings;
  setNotifications: React.Dispatch<React.SetStateAction<NotificationSettings>>;
  matchWeights: MatchWeights;
  setMatchWeights: React.Dispatch<React.SetStateAction<MatchWeights>>;
  savedJobIds: string[];
  skippedJobIds: string[];
  filters: FilterState;
  tailoredResumes: Record<string, TailoredResume>;
  isSampleData: boolean;
  lastScanLabel: string;

  // Navigation & shell state
  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;
  shellPreview: ShellPreviewMode;
  setShellPreview: (mode: ShellPreviewMode) => void;
  currency: CurrencyFormat;
  setCurrency: (c: CurrencyFormat) => void;
  speed: AnimationSpeed;
  setSpeed: (s: AnimationSpeed) => void;
  reducedMotion: boolean;

  // Selection & panels
  selectedMilestoneIndex: number;
  setSelectedMilestoneIndex: (idx: number) => void;
  selectedApplicationId: string | null;
  setSelectedApplicationId: (id: string | null) => void;
  activePreflightJobId: string | null;
  openPreflightForJob: (jobId: string) => void;
  closePreflight: () => void;
  manageHistoryOpen: boolean;
  setManageHistoryOpen: (open: boolean) => void;
  importModalOpen: boolean;
  setImportModalOpen: (open: boolean) => void;

  // Actions
  setFilters: React.Dispatch<React.SetStateAction<FilterState>>;
  resetFilters: () => void;
  searchLiveJobsForResume: (customQuery?: string, overrideSkills?: string[]) => Promise<void>;
  fetchAtsBoardJobs: (provider: AtsProvider, boardSlug: string, query?: string) => Promise<number>;
  runManualDiscovery: () => void;
  updateProfile: (patch: Partial<ResumeProfile>) => void;
  saveMilestone: (milestone: CareerMilestone, isNew: boolean) => void;
  deleteMilestone: (id: string) => void;
  moveMilestone: (index: number, direction: -1 | 1) => void;
  reorderMilestones: (fromIndex: number, toIndex: number) => void;
  markCurrentMilestone: (id: string) => void;
  education: EducationItem[];
  saveEducation: (item: EducationItem, isNew: boolean) => void;
  deleteEducation: (id: string) => void;
  reorderEducation: (fromIndex: number, toIndex: number) => void;
  reorderCaseStudies: (fromIndex: number, toIndex: number) => void;
  applyParsedResume: (result: ParsedResumeResult, autoSearchLive?: boolean) => void;
  draftResumeAudit: NonNullable<ParsedResumeResult['draftAudit']> | null;
  setDraftResumeAudit: React.Dispatch<
    React.SetStateAction<NonNullable<ParsedResumeResult['draftAudit']> | null>
  >;
  lastExtractedResumeText: string;
  restoreDefaults: () => void;
  clearAllData: () => void;
  toggleSaveJob: (jobId: string) => void;
  skipJob: (jobId: string) => void;
  resetSkippedJobs: () => void;
  getOrCreateTailoredResume: (jobId: string) => TailoredResume | null;
  updateTailoredResume: (jobId: string, patch: Partial<TailoredResume>) => void;
  prepareApplicationForJob: (jobId: string) => ApplicationRecord | null;
  tailorApplicationWithAI: (appId: string) => Promise<void>;
  approveApplication: (appId: string) => Promise<void>;
  pauseApplicationForVerification: (appId: string, reason: 'Email OTP' | 'CAPTCHA Check') => void;
  resumeApplicationAfterVerification: (appId: string) => void;
  updateApplicationMeta: (appId: string, patch: Partial<Pick<ApplicationRecord, 'recruiterName' | 'recruiterEmail' | 'recruiterNotes' | 'followUpDate'>>) => void;
  editApplicationContent: (
    appId: string,
    patch: Partial<Pick<ApplicationRecord, 'tailoredSummary' | 'coverLetter' | 'formResponses' | 'emailSubject' | 'emailBody'>>
  ) => void;
  submitApprovedApplication: (appId: string) => void;
  oneButtonApproveAndPack: (appId: string) => Promise<ApplicationRecord | null>;
  downloadApplicationPack: (appId: string) => void;
  confirmApplicationSubmitted: (appId: string) => void;
  acceptOffer: (
    appId: string,
    options?: {
      switchFromExisting?: boolean;
      overrideOffer?: { min?: number; max?: number; currency?: CurrencyFormat; notes?: string };
    }
  ) => { ok: boolean; conflictingOffer?: ApplicationRecord };
  declineOrRejectApplication: (appId: string, headline?: string) => void;
  setApplicationApprovalStatus: (appId: string, status: ApprovalStatus) => void;
  deleteApplication: (appId: string) => void;
  submitApplication: (job: MatchedJob, emailSubject: string, emailBody: string) => Promise<ApplicationRecord>;
  updateApplicationStage: (appId: string, stage: ApplicationStage) => void;
  updateApplicationOffer: (
    appId: string,
    patch: {
      offeredSalaryMin?: number;
      offeredSalaryMax?: number;
      offeredCurrency?: CurrencyFormat;
      offeredCompensationNotes?: string;
      offeredAt?: string;
    }
  ) => void;
  activeAcceptedOffer: ApplicationRecord | null;
  companyReplies: CompanyReply[];
  unreadReplyCount: number;
  gmailConnected: boolean;
  gmailEmail: string | null;
  gmailSyncing: boolean;
  gmailLastSyncedAt: string | null;
  gmailError: string | null;
  connectAndSyncGmail: () => Promise<void>;
  syncGmailReplies: (silent?: boolean) => Promise<number>;
  syncJobAlertsFromGmail: () => Promise<number>;
  sendFollowUpViaGmail: (
    appId: string,
    payload: { to: string; subject: string; body: string }
  ) => Promise<{ ok: boolean; error?: string }>;
  keepWaitingApplication: (appId: string, extraDays?: number) => void;
  overdueFollowUps: ApplicationRecord[];
  quietCloseCandidates: ApplicationRecord[];
  recentClosedApps: ApplicationRecord[];
  archivedClosedApps: ApplicationRecord[];
  runAutoDiscoveryCheck: (force?: boolean) => Promise<void>;
  isSyncingAlerts: boolean;
  disconnectGmail: () => void;
  interviewTargetAppId: string | null;
  setInterviewTargetAppId: (id: string | null) => void;
  openInterviewStudioForApp: (appId: string) => void;
  aiToolsFocusRequest: 'chat' | 'optimizer' | 'reality' | 'interview' | 'roadmap' | 'ats-twin' | null;
  setAiToolsFocusRequest: (f: 'chat' | 'optimizer' | 'reality' | 'interview' | 'roadmap' | 'ats-twin' | null) => void;
  replyInboxOpen: boolean;
  setReplyInboxOpen: (open: boolean) => void;
  replyInboxTargetAppId: string | null;
  openReplyInboxForApp: (appId?: string | null) => void;
  addCompanyReply: (reply: {
    applicationId: string;
    channel: ReplyChannel;
    sender: string;
    subject: string;
    message: string;
    sentiment: ReplySentiment;
  }) => void;
  applyCompanyReplyAction: (replyId: string, action: 'approved' | 'interview' | 'offer' | 'rejected') => void;
  markReplyRead: (replyId: string) => void;
  applicationsFilterRequest: ApplicationsPipelineFilter | null;
  setApplicationsFilterRequest: (f: ApplicationsPipelineFilter | null) => void;
  openApplicationsAt: (filter: ApplicationsPipelineFilter, appId?: string | null) => void;
  motionEvent: CareerMotionEvent | null;
  triggerMotion: (event: Omit<CareerMotionEvent, 'id'>) => void;
  clearMotion: () => void;
  toast: ToastState | null;
  showToast: (message: string, onUndo?: () => void, undoLabel?: string) => void;
  dismissToast: () => void;
  liveSignalText: string;
  pendingApprovalCount: number;

  // Connected platforms, watchlist, tracks, templates & Reality AI bridge
  connectedPlatforms: LivePlatformId[];
  toggleConnectedPlatform: (id: LivePlatformId) => void;
  savedWatchlist: SavedBoardWatch[];
  addWatchlistBoard: (provider: AtsProvider, slug: string, label?: string) => void;
  removeWatchlistBoard: (id: string) => void;
  scanAllConnectedPlatforms: (customQuery?: string) => Promise<void>;
  resumeTracks: ResumeTrack[];
  activeTrackId: string | null;
  saveResumeTrack: (track: ResumeTrack) => void;
  switchResumeTrack: (id: string) => void;
  deleteResumeTrack: (id: string) => void;
  resumeTemplate: ResumeTemplateId;
  setResumeTemplate: (tpl: ResumeTemplateId) => void;
  importExternalJobFromText: (params: {
    company: string;
    role: string;
    location: string;
    applyUrl?: string;
    jdText: string;
  }) => ApplicationRecord | null;
  realityTargetJobIds: string[];
  setRealityTargetJobIds: React.Dispatch<React.SetStateAction<string[]>>;
  resumeSubTabRequest: 'studio' | 'portfolio' | 'ai-tools' | null;
  setResumeSubTabRequest: React.Dispatch<React.SetStateAction<'studio' | 'portfolio' | 'ai-tools' | null>>;
  launchRealityCheckForJobs: (jobIds: string[]) => void;
}

const DEFAULT_FILTERS: FilterState = {
  minSalary: 0,
  maxSalary: 150,
  minMatchScore: 30,
  workMode: 'All',
  roleLevel: 'All',
  roleFunction: 'All',
  employmentType: 'All',
  country: 'All',
  state: 'All',
  city: '',
  company: '',
  freshnessDays: 30,
  maxExperience: 15,
  selectedSkills: [],
  searchQuery: '',
  noticePeriod: 'Any',
  hideUndisclosedSalary: false,
  equityOnly: false,
  relocationOnly: false,
  visaOnly: false,
  antiGhostOnly: false,
  selectedSources: [],
  strictNoticeFilter: false,
};

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite(key: string, val: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // Ignore storage quota errors
  }
}

const CareerContext = createContext<CareerContextValue | null>(null);

export function CareerProvider({ children }: { children: React.ReactNode }) {
  const { user, authReady } = useAuth();
  const cloudUid = authReady && user?.mode === 'firebase-google' ? user.id : null;
  const [cloudSyncStatus, setCloudSyncStatus] = useState<
    'local' | 'loading' | 'syncing' | 'synced' | 'error'
  >('local');
  const cloudHydratedUidRef = useRef<string | null>(null);
  const lastWsFingerprintRef = useRef<string>('');
  const wsSyncTimerRef = useRef<number | null>(null);

  const [engineHealth, setEngineHealth] = useState<EngineHealth>({
    status: 'checking',
    aiConfigured: false,
    model: null,
    jobSources: [],
  });
  const [privacyBlur, setPrivacyBlur] = useState<boolean>(() =>
    safeRead<boolean>(PRIVACY_BLUR_KEY, false)
  );
  const [portfolioCaseStudies, setPortfolioCaseStudies] = useState<PortfolioCaseStudy[]>(() =>
    safeRead<PortfolioCaseStudy[]>(CASE_STUDIES_KEY, [])
  );
  const [publishedPortfolioSlug, setPublishedPortfolioSlug] = useState<string | null>(() =>
    safeRead<string | null>(PUBLISHED_SLUG_KEY, null)
  );
  const [connectedPlatforms, setConnectedPlatforms] = useState<LivePlatformId[]>(() => {
    const loaded = safeRead<LivePlatformId[]>(CONNECTED_PLATFORMS_KEY, DEFAULT_CONNECTED_PLATFORMS);
    return Array.isArray(loaded) && loaded.length > 0 ? loaded : DEFAULT_CONNECTED_PLATFORMS;
  });
  const [savedWatchlist, setSavedWatchlist] = useState<SavedBoardWatch[]>(() => {
    const loaded = safeRead<SavedBoardWatch[]>(WATCHLIST_KEY, DEFAULT_WATCHLIST);
    return Array.isArray(loaded) ? loaded : DEFAULT_WATCHLIST;
  });
  const [resumeTracks, setResumeTracks] = useState<ResumeTrack[]>(() => {
    const loaded = safeRead<ResumeTrack[]>(RESUME_TRACKS_KEY, []);
    return Array.isArray(loaded) ? loaded : [];
  });
  const [activeTrackId, setActiveTrackId] = useState<string | null>(() =>
    safeRead<string | null>(ACTIVE_TRACK_KEY, null)
  );
  const [resumeTemplate, setResumeTemplate] = useState<ResumeTemplateId>(() =>
    safeRead<ResumeTemplateId>(RESUME_TEMPLATE_KEY, 'classic-ats')
  );
  const [realityTargetJobIds, setRealityTargetJobIds] = useState<string[]>([]);
  const [resumeSubTabRequest, setResumeSubTabRequest] = useState<'studio' | 'portfolio' | 'ai-tools' | null>(null);

  const [milestones, setMilestones] = useState<CareerMilestone[]>(() => {
    const loaded = safeRead<CareerMilestone[]>(STORAGE_KEYS.milestones, DEFAULT_MILESTONES);
    return Array.isArray(loaded) && loaded.length > 0 ? loaded : DEFAULT_MILESTONES;
  });
  const [education, setEducation] = useState<EducationItem[]>(() => {
    const loaded = safeRead<EducationItem[]>(EDUCATION_KEY, DEFAULT_EDUCATION);
    return Array.isArray(loaded) && loaded.length > 0 ? loaded : DEFAULT_EDUCATION;
  });
  const [gmailConnected, setGmailConnected] = useState<boolean>(() => isGmailConnected());
  const [gmailEmail, setGmailEmail] = useState<string | null>(() => getGmailConnectedEmail());
  const [gmailSyncing, setGmailSyncing] = useState(false);
  const [gmailLastSyncedAt, setGmailLastSyncedAt] = useState<string | null>(null);
  const [gmailError, setGmailError] = useState<string | null>(null);
  const [isSyncingAlerts, setIsSyncingAlerts] = useState(false);
  const [interviewTargetAppId, setInterviewTargetAppId] = useState<string | null>(null);
  const [aiToolsFocusRequest, setAiToolsFocusRequest] = useState<
    'chat' | 'optimizer' | 'reality' | 'interview' | 'roadmap' | 'ats-twin' | null
  >(null);
  const [profile, setProfile] = useState<ResumeProfile>(() => ({
    ...DEFAULT_PROFILE,
    ...safeRead<Partial<ResumeProfile>>(STORAGE_KEYS.profile, {}),
  }));
  const [applications, setApplications] = useState<ApplicationRecord[]>(() =>
    safeRead<ApplicationRecord[]>(STORAGE_KEYS.applications, DEFAULT_APPLICATIONS)
  );
  const [liveJobs, setLiveJobs] = useState<MatchedJob[]>(() => {
    const loaded = safeRead<MatchedJob[]>(LIVE_JOBS_KEY, []);
    return Array.isArray(loaded) ? loaded : [];
  });
  const [jobFeedMode, setJobFeedMode] = useState<'live' | 'preview'>(() => {
    const loaded = safeRead<MatchedJob[]>(LIVE_JOBS_KEY, []);
    return Array.isArray(loaded) && loaded.length > 0 ? 'live' : 'preview';
  });
  const [isSearchingJobs, setIsSearchingJobs] = useState(false);
  const [jobSearchError, setJobSearchError] = useState<string | null>(null);
  const [jobWarnings, setJobWarnings] = useState<string[]>([]);
  const [lastJobQuery, setLastJobQuery] = useState('');
  const [aiTailoringAppId, setAiTailoringAppId] = useState<string | null>(null);

  const [activityFeed, setActivityFeed] = useState<ActivityEvent[]>(() =>
    safeRead<ActivityEvent[]>(STORAGE_KEYS.activity, DEFAULT_ACTIVITY)
  );
  const [notifications, setNotifications] = useState<NotificationSettings>(() =>
    safeRead<NotificationSettings>(STORAGE_KEYS.notifications, DEFAULT_NOTIFICATIONS)
  );
  const [matchWeights, setMatchWeights] = useState<MatchWeights>(() =>
    safeRead<MatchWeights>(STORAGE_KEYS.weights, DEFAULT_MATCH_WEIGHTS)
  );
  const [savedJobIds, setSavedJobIds] = useState<string[]>(() =>
    safeRead<string[]>(STORAGE_KEYS.savedJobs, [])
  );
  const [skippedJobIds, setSkippedJobIds] = useState<string[]>(() =>
    safeRead<string[]>(STORAGE_KEYS.skippedJobs, [])
  );
  const [tailoredResumes, setTailoredResumes] = useState<Record<string, TailoredResume>>(() =>
    safeRead<Record<string, TailoredResume>>(STORAGE_KEYS.tailoredMap, {})
  );
  const [isSampleData, setIsSampleData] = useState<boolean>(() =>
    safeRead<boolean>(STORAGE_KEYS.isSampleData, true)
  );

  const initSettings = useMemo(
    () =>
      safeRead<{ currency: CurrencyFormat; speed: AnimationSpeed }>(STORAGE_KEYS.settings, {
        currency: 'INR_LPA',
        speed: 'normal',
      }),
    []
  );
  const [currency, setCurrency] = useState<CurrencyFormat>(initSettings.currency);
  const [speed, setSpeed] = useState<AnimationSpeed>(initSettings.speed);
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [shellPreview, setShellPreview] = useState<ShellPreviewMode>('auto');
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [lastScanLabel, setLastScanLabel] = useState(() =>
    safeRead<MatchedJob[]>(LIVE_JOBS_KEY, []).length > 0 ? 'Cached live jobs' : 'Preview catalog ready'
  );

  const [selectedMilestoneIndex, setSelectedMilestoneIndex] = useState<number>(() => {
    const loaded = safeRead<CareerMilestone[]>(STORAGE_KEYS.milestones, DEFAULT_MILESTONES);
    return Math.max(
      0,
      (Array.isArray(loaded) && loaded.length > 0 ? loaded : DEFAULT_MILESTONES).length - 1
    );
  });
  const [selectedApplicationId, setSelectedApplicationId] = useState<string | null>(() => {
    const loaded = safeRead<ApplicationRecord[]>(STORAGE_KEYS.applications, DEFAULT_APPLICATIONS);
    return loaded[0]?.id ?? null;
  });

  const [activePreflightJobId, setActivePreflightJobId] = useState<string | null>(null);
  const [manageHistoryOpen, setManageHistoryOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [motionEvent, setMotionEvent] = useState<CareerMotionEvent | null>(null);
  const quoteIdxRef = useRef(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [companyReplies, setCompanyReplies] = useState<CompanyReply[]>(() =>
    safeRead<CompanyReply[]>(COMPANY_REPLIES_KEY, DEFAULT_SAMPLE_REPLIES)
  );
  const [replyInboxOpen, setReplyInboxOpen] = useState(false);
  const [replyInboxTargetAppId, setReplyInboxTargetAppId] = useState<string | null>(null);
  const [draftResumeAudit, setDraftResumeAudit] = useState<
    NonNullable<ParsedResumeResult['draftAudit']> | null
  >(() => safeRead<NonNullable<ParsedResumeResult['draftAudit']> | null>(DRAFT_AUDIT_KEY, null));
  const [lastExtractedResumeText, setLastExtractedResumeText] = useState<string>(() =>
    safeRead<string>(DRAFT_TEXT_KEY, '')
  );
  const [applicationsFilterRequest, setApplicationsFilterRequest] =
    useState<ApplicationsPipelineFilter | null>(null);

  useEffect(() => {
    fetchEngineHealth().then(setEngineHealth);
  }, []);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  // Persist to localStorage
  useEffect(() => safeWrite(STORAGE_KEYS.milestones, milestones), [milestones]);
  useEffect(() => safeWrite(EDUCATION_KEY, education), [education]);
  useEffect(() => safeWrite(STORAGE_KEYS.profile, profile), [profile]);
  useEffect(() => safeWrite(STORAGE_KEYS.applications, applications), [applications]);
  useEffect(() => safeWrite(COMPANY_REPLIES_KEY, companyReplies), [companyReplies]);
  useEffect(() => safeWrite(LIVE_JOBS_KEY, liveJobs), [liveJobs]);
  useEffect(() => safeWrite(STORAGE_KEYS.activity, activityFeed), [activityFeed]);
  useEffect(() => safeWrite(STORAGE_KEYS.notifications, notifications), [notifications]);
  useEffect(() => safeWrite(STORAGE_KEYS.weights, matchWeights), [matchWeights]);
  useEffect(() => safeWrite(STORAGE_KEYS.savedJobs, savedJobIds), [savedJobIds]);
  useEffect(() => safeWrite(STORAGE_KEYS.skippedJobs, skippedJobIds), [skippedJobIds]);
  useEffect(() => safeWrite(STORAGE_KEYS.tailoredMap, tailoredResumes), [tailoredResumes]);
  useEffect(() => safeWrite(STORAGE_KEYS.isSampleData, isSampleData), [isSampleData]);
  useEffect(() => safeWrite(STORAGE_KEYS.settings, { currency, speed }), [currency, speed]);
  useEffect(() => safeWrite(PRIVACY_BLUR_KEY, privacyBlur), [privacyBlur]);
  useEffect(() => safeWrite(CASE_STUDIES_KEY, portfolioCaseStudies), [portfolioCaseStudies]);
  useEffect(() => safeWrite(PUBLISHED_SLUG_KEY, publishedPortfolioSlug), [publishedPortfolioSlug]);
  useEffect(() => safeWrite(CONNECTED_PLATFORMS_KEY, connectedPlatforms), [connectedPlatforms]);
  useEffect(() => safeWrite(WATCHLIST_KEY, savedWatchlist), [savedWatchlist]);
  useEffect(() => safeWrite(RESUME_TRACKS_KEY, resumeTracks), [resumeTracks]);
  useEffect(() => safeWrite(ACTIVE_TRACK_KEY, activeTrackId), [activeTrackId]);
  useEffect(() => safeWrite(RESUME_TEMPLATE_KEY, resumeTemplate), [resumeTemplate]);
  useEffect(() => safeWrite(DRAFT_AUDIT_KEY, draftResumeAudit), [draftResumeAudit]);
  useEffect(() => safeWrite(DRAFT_TEXT_KEY, lastExtractedResumeText), [lastExtractedResumeText]);

  const currentWorkspacePayload = useMemo<WorkspacePayload>(
    () => ({
      profile,
      currency,
      speed,
      notifications,
      matchWeights,
      connectedPlatforms,
      savedWatchlist,
      resumeTemplate,
      publishedPortfolioSlug,
      savedJobIds,
      skippedJobIds,
      isSampleData,
    }),
    [
      profile,
      currency,
      speed,
      notifications,
      matchWeights,
      connectedPlatforms,
      savedWatchlist,
      resumeTemplate,
      publishedPortfolioSlug,
      savedJobIds,
      skippedJobIds,
      isSampleData,
    ]
  );

  // One-time cloud hydration (or initial seed) when signed in with Google
  useEffect(() => {
    if (!cloudUid) {
      cloudHydratedUidRef.current = null;
      lastWsFingerprintRef.current = '';
      setCloudSyncStatus('local');
      return;
    }
    if (cloudHydratedUidRef.current === cloudUid) return;

    let cancelled = false;
    setCloudSyncStatus('loading');

    loadUserCloudState(cloudUid)
      .then(async (cloud) => {
        if (cancelled) return;
        if (cloud.hasWorkspace && cloud.workspace) {
          const w = cloud.workspace;
          if (w.profile) setProfile((prev) => ({ ...prev, ...w.profile }));
          if (w.currency) setCurrency(w.currency);
          if (w.speed) setSpeed(w.speed);
          if (w.notifications) setNotifications(w.notifications);
          if (w.matchWeights) setMatchWeights(w.matchWeights);
          if (Array.isArray(w.connectedPlatforms) && w.connectedPlatforms.length > 0) {
            setConnectedPlatforms(w.connectedPlatforms);
          }
          if (Array.isArray(w.savedWatchlist)) setSavedWatchlist(w.savedWatchlist);
          if (w.resumeTemplate) setResumeTemplate(w.resumeTemplate);
          setPublishedPortfolioSlug(w.publishedPortfolioSlug ?? null);
          if (Array.isArray(w.savedJobIds)) setSavedJobIds(w.savedJobIds);
          if (Array.isArray(w.skippedJobIds)) setSkippedJobIds(w.skippedJobIds);
          if (typeof w.isSampleData === 'boolean') setIsSampleData(w.isSampleData);

          if (cloud.milestones.length > 0) {
            setMilestones(cloud.milestones);
            setSelectedMilestoneIndex(cloud.milestones.length - 1);
          }
          if (cloud.applications.length > 0) {
            setApplications(cloud.applications);
            setSelectedApplicationId(cloud.applications[0].id);
          }
          if (cloud.resumeTracks.length > 0) setResumeTracks(cloud.resumeTracks);
          if (cloud.caseStudies.length > 0) setPortfolioCaseStudies(cloud.caseStudies);

          lastWsFingerprintRef.current = JSON.stringify({
            profile: w.profile,
            currency: w.currency,
            speed: w.speed,
            notifications: w.notifications,
            matchWeights: w.matchWeights,
            connectedPlatforms: w.connectedPlatforms,
            savedWatchlist: w.savedWatchlist,
            resumeTemplate: w.resumeTemplate,
            publishedPortfolioSlug: w.publishedPortfolioSlug ?? null,
            savedJobIds: w.savedJobIds,
            skippedJobIds: w.skippedJobIds,
            isSampleData: Boolean(w.isSampleData),
          });
        } else {
          // Brand-new Google account: seed initial workspace personalized with Google identity
          const personalizedProfile: ResumeProfile = {
            ...profile,
            fullName: user?.displayName || profile.fullName,
            email: user?.email || profile.email,
          };
          setProfile(personalizedProfile);
          const seedWs: WorkspacePayload = {
            ...currentWorkspacePayload,
            profile: personalizedProfile,
          };
          await seedInitialUserCloudData(cloudUid, seedWs, milestones, applications);
          lastWsFingerprintRef.current = JSON.stringify(seedWs);
        }

        cloudHydratedUidRef.current = cloudUid;
        setCloudSyncStatus('synced');
      })
      .catch((err) => {
        console.error('Cloud workspace load failed:', err);
        if (!cancelled) setCloudSyncStatus('error');
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cloudUid]);

  // Debounced (>= 1.8s) workspace sync — skips no-op writes
  useEffect(() => {
    if (!cloudUid || cloudHydratedUidRef.current !== cloudUid) return;
    const fp = JSON.stringify(currentWorkspacePayload);
    if (fp === lastWsFingerprintRef.current) return;

    if (wsSyncTimerRef.current) window.clearTimeout(wsSyncTimerRef.current);
    wsSyncTimerRef.current = window.setTimeout(() => {
      setCloudSyncStatus('syncing');
      saveWorkspaceToCloud(cloudUid, currentWorkspacePayload)
        .then(() => {
          lastWsFingerprintRef.current = fp;
          setCloudSyncStatus('synced');
        })
        .catch((err) => {
          console.error('Workspace cloud sync failed:', err);
          setCloudSyncStatus('error');
        });
    }, 1800);

    return () => {
      if (wsSyncTimerRef.current) window.clearTimeout(wsSyncTimerRef.current);
    };
  }, [cloudUid, currentWorkspacePayload]);

  const togglePrivacyBlur = useCallback(() => setPrivacyBlur((v) => !v), []);

  useEffect(() => {
    if (milestones.length === 0) setSelectedMilestoneIndex(0);
    else if (selectedMilestoneIndex >= milestones.length) {
      setSelectedMilestoneIndex(milestones.length - 1);
    }
  }, [milestones.length, selectedMilestoneIndex]);

  const logActivity = useCallback(
    (title: string, detail: string, category: ActivityEvent['category']) => {
      const event: ActivityEvent = {
        id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: 'Just now',
        title,
        detail,
        category,
      };
      setActivityFeed((prev) => [event, ...prev].slice(0, 12));
    },
    []
  );

  const showToast = useCallback((message: string, onUndo?: () => void, undoLabel = 'Undo') => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ message, onUndo, undoLabel });
    toastTimerRef.current = window.setTimeout(() => setToast(null), onUndo ? 5500 : 3200);
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast(null);
  }, []);

  const triggerMotion = useCallback((event: Omit<CareerMotionEvent, 'id'>) => {
    setMotionEvent({ ...event, id: Date.now() + Math.floor(Math.random() * 1000) });
  }, []);

  const clearMotion = useCallback(() => {
    setMotionEvent(null);
  }, []);

  const syncNowToCloud = useCallback(async () => {
    if (!cloudUid) {
      showToast('Connect Google Sign-In to enable cloud sync');
      return;
    }
    setCloudSyncStatus('syncing');
    try {
      await saveWorkspaceToCloud(cloudUid, currentWorkspacePayload);
      await Promise.all([
        ...milestones.slice(0, 25).map((m) => saveMilestoneToCloud(cloudUid, m)),
        ...applications.slice(0, 25).map((a) => saveApplicationToCloud(cloudUid, a)),
      ]);
      lastWsFingerprintRef.current = JSON.stringify(currentWorkspacePayload);
      setCloudSyncStatus('synced');
      showToast('Synced workspace with Google Cloud Firestore');
    } catch (err) {
      console.error('Manual cloud sync failed:', err);
      setCloudSyncStatus('error');
      showToast('Cloud sync failed — check connection');
    }
  }, [cloudUid, currentWorkspacePayload, milestones, applications, showToast]);

  const metrics = useMemo(() => computeMilestoneMetrics(milestones), [milestones]);
  const overallStats = useMemo(() => computeOverallStats(milestones), [milestones]);

  // Active catalog switches cleanly between live fetched jobs & local preview catalog
  const jobs = useMemo<MatchedJob[]>(() => {
    if (jobFeedMode === 'live' && liveJobs.length > 0) return liveJobs;
    return SAMPLE_MATCHED_JOBS.map((j) => ({ ...j, source: 'preview' as const, isLive: false }));
  }, [jobFeedMode, liveJobs]);

  const scoredJobs = useMemo<ScoredJob[]>(() => {
    return jobs
      .map((job) => ({
        job,
        match: computeJobMatch(job, milestones, profile, filters, matchWeights),
      }))
      .sort((a, b) => b.match.total - a.match.total);
  }, [jobs, milestones, profile, filters, matchWeights]);

  const filteredJobs = useMemo<ScoredJob[]>(() => {
    const q = filters.searchQuery.trim();
    return scoredJobs.filter(({ job, match }) => {
      if (filters.hideUndisclosedSalary && job.salaryDisclosed === false) return false;
      if (job.salaryDisclosed !== false && job.salaryMax < filters.minSalary) return false;
      if (job.salaryDisclosed !== false && job.salaryMin > filters.maxSalary) return false;
      if (match.total < filters.minMatchScore) return false;
      if (filters.workMode !== 'All' && job.workMode !== filters.workMode) return false;
      if (filters.roleLevel !== 'All' && job.level !== filters.roleLevel) return false;
      if (filters.roleFunction && filters.roleFunction !== 'All') {
        const fn = job.roleFunction || inferRoleFunction(job.role, job.requiredSkills, job.jdSummary);
        if (fn !== filters.roleFunction) return false;
      }
      if (filters.employmentType !== 'All' && job.employmentType !== filters.employmentType) return false;
      if (filters.country !== 'All' && job.country !== filters.country) return false;
      if (job.postedDaysAgo > filters.freshnessDays) return false;
      if (job.minYearsExp > filters.maxExperience) return false;
      if (filters.equityOnly && !job.hasEquity) return false;
      if (filters.relocationOnly && !job.relocationSupport) return false;
      if (filters.visaOnly && !job.visaSponsorship) return false;
      if (filters.antiGhostOnly && !job.antiGhostVerified) return false;
      if (filters.noticePeriod && filters.noticePeriod !== 'Any') {
        const userMaxDays = NOTICE_DAYS_MAP[filters.noticePeriod] ?? 90;
        if (job.noticePeriodMax) {
          const jobDays = NOTICE_DAYS_MAP[job.noticePeriodMax] ?? 90;
          if (jobDays < userMaxDays) return false;
        } else if (filters.strictNoticeFilter) {
          return false;
        }
      }
      if (filters.selectedSources && filters.selectedSources.length > 0 && job.source) {
        if (!filters.selectedSources.includes(job.source)) return false;
      }
      if (filters.selectedSkills.length > 0) {
        const allKw = [...job.requiredSkills, ...job.preferredSkills].map((k) => k.toLowerCase());
        if (!filters.selectedSkills.some((s) => allKw.includes(s.toLowerCase()))) return false;
      }
      if (q) {
        const hay = `${job.company} ${job.role} ${job.location} ${job.requiredSkills.join(' ')} ${job.jdSummary}`;
        if (!matchesBooleanQuery(hay, q)) return false;
      }
      return true;
    });
  }, [scoredJobs, filters]);

  const projectedFutureJobs = useMemo<ScoredJob[]>(() => {
    const acceptedCompanies = new Set(
      applications.filter((a) => a.stage === 'Offer Accepted').map((a) => a.company.toLowerCase())
    );
    const pool = filteredJobs.length > 0 ? filteredJobs : scoredJobs.slice(0, 3);
    return pool
      .filter(({ job }) => !acceptedCompanies.has(job.company.toLowerCase()))
      .slice(0, 4);
  }, [filteredJobs, scoredJobs, applications]);

  const pendingApprovalCount = useMemo(
    () => applications.filter((a) => a.approvalStatus === 'Pending review' || a.approvalStatus === 'Approved').length,
    [applications]
  );

  const activeAcceptedOffer = useMemo(
    () => applications.find((a) => a.stage === 'Offer Accepted' && a.approvalStatus !== 'Rejected') ?? null,
    [applications]
  );

  // Follow-up & lifecycle buckets (3d nudge, 14d quiet prompt, 48h closed reset window, permanent archive)
  const followUpAfterDays = Math.min(30, Math.max(1, notifications.followUpAfterDays ?? 3));
  const autoCloseAfterDays = Math.min(60, Math.max(3, notifications.autoCloseAfterDays ?? 14));
  const closedResetMs = Math.min(168, Math.max(12, notifications.closedResetHours ?? 48)) * 3_600_000;

  const getDaysSinceTouch = useCallback((app: ApplicationRecord): number => {
    const raw = app.lastFollowUpSentAt || app.appliedAt || app.updatedAt;
    if (!raw) return 0;
    const ts = Date.parse(raw);
    if (!Number.isFinite(ts)) return 0;
    return Math.max(0, Math.floor((Date.now() - ts) / 86_400_000));
  }, []);

  const overdueFollowUps = useMemo(() => {
    return applications.filter((app) => {
      if (app.approvalStatus !== 'Applied' || app.stage !== 'Applied') return false;
      if ((app.followUpCount || 0) >= 2) return false;
      const days = getDaysSinceTouch(app);
      return days >= followUpAfterDays;
    });
  }, [applications, followUpAfterDays, getDaysSinceTouch]);

  const quietCloseCandidates = useMemo(() => {
    const now = Date.now();
    return applications.filter((app) => {
      if (app.approvalStatus !== 'Applied' || app.stage !== 'Applied') return false;
      if (app.waitExtendedUntil && Date.parse(app.waitExtendedUntil) > now) return false;
      const appliedTs = Date.parse(app.appliedAt || app.updatedAt || '');
      if (!Number.isFinite(appliedTs)) return false;
      return (now - appliedTs) / 86_400_000 >= autoCloseAfterDays;
    });
  }, [applications, autoCloseAfterDays]);

  const { recentClosedApps, archivedClosedApps } = useMemo(() => {
    const now = Date.now();
    const recent: ApplicationRecord[] = [];
    const archived: ApplicationRecord[] = [];
    applications.forEach((app) => {
      if (app.approvalStatus !== 'Rejected' && app.approvalStatus !== 'Expired') return;
      if (app.archivedAt) {
        archived.push(app);
        return;
      }
      const closedTs = Date.parse(app.closedAt || app.updatedAt || '');
      if (Number.isFinite(closedTs) && now - closedTs > closedResetMs) {
        archived.push(app);
      } else {
        recent.push(app);
      }
    });
    return { recentClosedApps: recent, archivedClosedApps: archived };
  }, [applications, closedResetMs]);

  const unreadReplyCount = useMemo(
    () => companyReplies.filter((r) => !r.read && !r.actioned).length,
    [companyReplies]
  );

  const openReplyInboxForApp = useCallback((appId?: string | null) => {
    setReplyInboxTargetAppId(appId ?? null);
    setReplyInboxOpen(true);
  }, []);

  const openApplicationsAt = useCallback(
    (filter: ApplicationsPipelineFilter, appId?: string | null) => {
      setApplicationsFilterRequest(filter);
      if (appId) setSelectedApplicationId(appId);
      setActiveTab('apply-bot');
    },
    []
  );

  const markReplyRead = useCallback((replyId: string) => {
    setCompanyReplies((prev) =>
      prev.map((r) => (r.id === replyId ? { ...r, read: true } : r))
    );
  }, []);

  const addCompanyReply = useCallback(
    (input: {
      applicationId: string;
      channel: ReplyChannel;
      sender: string;
      subject: string;
      message: string;
      sentiment: ReplySentiment;
    }) => {
      const app = applications.find((a) => a.id === input.applicationId);
      if (!app) return;
      const newReply: CompanyReply = {
        id: `reply-${Date.now()}`,
        applicationId: app.id,
        company: app.company,
        role: app.role,
        channel: input.channel,
        sender: input.sender.trim() || `${app.company} Recruiting`,
        subject: input.subject.trim() || `Update from ${app.company}`,
        message: input.message.trim(),
        receivedAt: 'Just now',
        sentiment: input.sentiment,
        read: false,
        actioned: false,
      };
      setCompanyReplies((prev) => [newReply, ...prev]);
      logActivity(`New ${input.channel} reply from ${app.company}`, newReply.subject, 'approval');
      showToast(`Logged reply from ${app.company} in Inbox`);
    },
    [applications, logActivity, showToast]
  );

  const botStatus = useMemo<BotStatus>(() => {
    if (isSearchingJobs) return 'scanning';
    if (aiTailoringAppId) return 'tailoring';
    if (applications.some((a) => a.approvalStatus === 'Paused Verification')) return 'paused-verification';
    return pendingApprovalCount > 0 ? 'ready' : 'idle';
  }, [isSearchingJobs, aiTailoringAppId, applications, pendingApprovalCount]);

  const liveSignalText = useMemo(() => {
    const modeLabel = jobFeedMode === 'live' && liveJobs.length > 0 ? 'live web jobs' : 'preview roles';
    const count = filteredJobs.length;
    if (count === 0) {
      return `No ${modeLabel} match current filters · Lower match threshold or run a new search.`;
    }
    const avgFit = Math.round(filteredJobs.reduce((sum, x) => sum + x.match.total, 0) / count);
    return `${count} ${modeLabel} · ${avgFit}% avg resume fit · ${pendingApprovalCount} queued in Apply Bot`;
  }, [filteredJobs, jobFeedMode, liveJobs.length, pendingApprovalCount]);

  const resetFilters = useCallback(() => setFilters(DEFAULT_FILTERS), []);

  const searchLiveJobsForResume = useCallback(
    async (customQuery?: string, overrideSkills?: string[]) => {
      const skillsToUse = (overrideSkills && overrideSkills.length > 0 ? overrideSkills : profile.coreSkills).slice(0, 10);
      const roleHint = profile.targetRoles?.[0] || milestones[milestones.length - 1]?.role || '';
      const queryToUse =
        customQuery?.trim() ||
        filters.searchQuery.trim() ||
        skillsToUse.slice(0, 2).join(' ') ||
        roleHint ||
        'software engineer';

      setIsSearchingJobs(true);
      setJobSearchError(null);
      setJobWarnings([]);
      setLastJobQuery(queryToUse);

      try {
        const res = await searchLiveJobsViaServer({
          query: queryToUse,
          skills: skillsToUse,
          limit: 24,
        });
        setJobWarnings(res.warnings || []);
        if (res.jobs.length > 0) {
          setLiveJobs(res.jobs);
          setJobFeedMode('live');
          const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          setLastScanLabel(`Live search "${res.query}" · ${time}`);
          logActivity(
            `Found ${res.jobs.length} live jobs`,
            `Matched against your resume skills (${skillsToUse.slice(0, 3).join(', ') || res.query})`,
            'discovery'
          );
          showToast(`Found ${res.jobs.length} live jobs matching your resume`);
        } else {
          setJobSearchError(`No live listings returned for "${queryToUse}". Try a broader role or skill keyword.`);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Live job search failed.';
        setJobSearchError(msg);
        showToast('Could not reach live job boards — showing existing catalog');
      } finally {
        setIsSearchingJobs(false);
      }
    },
    [profile.coreSkills, profile.targetRoles, milestones, filters.searchQuery, logActivity, showToast]
  );

  const fetchAtsBoardJobs = useCallback(
    async (provider: AtsProvider, boardSlug: string, query?: string): Promise<number> => {
      setIsSearchingJobs(true);
      setJobSearchError(null);
      try {
        const res = await fetchAuthorizedAtsBoard({ provider, boardSlug, query });
        if (res.jobs.length > 0) {
          setLiveJobs((prev) => {
            const ids = new Set(res.jobs.map((j) => j.id));
            return [...res.jobs, ...prev.filter((p) => !ids.has(p.id))].slice(0, 60);
          });
          setJobFeedMode('live');
          const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          setLastScanLabel(`ATS ${provider}:${boardSlug} · ${time}`);
          logActivity(
            `Synced ${res.jobs.length} direct ${provider} jobs`,
            `Connected public board "${boardSlug}"`,
            'discovery'
          );
          showToast(`Imported ${res.jobs.length} direct roles from ${boardSlug}`);
          return res.jobs.length;
        }
        setJobSearchError(`No matching open roles found on ${provider}:${boardSlug}.`);
        return 0;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to fetch ATS board.';
        setJobSearchError(msg);
        showToast(msg);
        return 0;
      } finally {
        setIsSearchingJobs(false);
      }
    },
    [logActivity, showToast]
  );

  const runManualDiscovery = useCallback(() => {
    void searchLiveJobsForResume();
  }, [searchLiveJobsForResume]);

  const toggleConnectedPlatform = useCallback((id: LivePlatformId) => {
    setConnectedPlatforms((prev) => {
      if (prev.includes(id)) {
        if (prev.length === 1) return prev; // Keep at least one enabled
        return prev.filter((p) => p !== id);
      }
      return [...prev, id];
    });
  }, []);

  const addWatchlistBoard = useCallback(
    (provider: AtsProvider, slug: string, label?: string) => {
      const clean = slug.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
      if (!clean) return;
      setSavedWatchlist((prev) => {
        if (prev.some((b) => b.provider === provider && b.slug === clean)) return prev;
        return [
          ...prev,
          {
            id: `w-${provider}-${clean}-${Date.now()}`,
            provider,
            slug: clean,
            label: label?.trim() || clean.charAt(0).toUpperCase() + clean.slice(1),
          },
        ];
      });
      showToast(`Added ${label?.trim() || clean} (${provider}) to watchlist`);
    },
    [showToast]
  );

  const removeWatchlistBoard = useCallback((id: string) => {
    setSavedWatchlist((prev) => prev.filter((b) => b.id !== id));
  }, []);

  const scanAllConnectedPlatforms = useCallback(
    async (customQuery?: string) => {
      const skillsToUse = profile.coreSkills.slice(0, 10);
      const roleHint = profile.targetRoles?.[0] || milestones[milestones.length - 1]?.role || '';
      const queryToUse =
        customQuery?.trim() ||
        filters.searchQuery.trim() ||
        skillsToUse.slice(0, 2).join(' ') ||
        roleHint ||
        'software engineer';

      setIsSearchingJobs(true);
      setJobSearchError(null);
      setJobWarnings([]);
      setLastJobQuery(queryToUse);

      try {
        const res = await scanMultiplePlatforms({
          query: queryToUse,
          skills: skillsToUse,
          platforms: connectedPlatforms,
          watchlistBoards: savedWatchlist.map((b) => ({
            provider: b.provider,
            slug: b.slug,
            label: b.label,
          })),
          limit: 40,
        });
        setJobWarnings(res.warnings || []);
        if (res.jobs.length > 0) {
          setLiveJobs(res.jobs);
          setJobFeedMode('live');
          const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          setLastScanLabel(`Multi-scan (${res.sourcesQueried.length} boards) · ${time}`);
          logActivity(
            `Scanned ${res.sourcesQueried.length} platforms · ${res.jobs.length} jobs`,
            `Query: "${queryToUse}"`,
            'discovery'
          );
          showToast(`Found ${res.jobs.length} jobs across ${res.sourcesQueried.length} connected boards`);
        } else {
          setJobSearchError(`No jobs returned across connected platforms for "${queryToUse}".`);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Multi-platform scan failed.';
        setJobSearchError(msg);
        showToast(msg);
      } finally {
        setIsSearchingJobs(false);
      }
    },
    [profile.coreSkills, profile.targetRoles, milestones, filters.searchQuery, connectedPlatforms, savedWatchlist, logActivity, showToast]
  );

  const saveResumeTrack = useCallback(
    (track: ResumeTrack) => {
      setResumeTracks((prev) => {
        const exists = prev.some((t) => t.id === track.id);
        return exists ? prev.map((t) => (t.id === track.id ? track : t)) : [track, ...prev];
      });
      setActiveTrackId(track.id);
      if (cloudUid) {
        void saveResumeTrackToCloud(cloudUid, track).catch((err) =>
          console.error('Cloud resume track save failed:', err)
        );
      }
      showToast(`Saved resume track "${track.label}"`);
    },
    [cloudUid, showToast]
  );

  const switchResumeTrack = useCallback(
    (id: string) => {
      const target = resumeTracks.find((t) => t.id === id);
      if (!target) return;
      setActiveTrackId(id);
      setProfile((prev) => ({
        ...prev,
        headline: target.targetRole || prev.headline,
        summary: target.summary || prev.summary,
        coreSkills: target.highlightedSkills.length > 0 ? target.highlightedSkills : prev.coreSkills,
      }));
      showToast(`Switched active track to "${target.label}"`);
    },
    [resumeTracks, showToast]
  );

  const deleteResumeTrack = useCallback(
    (id: string) => {
      setResumeTracks((prev) => prev.filter((t) => t.id !== id));
      if (activeTrackId === id) setActiveTrackId(null);
      if (cloudUid) {
        void deleteResumeTrackFromCloud(cloudUid, id).catch((err) =>
          console.error('Cloud resume track delete failed:', err)
        );
      }
      showToast('Deleted resume track');
    },
    [cloudUid, activeTrackId, showToast]
  );

  const importExternalJobFromText = useCallback(
    (params: {
      company: string;
      role: string;
      location: string;
      applyUrl?: string;
      jdText: string;
    }): ApplicationRecord | null => {
      const company = params.company.trim() || 'External Employer';
      const role = params.role.trim() || 'Open Role';
      const location = params.location.trim() || 'Remote / Hybrid';
      const safeUrl =
        params.applyUrl && /^https?:\/\//i.test(params.applyUrl.trim())
          ? params.applyUrl.trim()
          : undefined;
      const jdLower = params.jdText.toLowerCase();
      const detectedSkills = Array.from(
        new Set(
          [
            ...profile.coreSkills,
            'React', 'TypeScript', 'JavaScript', 'Node.js', 'Python', 'Go', 'Java', 'AWS',
            'Docker', 'Kubernetes', 'SQL', 'PostgreSQL', 'GraphQL', 'Next.js', 'System Design',
            'Tailwind', 'Redis', 'CI/CD', 'REST',
          ].filter((s) => jdLower.includes(s.toLowerCase()))
        )
      ).slice(0, 10);

      const newJob: MatchedJob = {
        id: `ext-${Date.now()}`,
        company,
        monogram: company.replace(/[^a-zA-Z0-9]/g, '').slice(0, 2).toUpperCase() || 'EX',
        accentColor: '#36E0D0',
        role,
        level: /senior|sr\.?/i.test(role) ? 'Senior' : /lead|staff/i.test(role) ? 'Lead' : 'Mid-Level',
        employmentType: 'Full-time',
        workMode: /remote/i.test(location + ' ' + params.jdText)
          ? 'Remote'
          : /hybrid/i.test(location + ' ' + params.jdText)
            ? 'Hybrid'
            : 'Onsite',
        country: /india|bengaluru|bangalore|mumbai|hyderabad|pune|delhi|noida|gurgaon/i.test(location)
          ? 'India'
          : 'International',
        state: '',
        city: location,
        location,
        salaryMin: 0,
        salaryMax: 0,
        salaryDisclosed: false,
        minYearsExp: 2,
        channel: 'Direct Employer Portal',
        applyUrl: safeUrl,
        source: 'preview',
        isLive: true,
        requiresVerification: false,
        postedLabel: 'Imported just now',
        postedDaysAgo: 0,
        recruiterName: `${company} Hiring Team`,
        recruiterEmail: '',
        requiredSkills: detectedSkills.length > 0 ? detectedSkills : profile.coreSkills.slice(0, 5),
        preferredSkills: [],
        jdSummary: params.jdText.trim().slice(0, 1200) || `${role} at ${company}`,
        highlights: ['Imported manually from external job board'],
        screeningQuestions: [
          {
            question: `Why are you a strong fit for ${role} at ${company}?`,
            answer: `My background with ${(detectedSkills.slice(0, 3).join(', ') || profile.coreSkills.slice(0, 3).join(', '))} aligns directly with this role.`,
          },
        ],
      };

      const match = computeJobMatch(newJob, milestones, profile, filters, matchWeights);
      const email = draftRecruiterEmail(newJob, profile, milestones, match);
      const today = new Date().toISOString().slice(0, 10);

      setLiveJobs((prev) => [newJob, ...prev].slice(0, 60));
      setJobFeedMode('live');

      const rec: ApplicationRecord = {
        id: `app-${Date.now()}`,
        jobId: newJob.id,
        company: newJob.company,
        monogram: newJob.monogram,
        accentColor: newJob.accentColor,
        role: newJob.role,
        level: newJob.level,
        workMode: newJob.workMode,
        location: newJob.location,
        salaryMin: 0,
        salaryMax: 0,
        matchScore: match.total,
        channel: newJob.channel,
        approvalStatus: 'Pending review',
        stage: 'Applied',
        versionNumber: 1,
        approvedVersion: null,
        appliedAt: null,
        updatedAt: today,
        resumeVersion: `${company.replace(/\s+/g, '')}_v1`,
        tailoredSummary: profile.summary,
        coverLetter: email.body,
        formResponses: newJob.screeningQuestions.map((q) => ({ ...q })),
        emailSubject: email.subject,
        emailBody: email.body,
        applyUrl: safeUrl,
        source: 'preview',
        downloadedPackAt: null,
        syncedToGraph: false,
      };
      setApplications((prev) => [rec, ...prev]);
      setSelectedApplicationId(rec.id);
      setActiveTab('apply-bot');
      logActivity(`Imported external JD: ${company}`, `${role} sent straight to Apply Bot`, 'discovery');
      showToast(`Imported ${company} — ${role} into Apply Bot`);
      return rec;
    },
    [profile, milestones, filters, matchWeights, logActivity, showToast]
  );

  const launchRealityCheckForJobs = useCallback((jobIds: string[]) => {
    setRealityTargetJobIds(jobIds.slice(0, 3));
    setActiveTab('ai-tools');
  }, []);

  const addCaseStudy = useCallback(
    (study: PortfolioCaseStudy) => {
      setPortfolioCaseStudies((prev) => [study, ...prev]);
      if (cloudUid) {
        void saveCaseStudyToCloud(cloudUid, study).catch((err) =>
          console.error('Cloud case study save failed:', err)
        );
      }
      logActivity('Added portfolio case study', study.title, 'resume');
      showToast('Case study added to Portfolio Builder');
    },
    [cloudUid, logActivity, showToast]
  );

  const removeCaseStudy = useCallback(
    (id: string) => {
      setPortfolioCaseStudies((prev) => prev.filter((c) => c.id !== id));
      if (cloudUid) {
        void deleteCaseStudyFromCloud(cloudUid, id).catch((err) =>
          console.error('Cloud case study delete failed:', err)
        );
      }
    },
    [cloudUid]
  );

  const reorderCaseStudies = useCallback((fromIndex: number, toIndex: number) => {
    setPortfolioCaseStudies((prev) => {
      if (fromIndex < 0 || toIndex < 0 || fromIndex >= prev.length || toIndex >= prev.length || fromIndex === toIndex) {
        return prev;
      }
      const next = [...prev];
      const [item] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, item);
      return next;
    });
  }, []);

  const saveEducation = useCallback(
    (item: EducationItem, isNew: boolean) => {
      setEducation((prev) => (isNew ? [...prev, item] : prev.map((e) => (e.id === item.id ? item : e))));
      showToast(isNew ? `Added ${item.institution}` : `Updated ${item.institution}`);
    },
    [showToast]
  );

  const deleteEducation = useCallback(
    (id: string) => {
      setEducation((prev) => prev.filter((e) => e.id !== id));
      showToast('Removed education entry');
    },
    [showToast]
  );

  const reorderEducation = useCallback((fromIndex: number, toIndex: number) => {
    setEducation((prev) => {
      if (fromIndex < 0 || toIndex < 0 || fromIndex >= prev.length || toIndex >= prev.length || fromIndex === toIndex) {
        return prev;
      }
      const next = [...prev];
      const [item] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, item);
      return next;
    });
  }, []);

  // Explicitly strips ALL private salary/CTC fields before writing public portfolio snapshot
  const publishPublicPortfolio = useCallback(
    (params: {
      slug: string;
      theme: PortfolioTheme;
      allowAiTwin: boolean;
      openToRoles: string[];
    }): PublicPortfolio => {
      const cleanSlug =
        params.slug
          .toLowerCase()
          .replace(/[^a-z0-9-]+/g, '-')
          .replace(/^-+|-+$/g, '') || 'candidate';

      const publicPortfolio: PublicPortfolio = {
        slug: cleanSlug,
        publishedAt: new Date().toISOString(),
        theme: params.theme,
        fullName: profile.fullName,
        headline: profile.headline,
        location: profile.location,
        summary: profile.summary,
        skills: [...profile.coreSkills],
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
            skills: [...m.skills],
            responsibilities: [...m.responsibilities],
            projects: [...m.projects],
          })),
        caseStudies: portfolioCaseStudies,
        education: [...education],
        openToRoles: params.openToRoles,
        portfolioUrl: profile.portfolioUrl,
        allowAiTwin: params.allowAiTwin,
      };

      const existing = safeRead<Record<string, PublicPortfolio>>(PUBLIC_PORTFOLIOS_KEY, {});
      safeWrite(PUBLIC_PORTFOLIOS_KEY, { ...existing, [cleanSlug]: publicPortfolio });
      setPublishedPortfolioSlug(cleanSlug);
      if (cloudUid) {
        void publishPublicPortfolioToCloud(cloudUid, publicPortfolio)
          .then(() => {
            showToast(`3D Portfolio live globally at /u/${cleanSlug} (salaries stripped)`);
          })
          .catch((err) => {
            console.error('Cloud portfolio publish failed:', err);
            showToast(`Saved locally at /u/${cleanSlug} — cloud publish failed`);
          });
      } else {
        showToast(`Preview saved at /u/${cleanSlug} — connect Google for shareable link`);
      }
      logActivity(
        `Published portfolio /u/${cleanSlug}`,
        'Private salary/CTC fields permanently stripped',
        'security'
      );
      return publicPortfolio;
    },
    [cloudUid, profile, milestones, education, portfolioCaseStudies, logActivity, showToast]
  );

  const updateProfile = useCallback((patch: Partial<ResumeProfile>) => {
    setProfile((prev) => ({ ...prev, ...patch }));
  }, []);

  const saveMilestone = useCallback(
    (milestone: CareerMilestone, isNew: boolean) => {
      setMilestones((prev) => {
        let next = isNew
          ? [...prev, milestone].sort((a, b) => a.startDate.localeCompare(b.startDate))
          : prev.map((m) => (m.id === milestone.id ? milestone : m));

        if (milestone.isCurrent) {
          next = next.map((m) =>
            m.id === milestone.id
              ? m
              : { ...m, isCurrent: false, endDate: m.endDate || milestone.startDate }
          );
        }
        const idx = next.findIndex((m) => m.id === milestone.id);
        if (idx >= 0) setSelectedMilestoneIndex(idx);
        return next;
      });
      setIsSampleData(false);
      if (cloudUid) {
        void saveMilestoneToCloud(cloudUid, milestone).catch((err) =>
          console.error('Cloud milestone save failed:', err)
        );
      }
      logActivity(
        isNew ? `Added ${milestone.company}` : `Updated ${milestone.company}`,
        `${milestone.role} synced with Career Journey Graph`,
        'graph'
      );
      showToast(isNew ? `Added ${milestone.company}` : `Updated ${milestone.company}`);
    },
    [cloudUid, logActivity, showToast]
  );

  const deleteMilestone = useCallback(
    (id: string) => {
      const snapshot = milestones;
      const target = milestones.find((m) => m.id === id);
      if (!target) return;
      setMilestones((prev) => prev.filter((m) => m.id !== id));
      if (cloudUid) {
        void deleteMilestoneFromCloud(cloudUid, id).catch((err) =>
          console.error('Cloud milestone delete failed:', err)
        );
      }
      logActivity(`Removed ${target.company}`, 'Deleted milestone from career history', 'graph');
      showToast(`Removed ${target.company}`, () => setMilestones(snapshot));
    },
    [cloudUid, milestones, logActivity, showToast]
  );

  const moveMilestone = useCallback((index: number, direction: -1 | 1) => {
    setMilestones((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      setSelectedMilestoneIndex(target);
      return next;
    });
  }, []);

  const reorderMilestones = useCallback((fromIndex: number, toIndex: number) => {
    setMilestones((prev) => {
      if (fromIndex < 0 || toIndex < 0 || fromIndex >= prev.length || toIndex >= prev.length || fromIndex === toIndex) {
        return prev;
      }
      const next = [...prev];
      const [item] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, item);
      setSelectedMilestoneIndex(toIndex);
      return next;
    });
  }, []);

  const markCurrentMilestone = useCallback(
    (id: string) => {
      setMilestones((prev) =>
        prev.map((m) =>
          m.id === id ? { ...m, isCurrent: true, endDate: null } : { ...m, isCurrent: false }
        )
      );
      showToast('Updated current role');
    },
    [showToast]
  );

  const applyParsedResume = useCallback(
    (result: ParsedResumeResult, autoSearchLive = true) => {
      if (result.milestones.length > 0) {
        setMilestones(result.milestones);
        setSelectedMilestoneIndex(Math.max(0, result.milestones.length - 1));
        if (cloudUid) {
          result.milestones.slice(0, 15).forEach((m) => {
            void saveMilestoneToCloud(cloudUid, m).catch((err) =>
              console.error('Cloud parsed milestone save failed:', err)
            );
          });
        }
      }
      const mergedSkills =
        result.extractedSkills.length > 0 ? result.extractedSkills : profile.coreSkills;
      setProfile((prev) => ({
        ...prev,
        ...result.profilePatch,
        coreSkills: mergedSkills,
        githubUrl: result.profilePatch.githubUrl || prev.githubUrl,
        linkedinUrl: result.profilePatch.linkedinUrl || prev.linkedinUrl,
        certifications:
          result.profilePatch.certifications && result.profilePatch.certifications.length > 0
            ? result.profilePatch.certifications
            : prev.certifications,
        languages:
          result.profilePatch.languages && result.profilePatch.languages.length > 0
            ? result.profilePatch.languages
            : prev.languages,
        autoFillVault: {
          ...prev.autoFillVault,
          ...result.profilePatch.autoFillVault,
        },
      }));
      if (result.draftAudit) {
        setDraftResumeAudit(result.draftAudit);
      }
      if (result.extractedText) {
        setLastExtractedResumeText(result.extractedText.slice(0, 24_000));
      }
      setIsSampleData(false);
      setImportModalOpen(false);
      logActivity(
        'Resume parsed & profile updated',
        `${result.milestones.length} work milestones · ${mergedSkills.length} skills extracted from ${result.sourceLabel}${result.draftAudit ? ` · Draft Audit ${result.draftAudit.scoreBefore}→${result.draftAudit.scoreAfter}` : ''}`,
        'resume'
      );
      showToast(
        result.draftAudit
          ? `Resume loaded — Draft Audit (${result.draftAudit.scoreBefore}→${result.draftAudit.scoreAfter}) saved automatically!`
          : `Resume loaded from ${result.sourceLabel}`
      );

      if (autoSearchLive) {
        setActiveTab('jobs');
        const q = result.profilePatch.targetRoles?.[0] || mergedSkills.slice(0, 2).join(' ') || '';
        void searchLiveJobsForResume(q, mergedSkills);
      } else {
        setActiveTab('home');
      }
    },
    [cloudUid, profile.coreSkills, logActivity, showToast, searchLiveJobsForResume]
  );

  const restoreDefaults = useCallback(() => {
    const prevM = milestones;
    setMilestones(DEFAULT_MILESTONES);
    setProfile(DEFAULT_PROFILE);
    setApplications(DEFAULT_APPLICATIONS);
    setActivityFeed(DEFAULT_ACTIVITY);
    setNotifications(DEFAULT_NOTIFICATIONS);
    setMatchWeights(DEFAULT_MATCH_WEIGHTS);
    setFilters(DEFAULT_FILTERS);
    setJobFeedMode('preview');
    setIsSampleData(true);
    setSelectedMilestoneIndex(DEFAULT_MILESTONES.length - 1);
    setSelectedApplicationId(DEFAULT_APPLICATIONS[0]?.id ?? null);
    setManageHistoryOpen(false);
    showToast('Restored sample preview data', () => setMilestones(prevM));
  }, [milestones, showToast]);

  const clearAllData = useCallback(() => {
    [...Object.values(STORAGE_KEYS), LIVE_JOBS_KEY, DRAFT_AUDIT_KEY, DRAFT_TEXT_KEY].forEach((k) => {
      try {
        window.localStorage.removeItem(k);
      } catch {
        // Ignore
      }
    });
    setDraftResumeAudit(null);
    setLastExtractedResumeText('');
    setMilestones([]);
    setApplications([]);
    setLiveJobs([]);
    setJobFeedMode('preview');
    setSavedJobIds([]);
    setSkippedJobIds([]);
    setTailoredResumes({});
    setActivityFeed([
      {
        id: `act-reset-${Date.now()}`,
        timestamp: 'Just now',
        title: 'Local data cleared',
        detail: 'All stored milestones, applications, and preferences were removed.',
        category: 'system',
      },
    ]);
    setIsSampleData(false);
    setSelectedApplicationId(null);
    showToast('All local data cleared');
  }, [showToast]);

  const toggleSaveJob = useCallback(
    (jobId: string) => {
      setSavedJobIds((prev) => {
        const exists = prev.includes(jobId);
        showToast(exists ? 'Removed from saved roles' : 'Saved role');
        return exists ? prev.filter((id) => id !== jobId) : [...prev, jobId];
      });
    },
    [showToast]
  );

  const skipJob = useCallback((jobId: string) => {
    setSkippedJobIds((prev) => (prev.includes(jobId) ? prev : [...prev, jobId]));
  }, []);

  const resetSkippedJobs = useCallback(() => setSkippedJobIds([]), []);

  const getOrCreateTailoredResume = useCallback(
    (jobId: string): TailoredResume | null => {
      if (tailoredResumes[jobId]) return tailoredResumes[jobId];
      const found = scoredJobs.find((s) => s.job.id === jobId);
      if (found) {
        return buildTailoredResume(found.job, milestones, profile, found.match);
      }
      const rawJob = jobs.find((j) => j.id === jobId);
      if (!rawJob) return null;
      const match = computeJobMatch(rawJob, milestones, profile, filters, matchWeights);
      return buildTailoredResume(rawJob, milestones, profile, match);
    },
    [tailoredResumes, scoredJobs, jobs, milestones, profile, filters, matchWeights]
  );

  const updateTailoredResume = useCallback(
    (jobId: string, patch: Partial<TailoredResume>) => {
      const base = getOrCreateTailoredResume(jobId);
      if (!base) return;
      setTailoredResumes((prev) => ({
        ...prev,
        [jobId]: { ...base, ...patch, updatedAt: new Date().toISOString() },
      }));
    },
    [getOrCreateTailoredResume]
  );

  const prepareApplicationForJob = useCallback(
    (jobId: string): ApplicationRecord | null => {
      const existing = applications.find((a) => a.jobId === jobId);
      if (existing) {
        setSelectedApplicationId(existing.id);
        return existing;
      }
      const scored = scoredJobs.find((s) => s.job.id === jobId);
      if (!scored) return null;
      const resume = getOrCreateTailoredResume(jobId);
      const email = draftRecruiterEmail(scored.job, profile, milestones, scored.match);
      const today = new Date().toISOString().slice(0, 10);

      const rec: ApplicationRecord = {
        id: `app-${Date.now()}`,
        jobId: scored.job.id,
        company: scored.job.company,
        monogram: scored.job.monogram,
        accentColor: scored.job.accentColor,
        role: scored.job.role,
        level: scored.job.level,
        workMode: scored.job.workMode,
        location: scored.job.location,
        salaryMin: scored.job.salaryMin,
        salaryMax: scored.job.salaryMax,
        matchScore: scored.match.total,
        channel: scored.job.channel,
        approvalStatus: 'Pending review',
        stage: 'Applied',
        versionNumber: 1,
        approvedVersion: null,
        appliedAt: null,
        updatedAt: today,
        resumeVersion: resume?.versionLabel ?? `${scored.job.company}_v1`,
        tailoredSummary: resume?.summary ?? profile.summary,
        coverLetter: email.body,
        formResponses: scored.job.screeningQuestions.map((q) => ({ ...q })),
        emailSubject: email.subject,
        emailBody: email.body,
        applyUrl: scored.job.applyUrl,
        source: scored.job.source,
        downloadedPackAt: null,
        syncedToGraph: false,
      };
      setApplications((prev) => [rec, ...prev]);
      setSelectedApplicationId(rec.id);
      if (cloudUid) {
        void saveApplicationToCloud(cloudUid, rec).catch((err) =>
          console.error('Cloud application save failed:', err)
        );
      }
      logActivity(
        `Prepared ${scored.job.company} in Apply Bot`,
        `${scored.match.total}% fit · review preview and apply in one button`,
        'approval'
      );
      return rec;
    },
    [cloudUid, applications, scoredJobs, getOrCreateTailoredResume, profile, milestones, logActivity]
  );

  // Explicit Web Crypto SHA-256 version-locked approval
  const approveApplication = useCallback(
    async (appId: string) => {
      const target = applications.find((a) => a.id === appId);
      if (!target) return;
      const hash = await computeSha256Hex(
        buildApplicationHashInput({
          company: target.company,
          role: target.role,
          versionNumber: target.versionNumber,
          tailoredSummary: target.tailoredSummary,
          coverLetter: target.coverLetter,
          emailSubject: target.emailSubject,
          formResponses: target.formResponses,
        })
      );
      const today = new Date().toISOString().slice(0, 10);
      setApplications((prev) =>
        prev.map((a) =>
          a.id === appId
            ? {
                ...a,
                approvalStatus: 'Approved',
                approvedVersion: a.versionNumber,
                sha256Hash: hash,
                approvalRevokedReason: undefined,
                pausedVerificationReason: null,
                updatedAt: today,
              }
            : a
        )
      );
      logActivity(
        `SHA-256 locked ${target.company} (v${target.versionNumber})`,
        `Hash ${hash.slice(0, 8)}… approved for export`,
        'security'
      );
      showToast(`${target.company} v${target.versionNumber} locked (SHA-256)`);
    },
    [applications, logActivity, showToast]
  );

  const pauseApplicationForVerification = useCallback(
    (appId: string, reason: 'Email OTP' | 'CAPTCHA Check') => {
      const target = applications.find((a) => a.id === appId);
      if (!target) return;
      setApplications((prev) =>
        prev.map((a) =>
          a.id === appId
            ? {
                ...a,
                approvalStatus: 'Paused Verification',
                pausedVerificationReason: reason,
                updatedAt: new Date().toISOString().slice(0, 10),
              }
            : a
        )
      );
      logActivity(`Paused ${target.company} for ${reason}`, 'User verification required before proceeding', 'security');
      showToast(`Paused ${target.company} — complete ${reason} to resume`);
    },
    [applications, logActivity, showToast]
  );

  const resumeApplicationAfterVerification = useCallback(
    (appId: string) => {
      const target = applications.find((a) => a.id === appId);
      if (!target) return;
      setApplications((prev) =>
        prev.map((a) =>
          a.id === appId
            ? {
                ...a,
                approvalStatus: a.approvedVersion === a.versionNumber ? 'Approved' : 'Pending review',
                pausedVerificationReason: null,
                updatedAt: new Date().toISOString().slice(0, 10),
              }
            : a
        )
      );
      logActivity(`Resumed ${target.company}`, 'Verification confirmed by candidate', 'approval');
      showToast(`${target.company} resumed`);
    },
    [applications, logActivity, showToast]
  );

  const updateApplicationMeta = useCallback(
    (
      appId: string,
      patch: Partial<
        Pick<ApplicationRecord, 'recruiterName' | 'recruiterEmail' | 'recruiterNotes' | 'followUpDate'>
      >
    ) => {
      setApplications((prev) =>
        prev.map((a) =>
          a.id === appId ? { ...a, ...patch, updatedAt: new Date().toISOString().slice(0, 10) } : a
        )
      );
    },
    []
  );

  // Real Gemini tailoring for an application inside Apply Bot
  const tailorApplicationWithAI = useCallback(
    async (appId: string) => {
      const targetApp = applications.find((a) => a.id === appId);
      if (!targetApp) return;
      const foundJob =
        liveJobs.find((j) => j.id === targetApp.jobId) ??
        SAMPLE_MATCHED_JOBS.find((j) => j.id === targetApp.jobId) ?? {
          id: targetApp.jobId,
          company: targetApp.company,
          monogram: targetApp.monogram,
          accentColor: targetApp.accentColor,
          role: targetApp.role,
          level: targetApp.level,
          employmentType: 'Full-time' as const,
          workMode: targetApp.workMode,
          country: 'International',
          state: '',
          city: '',
          location: targetApp.location,
          salaryMin: targetApp.salaryMin,
          salaryMax: targetApp.salaryMax,
          minYearsExp: 2,
          channel: targetApp.channel,
          requiresVerification: false,
          postedLabel: '',
          postedDaysAgo: 0,
          recruiterName: `${targetApp.company} Hiring Team`,
          recruiterEmail: '',
          requiredSkills: profile.coreSkills.slice(0, 5),
          preferredSkills: [],
          jdSummary: targetApp.tailoredSummary,
          highlights: [],
          screeningQuestions: targetApp.formResponses,
        };

      setAiTailoringAppId(appId);
      try {
        const res = await tailorApplicationViaServer({
          job: foundJob,
          profile,
          milestones,
        });
        const wasApproved = targetApp.approvalStatus === 'Approved';
        const nextVersion = wasApproved ? targetApp.versionNumber + 1 : targetApp.versionNumber;
        const today = new Date().toISOString().slice(0, 10);
        setApplications((prev) =>
          prev.map((a) => {
            if (a.id !== appId) return a;
            const nextResponses =
              a.formResponses.length > 0 && res.screeningAnswer
                ? a.formResponses.map((r, i) => (i === 0 ? { ...r, answer: res.screeningAnswer } : r))
                : a.formResponses;
            return {
              ...a,
              tailoredSummary: res.tailoredSummary || a.tailoredSummary,
              coverLetter: res.coverLetter || a.coverLetter,
              emailSubject: res.emailSubject || a.emailSubject,
              emailBody: res.coverLetter || a.emailBody,
              formResponses: nextResponses,
              versionNumber: nextVersion,
              approvedVersion: wasApproved ? null : a.approvedVersion,
              sha256Hash: wasApproved ? null : a.sha256Hash,
              approvalStatus: wasApproved ? 'Pending review' : a.approvalStatus,
              approvalRevokedReason: wasApproved
                ? `Re-tailored by Gemini AI (v${nextVersion}) — please re-approve before sending.`
                : a.approvalRevokedReason,
              updatedAt: today,
            };
          })
        );
        logActivity(
          `AI tailored ${targetApp.company} pack`,
          `Updated summary & cover letter using Gemini (v${nextVersion})`,
          'resume'
        );
        showToast(`Gemini tailored ${targetApp.company} resume & cover letter`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'AI tailoring unavailable.';
        showToast(msg);
      } finally {
        setAiTailoringAppId(null);
      }
    },
    [applications, liveJobs, profile, milestones, logActivity, showToast]
  );

  // Editing an APPROVED application immediately revokes approval and increments version!
  const editApplicationContent = useCallback(
    (
      appId: string,
      patch: Partial<
        Pick<
          ApplicationRecord,
          'tailoredSummary' | 'coverLetter' | 'formResponses' | 'emailSubject' | 'emailBody'
        >
      >
    ) => {
      const target = applications.find((a) => a.id === appId);
      if (!target) return;
      const wasApproved = target.approvalStatus === 'Approved';
      const nextVersion = wasApproved ? target.versionNumber + 1 : target.versionNumber;
      const today = new Date().toISOString().slice(0, 10);

      setApplications((prev) =>
        prev.map((a) =>
          a.id === appId
            ? {
                ...a,
                ...patch,
                versionNumber: nextVersion,
                approvedVersion: wasApproved ? null : a.approvedVersion,
                sha256Hash: wasApproved ? null : a.sha256Hash,
                approvalStatus: wasApproved ? 'Pending review' : a.approvalStatus,
                approvalRevokedReason: wasApproved
                  ? `Edited after v${a.versionNumber} approval — re-approval required before submitting.`
                  : a.approvalRevokedReason,
                updatedAt: today,
              }
            : a
        )
      );

      if (wasApproved) {
        logActivity(
          `Approval revoked for ${target.company}`,
          `Edited content created v${nextVersion} · requires fresh approval`,
          'approval'
        );
        showToast(`Edit detected — approval revoked (now v${nextVersion})`);
      }
    },
    [applications, logActivity, showToast]
  );

  // Approve & compute SHA-256 lock WITHOUT triggering an unwanted automatic file download
  const oneButtonApproveAndPack = useCallback(
    async (appId: string): Promise<ApplicationRecord | null> => {
      const target = applications.find((a) => a.id === appId);
      if (!target) return null;
      const nowIso = new Date().toISOString();
      const today = nowIso.slice(0, 10);
      const receiptHash =
        target.sha256Hash ||
        (await computeSha256Hex(buildApplicationHashInput(target)));
      const nextStatus: ApprovalStatus = target.approvalStatus === 'Applied' ? 'Applied' : 'Approved';
      const tempRecord: ApplicationRecord = {
        ...target,
        approvalStatus: nextStatus,
        approvedVersion: target.versionNumber,
        approvalRevokedReason: undefined,
        pausedVerificationReason: null,
        updatedAt: today,
        stage: target.stage || 'Applied',
      };
      const receipt: AuditReceipt = {
        receiptId: `RCPT-${Date.now().toString(36).toUpperCase()}`,
        applicationId: target.id,
        company: target.company,
        role: target.role,
        versionNumber: target.versionNumber,
        sha256Hash: receiptHash,
        approvedAt: nowIso,
        exportedAt: target.downloadedPackAt ?? nowIso,
        channel: target.channel,
        fileName: `${target.company.replace(/[^a-z0-9]+/gi, '_')}_v${target.versionNumber}.txt`,
        note: 'Draft verified & locked. Use Download Resume Copy anytime if you want a local file.',
      };
      const updatedRecord: ApplicationRecord = {
        ...tempRecord,
        sha256Hash: receiptHash,
        auditReceipt: receipt,
      };
      setApplications((prev) => prev.map((a) => (a.id === appId ? updatedRecord : a)));
      if (cloudUid) {
        void saveApplicationToCloud(cloudUid, updatedRecord).catch((err) =>
          console.error('Cloud receipt save failed:', err)
        );
      }
      logActivity(
        `Locked draft for ${target.company}`,
        `v${target.versionNumber} verified · ready to send`,
        'security'
      );
      showToast(`${target.company} draft locked & ready. Open the portal and click Send when submitted.`);
      return updatedRecord;
    },
    [cloudUid, applications, logActivity, showToast]
  );

  // Manual-only download when the user explicitly requests a copy
  const downloadApplicationPack = useCallback(
    (appId: string) => {
      const target = applications.find((a) => a.id === appId);
      if (!target) return;
      const nowIso = new Date().toISOString();
      const fileName = downloadTailoredResumePack(target, profile, milestones);
      const updated: ApplicationRecord = {
        ...target,
        downloadedPackAt: nowIso,
        updatedAt: nowIso.slice(0, 10),
      };
      setApplications((prev) => prev.map((a) => (a.id === appId ? updated : a)));
      if (cloudUid) {
        void saveApplicationToCloud(cloudUid, updated).catch((err) =>
          console.error('Cloud download timestamp save failed:', err)
        );
      }
      showToast(`Downloaded ${fileName}`);
    },
    [applications, profile, milestones, cloudUid, showToast]
  );

  // Explicit user confirmation after submitting — launches paper-plane rocket animation!
  const confirmApplicationSubmitted = useCallback(
    (appId: string) => {
      const target = applications.find((a) => a.id === appId);
      if (!target) return;
      const today = new Date().toISOString().slice(0, 10);
      const updated: ApplicationRecord = {
        ...target,
        approvalStatus: 'Applied',
        approvedVersion: target.approvedVersion ?? target.versionNumber,
        appliedAt: target.appliedAt ?? today,
        updatedAt: today,
        stage: target.stage || 'Applied',
      };
      setApplications((prev) => prev.map((a) => (a.id === appId ? updated : a)));
      if (cloudUid) {
        void saveApplicationToCloud(cloudUid, updated).catch((err) =>
          console.error('Cloud confirm submit save failed:', err)
        );
      }
      logActivity(
        `Sent application to ${target.company}`,
        `v${updated.versionNumber} marked Applied in tracker`,
        'approval'
      );
      triggerMotion({
        type: 'rocket',
        company: target.company,
        role: target.role,
        headline: `Sent to ${target.company}!`,
      });
    },
    [cloudUid, applications, logActivity, triggerMotion]
  );

  const submitApprovedApplication = useCallback(
    (appId: string) => {
      void oneButtonApproveAndPack(appId);
    },
    [oneButtonApproveAndPack]
  );

  const setApplicationApprovalStatus = useCallback(
    (appId: string, status: ApprovalStatus) => {
      const target = applications.find((a) => a.id === appId);
      if (!target) return;
      const today = new Date().toISOString().slice(0, 10);
      setApplications((prev) =>
        prev.map((a) => {
          if (a.id !== appId) return a;
          const updated: ApplicationRecord = {
            ...a,
            approvalStatus: status,
            approvedVersion: status === 'Approved' ? a.versionNumber : status === 'Applied' ? a.approvedVersion : null,
            appliedAt: status === 'Applied' ? a.appliedAt ?? today : a.appliedAt,
            closedAt: status === 'Applied' || status === 'Approved' ? undefined : a.closedAt ?? new Date().toISOString(),
            archivedAt: status === 'Applied' || status === 'Approved' ? undefined : a.archivedAt,
            updatedAt: today,
          };
          if (cloudUid) {
            void saveApplicationToCloud(cloudUid, updated).catch((err) =>
              console.error('Cloud status update failed:', err)
            );
          }
          return updated;
        })
      );
      logActivity(`${target.company} marked ${status}`, target.role, 'approval');
      showToast(`${target.company} marked ${status}`);
    },
    [applications, cloudUid, logActivity, showToast]
  );

  const deleteApplication = useCallback(
    (appId: string) => {
      const snapshot = applications;
      const target = applications.find((a) => a.id === appId);
      setApplications((prev) => prev.filter((a) => a.id !== appId));
      if (cloudUid) {
        void deleteApplicationFromCloud(cloudUid, appId).catch((err) =>
          console.error('Cloud application delete failed:', err)
        );
      }
      if (selectedApplicationId === appId) {
        setSelectedApplicationId(applications.find((a) => a.id !== appId)?.id ?? null);
      }
      if (target) {
        logActivity(`Deleted ${target.company} record`, target.role, 'system');
        showToast(`Deleted ${target.company}`, () => setApplications(snapshot));
      }
    },
    [cloudUid, applications, selectedApplicationId, logActivity, showToast]
  );

  const submitApplication = useCallback(
    async (job: MatchedJob, emailSubject: string, emailBody: string): Promise<ApplicationRecord> => {
      const scored = scoredJobs.find((s) => s.job.id === job.id);
      const resume = getOrCreateTailoredResume(job.id);
      const nowIso = new Date().toISOString();
      const today = nowIso.slice(0, 10);

      const baseRecord: ApplicationRecord = {
        id: `app-${Date.now()}`,
        jobId: job.id,
        company: job.company,
        monogram: job.monogram,
        accentColor: job.accentColor,
        role: job.role,
        level: job.level,
        workMode: job.workMode,
        location: job.location,
        salaryMin: job.salaryMin,
        salaryMax: job.salaryMax,
        matchScore: scored?.match.total ?? 82,
        channel: job.channel,
        approvalStatus: 'Applied',
        stage: 'Applied',
        versionNumber: 1,
        approvedVersion: 1,
        appliedAt: today,
        updatedAt: today,
        resumeVersion: resume?.versionLabel ?? `${job.company}_v1.0`,
        tailoredSummary: resume?.summary ?? profile.summary,
        coverLetter: emailBody,
        formResponses: job.screeningQuestions.map((q) => ({ ...q })),
        emailSubject,
        emailBody,
        applyUrl: job.applyUrl,
        source: job.source,
        syncedToGraph: false,
      };

      const hash = await computeSha256Hex(buildApplicationHashInput(baseRecord));
      const record: ApplicationRecord = {
        ...baseRecord,
        sha256Hash: hash,
        auditReceipt: {
          receiptId: `RCPT-${Date.now().toString(36).toUpperCase()}`,
          applicationId: baseRecord.id,
          company: job.company,
          role: job.role,
          versionNumber: 1,
          sha256Hash: hash,
          approvedAt: nowIso,
          exportedAt: nowIso,
          channel: job.channel,
          fileName: `${job.company.replace(/[^a-z0-9]+/gi, '_')}_v1.txt`,
          note: 'Applied and tracked in Applications — waiting for company reply.',
        },
      };

      setApplications((prev) => [record, ...prev.filter((a) => a.jobId !== job.id)]);
      setSelectedApplicationId(record.id);
      if (cloudUid) {
        void saveApplicationToCloud(cloudUid, record).catch((err) =>
          console.error('Cloud submitted application save failed:', err)
        );
      }
      if (resume) {
        setTailoredResumes((prev) => ({ ...prev, [job.id]: { ...resume, locked: true } }));
      }
      logActivity(`Applied to ${job.company}`, `${record.matchScore}% fit · waiting for reply`, 'approval');
      triggerMotion({
        type: 'rocket',
        company: job.company,
        role: job.role,
        headline: `Applied to ${job.company}!`,
      });
      return record;
    },
    [cloudUid, scoredJobs, getOrCreateTailoredResume, profile, logActivity, triggerMotion]
  );

  // Reality check: only ONE offer can be accepted at any time
  const acceptOffer = useCallback(
    (
      appId: string,
      options?: {
        switchFromExisting?: boolean;
        overrideOffer?: { min?: number; max?: number; currency?: CurrencyFormat; notes?: string };
      }
    ): { ok: boolean; conflictingOffer?: ApplicationRecord } => {
      const targetApp = applications.find((a) => a.id === appId);
      if (!targetApp) return { ok: false };

      const existing = applications.find(
        (a) => a.id !== appId && a.stage === 'Offer Accepted' && a.approvalStatus !== 'Rejected'
      );

      if (existing && !options?.switchFromExisting) {
        return { ok: false, conflictingOffer: existing };
      }

      const ov = options?.overrideOffer;
      const effMin =
        typeof ov?.min === 'number' && ov.min > 0
          ? ov.min
          : typeof targetApp.offeredSalaryMin === 'number' && targetApp.offeredSalaryMin > 0
            ? targetApp.offeredSalaryMin
            : targetApp.salaryMin;
      const effMax =
        typeof ov?.max === 'number' && ov.max > 0
          ? ov.max
          : typeof targetApp.offeredSalaryMax === 'number' && targetApp.offeredSalaryMax > 0
            ? targetApp.offeredSalaryMax
            : targetApp.salaryMax;

      const today = new Date().toISOString().slice(0, 10);
      const updatedRecords: ApplicationRecord[] = [];

      setApplications((prev) =>
        prev.map((a) => {
          if (a.id === appId) {
            const next: ApplicationRecord = {
              ...a,
              offeredSalaryMin: effMin,
              offeredSalaryMax: effMax,
              offeredCurrency: ov?.currency ?? a.offeredCurrency,
              offeredCompensationNotes: ov?.notes ?? a.offeredCompensationNotes,
              stage: 'Offer Accepted',
              approvalStatus: 'Applied',
              appliedAt: a.appliedAt ?? today,
              updatedAt: today,
              syncedToGraph: true,
            };
            updatedRecords.push(next);
            return next;
          }
          if (existing && a.id === existing.id) {
            const declinedPrev: ApplicationRecord = {
              ...a,
              stage: 'Offer',
              approvalStatus: 'Rejected',
              recruiterNotes: a.recruiterNotes
                ? `${a.recruiterNotes} · Declined after accepting ${targetApp.company}`
                : `Declined after accepting ${targetApp.company}`,
              updatedAt: today,
              syncedToGraph: false,
            };
            updatedRecords.push(declinedPrev);
            return declinedPrev;
          }
          return a;
        })
      );

      if (cloudUid) {
        updatedRecords.forEach((rec) => {
          void saveApplicationToCloud(cloudUid, rec).catch((err) =>
            console.error('Cloud offer update failed:', err)
          );
        });
      }

      // Sync accepted offer to Career Journey Graph using exact edited offer salary
      const jobMatch = jobs.find((j) => j.id === targetApp.jobId);
      const startYm = getCurrentYearMonth();
      const midSalary = Math.round((effMin + effMax) / 2);
      const newMilestone: CareerMilestone = {
        id: `offer-${targetApp.jobId}-${Date.now()}`,
        company: targetApp.company,
        role: targetApp.role,
        employmentType: 'Full-time',
        startDate: startYm,
        endDate: null,
        isCurrent: true,
        salary: midSalary,
        location: targetApp.location,
        monogram: targetApp.monogram,
        accentColor: '#55E6A5',
        logoDataUrl: null,
        skills: jobMatch?.requiredSkills ?? profile.coreSkills.slice(0, 4),
        responsibilities: [`Accepted offer via CareerChoice (${targetApp.matchScore}% Fit).`],
        projects: [],
        insight: `Accepted offer from ${targetApp.company}. Trajectory updated automatically.`,
      };

      setMilestones((prev) => {
        const cleaned = existing
          ? prev.filter((m) => !(m.id.startsWith('offer-') && m.company === existing.company))
          : prev;
        const alreadyHas = cleaned.some((m) => m.id.startsWith(`offer-${targetApp.jobId}`));
        if (alreadyHas) return cleaned;
        const updatedPrev = cleaned.map((m) => ({
          ...m,
          isCurrent: false,
          endDate: m.endDate || startYm,
        }));
        const next = [...updatedPrev, newMilestone];
        setSelectedMilestoneIndex(next.length - 1);
        return next;
      });

      logActivity(
        existing
          ? `Switched accepted offer to ${targetApp.company}`
          : `Accepted offer at ${targetApp.company}`,
        existing ? `Declined ${existing.company} · synced to Career Graph` : 'Synced to Career Graph',
        'graph'
      );

      triggerMotion({
        type: 'fireworks',
        company: targetApp.company,
        role: targetApp.role,
        headline: existing
          ? `Switched to ${targetApp.company}!`
          : `You accepted ${targetApp.company}!`,
      });

      return { ok: true };
    },
    [applications, cloudUid, jobs, profile.coreSkills, logActivity, triggerMotion]
  );

  // Close/reject/decline an application with dustbin animation + warm encouraging quote
  const declineOrRejectApplication = useCallback(
    (appId: string, headline?: string) => {
      const target = applications.find((a) => a.id === appId);
      if (!target) return;
      const today = new Date().toISOString().slice(0, 10);
      const quote = ENCOURAGING_QUOTES[quoteIdxRef.current % ENCOURAGING_QUOTES.length];
      quoteIdxRef.current += 1;

      const updated: ApplicationRecord = {
        ...target,
        approvalStatus: 'Rejected',
        stage: target.stage === 'Offer Accepted' ? 'Offer' : target.stage,
        syncedToGraph: target.stage === 'Offer Accepted' ? false : target.syncedToGraph,
        closedAt: new Date().toISOString(),
        archivedAt: undefined,
        updatedAt: today,
      };

      setApplications((prev) => prev.map((a) => (a.id === appId ? updated : a)));
      if (cloudUid) {
        void saveApplicationToCloud(cloudUid, updated).catch((err) =>
          console.error('Cloud decline save failed:', err)
        );
      }

      if (target.stage === 'Offer Accepted') {
        setMilestones((prev) =>
          prev.filter((m) => !(m.id.startsWith('offer-') && m.company === target.company))
        );
      }

      logActivity(`Closed ${target.company}`, target.role, 'approval');
      triggerMotion({
        type: 'dustbin',
        company: target.company,
        role: target.role,
        headline: headline ?? `Closed ${target.company}`,
        quote,
      });
    },
    [applications, cloudUid, logActivity, triggerMotion]
  );

  const updateApplicationStage = useCallback(
    (appId: string, stage: ApplicationStage) => {
      const targetApp = applications.find((a) => a.id === appId);
      if (!targetApp) return;

      if (stage === 'Offer Accepted') {
        const result = acceptOffer(appId, { switchFromExisting: false });
        if (!result.ok && result.conflictingOffer) {
          showToast(
            `You already accepted ${result.conflictingOffer.company}. Use "Switch Offer" in Offers to change.`
          );
        }
        return;
      }

      const today = new Date().toISOString().slice(0, 10);
      const updated: ApplicationRecord = {
        ...targetApp,
        stage,
        approvalStatus: targetApp.approvalStatus === 'Rejected' ? 'Rejected' : 'Applied',
        appliedAt: targetApp.appliedAt ?? today,
        updatedAt: today,
      };
      setApplications((prev) => prev.map((a) => (a.id === appId ? updated : a)));
      if (cloudUid) {
        void saveApplicationToCloud(cloudUid, updated).catch((err) =>
          console.error('Cloud stage save failed:', err)
        );
      }

      logActivity(`${targetApp.company} stage updated`, `Moved to ${stage}`, 'approval');
      if (stage === 'Offer') {
        triggerMotion({
          type: 'fireworks',
          company: targetApp.company,
          role: targetApp.role,
          headline: `Offer received from ${targetApp.company}!`,
        });
      } else {
        showToast(`${targetApp.company} moved to ${stage}`);
      }
    },
    [applications, acceptOffer, cloudUid, logActivity, showToast, triggerMotion]
  );

  const applyCompanyReplyAction = useCallback(
    (replyId: string, action: 'approved' | 'interview' | 'offer' | 'rejected') => {
      const reply = companyReplies.find((r) => r.id === replyId);
      if (!reply) return;
      setCompanyReplies((prev) =>
        prev.map((r) => (r.id === replyId ? { ...r, read: true, actioned: true } : r))
      );
      if (action === 'rejected') {
        declineOrRejectApplication(reply.applicationId, `Not selected at ${reply.company}`);
        return;
      }
      if (action === 'offer') {
        updateApplicationStage(reply.applicationId, 'Offer');
        setSelectedApplicationId(reply.applicationId);
        setApplicationsFilterRequest('offers');
        setActiveTab('apply-bot');
        return;
      }
      if (action === 'interview') {
        updateApplicationStage(reply.applicationId, 'Interview');
        setSelectedApplicationId(reply.applicationId);
        setApplicationsFilterRequest('interviews');
        setActiveTab('apply-bot');
        return;
      }
      // approved -> Screening (shortlisted by company!)
      updateApplicationStage(reply.applicationId, 'Screening');
      setSelectedApplicationId(reply.applicationId);
      setApplicationsFilterRequest('approved');
      setActiveTab('apply-bot');
    },
    [companyReplies, declineOrRejectApplication, updateApplicationStage]
  );

  const updateApplicationOffer = useCallback(
    (
      appId: string,
      patch: {
        offeredSalaryMin?: number;
        offeredSalaryMax?: number;
        offeredCurrency?: CurrencyFormat;
        offeredCompensationNotes?: string;
        offeredAt?: string;
      }
    ) => {
      const today = new Date().toISOString().slice(0, 10);
      setApplications((prev) =>
        prev.map((a) => {
          if (a.id !== appId) return a;
          const updated: ApplicationRecord = {
            ...a,
            ...patch,
            updatedAt: today,
          };
          if (cloudUid) {
            void saveApplicationToCloud(cloudUid, updated).catch((err) =>
              console.error('Cloud offer patch failed:', err)
            );
          }
          return updated;
        })
      );
      showToast('Updated offer salary package');
    },
    [cloudUid, showToast]
  );

  const openInterviewStudioForApp = useCallback((appId: string) => {
    setInterviewTargetAppId(appId);
    setAiToolsFocusRequest('interview');
    setActiveTab('ai-tools');
  }, []);

  const syncGmailReplies = useCallback(
    async (silent = false): Promise<number> => {
      if (!isGmailConnected()) {
        setGmailConnected(false);
        setGmailEmail(null);
        return 0;
      }
      setGmailSyncing(true);
      setGmailError(null);
      try {
        const activeApps = applications.filter((a) => a.approvalStatus !== 'Discovered');
        const companies = activeApps.map((a) => a.company);
        const { messages, authExpired } = await fetchRecentRecruiterEmails(companies, 20);
        if (authExpired) {
          setGmailConnected(false);
          setGmailEmail(null);
          setGmailError('Gmail session expired. Reconnect Gmail to continue auto-sync.');
          return 0;
        }

        const seenIds = new Set(
          companyReplies.map((r) => r.gmailMessageId).filter((v): v is string => Boolean(v))
        );

        let addedCount = 0;
        const newReplies: CompanyReply[] = [];

        for (const msg of messages) {
          if (seenIds.has(msg.id)) continue;
          const hay = `${msg.from} ${msg.subject} ${msg.snippet}`.toLowerCase();
          const matchedApp = activeApps.find((a) => hay.includes(a.company.toLowerCase()));
          if (!matchedApp) continue;

          const cls = await classifyRecruiterReplyViaAI({
            company: matchedApp.company,
            role: matchedApp.role,
            sender: msg.from,
            subject: msg.subject,
            snippet: msg.snippet,
          });
          if (!cls.isRecruiterReply && cls.sentiment === 'update') continue;

          seenIds.add(msg.id);
          const reply: CompanyReply = {
            id: `reply-gmail-${msg.id}`,
            gmailMessageId: msg.id,
            applicationId: matchedApp.id,
            company: matchedApp.company,
            role: matchedApp.role,
            channel: 'email',
            sender: msg.from || `${matchedApp.company} Recruiting`,
            subject: msg.subject,
            message: msg.snippet || cls.summary,
            receivedAt: msg.date ? new Date(msg.internalDate || Date.now()).toLocaleDateString() : 'Recent',
            sentiment: cls.sentiment,
            read: false,
            actioned: cls.sentiment !== 'update',
            autoSynced: true,
          };
          newReplies.push(reply);
          addedCount += 1;

          // Auto-move application based on detected recruiter email outcome
          if (cls.sentiment === 'rejected' && matchedApp.approvalStatus !== 'Rejected') {
            declineOrRejectApplication(matchedApp.id, `Email update: ${matchedApp.company}`);
          } else if (cls.sentiment === 'offer' && matchedApp.stage !== 'Offer' && matchedApp.stage !== 'Offer Accepted') {
            updateApplicationStage(matchedApp.id, 'Offer');
          } else if (cls.sentiment === 'interview' && matchedApp.stage !== 'Interview' && matchedApp.stage !== 'Offer' && matchedApp.stage !== 'Offer Accepted') {
            updateApplicationStage(matchedApp.id, 'Interview');
          } else if (cls.sentiment === 'shortlisted' && matchedApp.stage === 'Applied') {
            updateApplicationStage(matchedApp.id, 'Screening');
          }
        }

        if (newReplies.length > 0) {
          setCompanyReplies((prev) => [...newReplies, ...prev]);
          logActivity(
            `Gmail auto-synced ${newReplies.length} repl${newReplies.length === 1 ? 'y' : 'ies'}`,
            'Application stages updated automatically',
            'approval'
          );
        }
        setGmailLastSyncedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
        if (!silent) {
          showToast(
            addedCount > 0
              ? `Synced ${addedCount} recruiter email${addedCount === 1 ? '' : 's'} & updated stages`
              : 'Gmail checked — no new matching recruiter replies yet'
          );
        }
        return addedCount;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to sync Gmail right now.';
        setGmailError(msg);
        if (!silent) showToast(msg);
        return 0;
      } finally {
        setGmailSyncing(false);
      }
    },
    [applications, companyReplies, declineOrRejectApplication, updateApplicationStage, logActivity, showToast]
  );

  const connectAndSyncGmail = useCallback(async () => {
    setGmailError(null);
    const res = await connectGmailReadOnly();
    if (!res.ok) {
      setGmailError(res.error || 'Could not connect Gmail.');
      showToast(res.error || 'Could not connect Gmail.');
      return;
    }
    setGmailConnected(true);
    setGmailEmail(res.email ?? getGmailConnectedEmail());
    showToast('Gmail connected — checking recruiter replies (sending always asks first)…');
    await syncGmailReplies(false);
  }, [showToast, syncGmailReplies]);

  const sendFollowUpViaGmail = useCallback(
    async (
      appId: string,
      payload: { to: string; subject: string; body: string }
    ): Promise<{ ok: boolean; error?: string }> => {
      const target = applications.find((a) => a.id === appId);
      if (!target) return { ok: false, error: 'Application not found.' };

      const res = await sendGmailMessage({
        to: payload.to,
        subject: payload.subject,
        body: payload.body,
      });

      if (!res.ok) {
        if (res.authExpired) {
          setGmailConnected(false);
          setGmailEmail(null);
        }
        return { ok: false, error: res.error };
      }

      const nowIso = new Date().toISOString();
      const today = nowIso.slice(0, 10);
      const nextCount = (target.followUpCount || 0) + 1;
      const updated: ApplicationRecord = {
        ...target,
        recruiterEmail: payload.to,
        followUpDraftSubject: payload.subject,
        followUpDraftBody: payload.body,
        followUpCount: nextCount,
        lastFollowUpSentAt: nowIso,
        followUpDate: new Date(Date.now() + 4 * 86_400_000).toISOString().slice(0, 10),
        updatedAt: today,
      };

      setApplications((prev) => prev.map((a) => (a.id === appId ? updated : a)));
      if (cloudUid) {
        void saveApplicationToCloud(cloudUid, updated).catch((err) =>
          console.error('Cloud follow-up save failed:', err)
        );
      }
      logActivity(`Follow-up #${nextCount} sent`, `${target.company} · ${payload.to}`, 'approval');
      showToast(`Follow-up sent to ${target.company} via Gmail!`);
      return { ok: true };
    },
    [applications, cloudUid, logActivity, showToast]
  );

  const keepWaitingApplication = useCallback(
    (appId: string, extraDays = 7) => {
      const target = applications.find((a) => a.id === appId);
      if (!target) return;
      const extendIso = new Date(Date.now() + extraDays * 86_400_000).toISOString();
      const today = new Date().toISOString().slice(0, 10);
      const updated: ApplicationRecord = {
        ...target,
        waitExtendedUntil: extendIso,
        updatedAt: today,
      };
      setApplications((prev) => prev.map((a) => (a.id === appId ? updated : a)));
      if (cloudUid) {
        void saveApplicationToCloud(cloudUid, updated).catch((err) =>
          console.error('Cloud wait extension save failed:', err)
        );
      }
      showToast(`Keeping ${target.company} open for ${extraDays} more days`);
    },
    [applications, cloudUid, showToast]
  );

  const syncJobAlertsFromGmail = useCallback(async (): Promise<number> => {
    if (!isGmailConnected()) {
      const conn = await connectGmailReadOnly();
      if (!conn.ok) {
        showToast(conn.error || 'Connect Gmail to import LinkedIn & Naukri job alerts.');
        return 0;
      }
      setGmailConnected(true);
      setGmailEmail(conn.email ?? getGmailConnectedEmail());
    }
    setIsSyncingAlerts(true);
    try {
      const { alerts, authExpired } = await fetchJobAlertEmails(14);
      if (authExpired) {
        setGmailConnected(false);
        setGmailEmail(null);
        showToast('Gmail session expired. Please reconnect Gmail.');
        return 0;
      }
      if (alerts.length === 0) {
        showToast('No recent LinkedIn, Naukri, or Indeed job alert emails found.');
        return 0;
      }

      const existingIds = new Set(liveJobs.map((j) => j.id));
      const newJobs: MatchedJob[] = alerts
        .filter((a) => !existingIds.has(`gmail-alert-${a.id}`))
        .map((a) => ({
          id: `gmail-alert-${a.id}`,
          company: a.company,
          monogram: a.company.slice(0, 2).toUpperCase(),
          accentColor: a.platform === 'linkedin' ? '#4DA3FF' : a.platform === 'naukri' ? '#36E0D0' : '#9275FF',
          role: a.role,
          level: inferExpandedRoleLevel(a.role),
          roleFunction: inferRoleFunction(a.role, [], a.snippet),
          employmentType: 'Full-time',
          workMode: a.snippet.toLowerCase().includes('remote') ? 'Remote' : 'Hybrid',
          country: a.platform === 'naukri' ? 'India' : 'All',
          state: '',
          city: '',
          location: a.location,
          salaryMin: 0,
          salaryMax: 0,
          salaryDisclosed: false,
          minYearsExp: 0,
          channel: 'Direct Employer Portal',
          applyUrl: a.applyUrl,
          source: 'preview',
          platformSource: a.platform,
          isLive: true,
          requiresVerification: false,
          postedLabel: `Alert ${a.receivedAt}`,
          postedDaysAgo: Math.max(0, Math.floor((Date.now() - Date.parse(a.receivedAt || '')) / 86_400_000) || 1),
          recruiterName: `${a.platform.toUpperCase()} Alert`,
          recruiterEmail: '',
          requiredSkills: [],
          preferredSkills: [],
          jdSummary: a.snippet || `Imported from your ${a.platform} Gmail job alert.`,
          highlights: [`Imported automatically from ${a.platform} Gmail alert`],
          screeningQuestions: [],
        }));

      if (newJobs.length > 0) {
        setLiveJobs((prev) => [...newJobs, ...prev]);
        setJobFeedMode('live');
        logActivity(`Imported ${newJobs.length} job alert${newJobs.length === 1 ? '' : 's'} from Gmail`, 'LinkedIn / Naukri / Indeed', 'discovery');
      }
      showToast(
        newJobs.length > 0
          ? `Imported ${newJobs.length} job alert${newJobs.length === 1 ? '' : 's'} into Discovery`
          : 'All recent Gmail job alerts are already imported'
      );
      return newJobs.length;
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to sync Gmail job alerts right now.');
      return 0;
    } finally {
      setIsSyncingAlerts(false);
    }
  }, [liveJobs, logActivity, showToast]);

  const runAutoDiscoveryCheck = useCallback(
    async (force = false) => {
      const cadence = notifications.schedule || 'daily';
      if (!force && cadence === 'manual') return;
      const intervalMs =
        cadence === 'daily'
          ? 24 * 3_600_000
          : cadence === 'weekly'
            ? 7 * 24 * 3_600_000
            : 30 * 24 * 3_600_000;
      const lastTs = Date.parse(notifications.lastAutoDiscoveryAt || '');
      if (!force && Number.isFinite(lastTs) && Date.now() - lastTs < intervalMs) {
        return;
      }
      try {
        const query = profile.targetRoles?.[0] || profile.coreSkills.slice(0, 2).join(' ') || 'engineer';
        const res = await searchLiveJobsViaServer({
          query,
          skills: profile.coreSkills,
          limit: 24,
        });
        const nowIso = new Date().toISOString();
        const foundCount = res.jobs?.length || 0;
        const summary = `${foundCount} role${foundCount === 1 ? '' : 's'} checked for "${query}" (${cadence})`;
        if (foundCount > 0) {
          setLiveJobs((prev) => {
            const seen = new Set(prev.map((j) => j.id));
            const merged = [...res.jobs.filter((j) => !seen.has(j.id)), ...prev];
            return merged.slice(0, 120);
          });
        }
        setNotifications((n) => ({
          ...n,
          lastAutoDiscoveryAt: nowIso,
          lastDigestSummary: summary,
        }));
        logActivity('Scheduled job discovery complete', summary, 'discovery');

        if (
          foundCount > 0 &&
          notifications.channels.browserPush &&
          typeof window !== 'undefined' &&
          'Notification' in window &&
          Notification.permission === 'granted'
        ) {
          new Notification('CareerChoice Daily Job Check', {
            body: `Found ${foundCount} matching roles based on your resume.`,
          });
        }
        if (force) {
          showToast(summary);
        }
      } catch {
        if (force) showToast('Could not complete job check right now — try Scan Jobs in Discovery.');
      }
    },
    [notifications, profile.coreSkills, profile.targetRoles, logActivity, showToast]
  );

  const autoDiscoveryRanRef = useRef(false);
  useEffect(() => {
    if (autoDiscoveryRanRef.current) return;
    if (notifications.schedule === 'manual') return;
    autoDiscoveryRanRef.current = true;
    const timer = window.setTimeout(() => {
      void runAutoDiscoveryCheck(false);
    }, 3500);
    return () => window.clearTimeout(timer);
  }, [notifications.schedule, runAutoDiscoveryCheck]);

  const disconnectGmail = useCallback(() => {
    clearGmailToken();
    setGmailConnected(false);
    setGmailEmail(null);
    setGmailError(null);
    showToast('Gmail auto-sync disconnected');
  }, [showToast]);

  const openPreflightForJob = useCallback((jobId: string) => {
    setActivePreflightJobId(jobId);
  }, []);

  const closePreflight = useCallback(() => {
    setActivePreflightJobId(null);
  }, []);

  const value: CareerContextValue = {
    cloudSyncStatus,
    syncNowToCloud,
    engineHealth,
    privacyBlur,
    togglePrivacyBlur,
    botStatus,
    publishedPortfolioSlug,
    portfolioCaseStudies,
    addCaseStudy,
    removeCaseStudy,
    publishPublicPortfolio,
    liveJobs,
    jobFeedMode,
    setJobFeedMode,
    isSearchingJobs,
    jobSearchError,
    jobWarnings,
    lastJobQuery,
    aiTailoringAppId,
    milestones,
    metrics,
    overallStats,
    profile,
    jobs,
    scoredJobs,
    filteredJobs,
    projectedFutureJobs,
    applications,
    activityFeed,
    notifications,
    setNotifications,
    matchWeights,
    setMatchWeights,
    savedJobIds,
    skippedJobIds,
    filters,
    tailoredResumes,
    isSampleData,
    lastScanLabel,
    activeTab,
    setActiveTab,
    shellPreview,
    setShellPreview,
    currency,
    setCurrency,
    speed,
    setSpeed,
    reducedMotion,
    selectedMilestoneIndex,
    setSelectedMilestoneIndex,
    selectedApplicationId,
    setSelectedApplicationId,
    activePreflightJobId,
    openPreflightForJob,
    closePreflight,
    manageHistoryOpen,
    setManageHistoryOpen,
    importModalOpen,
    setImportModalOpen,
    setFilters,
    resetFilters,
    searchLiveJobsForResume,
    fetchAtsBoardJobs,
    runManualDiscovery,
    updateProfile,
    saveMilestone,
    deleteMilestone,
    moveMilestone,
    reorderMilestones,
    markCurrentMilestone,
    education,
    saveEducation,
    deleteEducation,
    reorderEducation,
    reorderCaseStudies,
    applyParsedResume,
    draftResumeAudit,
    setDraftResumeAudit,
    lastExtractedResumeText,
    restoreDefaults,
    clearAllData,
    toggleSaveJob,
    skipJob,
    resetSkippedJobs,
    getOrCreateTailoredResume,
    updateTailoredResume,
    prepareApplicationForJob,
    tailorApplicationWithAI,
    approveApplication,
    pauseApplicationForVerification,
    resumeApplicationAfterVerification,
    updateApplicationMeta,
    editApplicationContent,
    submitApprovedApplication,
    oneButtonApproveAndPack,
    downloadApplicationPack,
    confirmApplicationSubmitted,
    acceptOffer,
    declineOrRejectApplication,
    setApplicationApprovalStatus,
    deleteApplication,
    submitApplication,
    updateApplicationStage,
    updateApplicationOffer,
    activeAcceptedOffer,
    companyReplies,
    unreadReplyCount,
    gmailConnected,
    gmailEmail,
    gmailSyncing,
    gmailLastSyncedAt,
    gmailError,
    connectAndSyncGmail,
    syncGmailReplies,
    syncJobAlertsFromGmail,
    sendFollowUpViaGmail,
    keepWaitingApplication,
    overdueFollowUps,
    quietCloseCandidates,
    recentClosedApps,
    archivedClosedApps,
    runAutoDiscoveryCheck,
    isSyncingAlerts,
    disconnectGmail,
    interviewTargetAppId,
    setInterviewTargetAppId,
    openInterviewStudioForApp,
    aiToolsFocusRequest,
    setAiToolsFocusRequest,
    replyInboxOpen,
    setReplyInboxOpen,
    replyInboxTargetAppId,
    openReplyInboxForApp,
    addCompanyReply,
    applyCompanyReplyAction,
    markReplyRead,
    applicationsFilterRequest,
    setApplicationsFilterRequest,
    openApplicationsAt,
    motionEvent,
    triggerMotion,
    clearMotion,
    toast,
    showToast,
    dismissToast,
    liveSignalText,
    pendingApprovalCount,
    connectedPlatforms,
    toggleConnectedPlatform,
    savedWatchlist,
    addWatchlistBoard,
    removeWatchlistBoard,
    scanAllConnectedPlatforms,
    resumeTracks,
    activeTrackId,
    saveResumeTrack,
    switchResumeTrack,
    deleteResumeTrack,
    resumeTemplate,
    setResumeTemplate,
    importExternalJobFromText,
    realityTargetJobIds,
    setRealityTargetJobIds,
    resumeSubTabRequest,
    setResumeSubTabRequest,
    launchRealityCheckForJobs,
  };

  return <CareerContext.Provider value={value}>{children}</CareerContext.Provider>;
}

export function useCareerStore(): CareerContextValue {
  const ctx = useContext(CareerContext);
  if (!ctx) throw new Error('useCareerStore must be used inside CareerProvider');
  return ctx;
}

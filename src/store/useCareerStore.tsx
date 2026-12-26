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

const DEFAULT_CONNECTED_PLATFORMS: LivePlatformId[] = [
  'remotive',
  'arbeitnow',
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
  markCurrentMilestone: (id: string) => void;
  applyParsedResume: (result: ParsedResumeResult, autoSearchLive?: boolean) => void;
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
  oneButtonApproveAndPack: (appId: string) => ApplicationRecord | null;
  setApplicationApprovalStatus: (appId: string, status: ApprovalStatus) => void;
  deleteApplication: (appId: string) => void;
  submitApplication: (job: MatchedJob, emailSubject: string, emailBody: string) => ApplicationRecord;
  updateApplicationStage: (appId: string, stage: ApplicationStage) => void;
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
  const [reducedMotion, setReducedMotion] = useState(false);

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
  useEffect(() => safeWrite(STORAGE_KEYS.profile, profile), [profile]);
  useEffect(() => safeWrite(STORAGE_KEYS.applications, applications), [applications]);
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
            showToast(`Portfolio live globally at /u/${cleanSlug} (salaries stripped)`);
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
    [cloudUid, profile, milestones, portfolioCaseStudies, logActivity, showToast]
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
      }));
      setIsSampleData(false);
      setImportModalOpen(false);
      logActivity(
        'Resume parsed & profile updated',
        `${result.milestones.length} work milestones · ${mergedSkills.length} skills extracted from ${result.sourceLabel}`,
        'resume'
      );
      showToast(`Resume loaded from ${result.sourceLabel}`);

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
    [...Object.values(STORAGE_KEYS), LIVE_JOBS_KEY].forEach((k) => {
      try {
        window.localStorage.removeItem(k);
      } catch {
        // Ignore
      }
    });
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
      if (!found) return null;
      return buildTailoredResume(found.job, milestones, profile, found.match);
    },
    [tailoredResumes, scoredJobs, milestones, profile]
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

  // ONE-BUTTON ACTION: Locks version with audit receipt, downloads tailored ATS resume HTML, marks Applied in tracker
  const oneButtonApproveAndPack = useCallback(
    (appId: string): ApplicationRecord | null => {
      const target = applications.find((a) => a.id === appId);
      if (!target) return null;
      const nowIso = new Date().toISOString();
      const today = nowIso.slice(0, 10);
      const receiptHash =
        target.sha256Hash ||
        `v${target.versionNumber}-${Date.now().toString(16)}`;
      const tempRecord: ApplicationRecord = {
        ...target,
        approvalStatus: 'Applied',
        approvedVersion: target.versionNumber,
        approvalRevokedReason: undefined,
        pausedVerificationReason: null,
        appliedAt: today,
        updatedAt: today,
        downloadedPackAt: nowIso,
        stage: target.stage || 'Applied',
      };
      const fileName = downloadTailoredResumePack(tempRecord, profile, milestones);
      const receipt: AuditReceipt = {
        receiptId: `RCPT-${Date.now().toString(36).toUpperCase()}`,
        applicationId: target.id,
        company: target.company,
        role: target.role,
        versionNumber: target.versionNumber,
        sha256Hash: receiptHash,
        approvedAt: nowIso,
        exportedAt: nowIso,
        channel: target.channel,
        fileName,
        note: 'Pack exported locally for manual upload on employer portal. Zero automated external spam.',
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
        `Applied & receipt issued for ${target.company}`,
        `Receipt ${receipt.receiptId} · ${fileName}`,
        'security'
      );
      showToast(`Exported resume & issued receipt ${receipt.receiptId}`);
      return updatedRecord;
    },
    [cloudUid, applications, profile, milestones, logActivity, showToast]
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
        prev.map((a) =>
          a.id === appId
            ? {
                ...a,
                approvalStatus: status,
                approvedVersion: status === 'Approved' ? a.versionNumber : status === 'Applied' ? a.approvedVersion : null,
                appliedAt: status === 'Applied' ? a.appliedAt ?? today : a.appliedAt,
                updatedAt: today,
              }
            : a
        )
      );
      logActivity(`${target.company} marked ${status}`, target.role, 'approval');
      showToast(`${target.company} marked ${status}`);
    },
    [applications, logActivity, showToast]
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
    (job: MatchedJob, emailSubject: string, emailBody: string): ApplicationRecord => {
      const scored = scoredJobs.find((s) => s.job.id === job.id);
      const resume = getOrCreateTailoredResume(job.id);
      const today = new Date().toISOString().slice(0, 10);

      const record: ApplicationRecord = {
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
        downloadedPackAt: new Date().toISOString(),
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

      downloadTailoredResumePack(record, profile, milestones);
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
      logActivity(`Applied & downloaded ${job.company}`, `${record.matchScore}% fit · resume pack exported`, 'approval');
      showToast(`Tailored resume downloaded & ${job.company} logged`);
      return record;
    },
    [cloudUid, scoredJobs, getOrCreateTailoredResume, profile, milestones, logActivity, showToast]
  );

  const updateApplicationStage = useCallback(
    (appId: string, stage: ApplicationStage) => {
      const targetApp = applications.find((a) => a.id === appId);
      if (!targetApp) return;

      const today = new Date().toISOString().slice(0, 10);
      setApplications((prev) =>
        prev.map((a) =>
          a.id === appId
            ? {
                ...a,
                stage,
                approvalStatus: 'Applied',
                updatedAt: today,
                syncedToGraph: stage === 'Offer Accepted' ? true : a.syncedToGraph,
              }
            : a
        )
      );

      if (stage === 'Offer Accepted' && !targetApp.syncedToGraph) {
        const jobMatch = jobs.find((j) => j.id === targetApp.jobId);
        const startYm = getCurrentYearMonth();
        const midSalary = Math.round((targetApp.salaryMin + targetApp.salaryMax) / 2);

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
          responsibilities: [
            `Accepted offer via CareerChoice (${targetApp.matchScore}% Fit).`,
          ],
          projects: [],
          insight: `Offer accepted! Trajectory updated automatically from your ${targetApp.company} application.`,
        };

        setMilestones((prev) => {
          const updatedPrev = prev.map((m) => ({
            ...m,
            isCurrent: false,
            endDate: m.endDate || startYm,
          }));
          const next = [...updatedPrev, newMilestone];
          setSelectedMilestoneIndex(next.length - 1);
          return next;
        });

        logActivity(`${targetApp.company} synced to Career Graph`, 'Offer accepted · trajectory updated', 'graph');
        showToast(`${targetApp.company} added to your Career Journey Graph!`);
      } else {
        logActivity(`${targetApp.company} stage updated`, `Moved to ${stage}`, 'approval');
        showToast(`${targetApp.company} moved to ${stage}`);
      }
    },
    [applications, jobs, profile.coreSkills, logActivity, showToast]
  );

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
    markCurrentMilestone,
    applyParsedResume,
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
    setApplicationApprovalStatus,
    deleteApplication,
    submitApplication,
    updateApplicationStage,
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

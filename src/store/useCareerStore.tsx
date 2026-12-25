import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type {
  ActivityEvent,
  AnimationSpeed,
  AppTab,
  ApplicationRecord,
  ApplicationStage,
  ApprovalStatus,
  CareerMilestone,
  ComputedMilestoneMetrics,
  CurrencyFormat,
  FilterState,
  MatchBreakdown,
  MatchWeights,
  MatchedJob,
  MyCareerSubTab,
  NotificationSettings,
  PortfolioProject,
  PortfolioTheme,
  ResumeProfile,
  ShellPreviewMode,
  TailoredResume,
} from '../types/career';
import { DEFAULT_MATCH_WEIGHTS } from '../types/career';
import {
  DEFAULT_ACTIVITY,
  DEFAULT_APPLICATIONS,
  DEFAULT_MILESTONES,
  DEFAULT_NOTIFICATIONS,
  DEFAULT_PORTFOLIO_PROJECTS,
  DEFAULT_PROFILE,
  SAMPLE_MATCHED_JOBS,
  STORAGE_KEYS,
  computeMilestoneMetrics,
  computeOverallStats,
  getCurrentYearMonth,
} from '../data/sampleData';
import { buildTailoredResume, computeJobMatch, draftRecruiterEmail } from '../utils/matchScoring';
import type { ParsedResumeResult } from '../utils/resumeParser';

export interface ScoredJob {
  job: MatchedJob;
  match: MatchBreakdown;
}

interface ToastState {
  message: string;
  undoLabel?: string;
  onUndo?: () => void;
}

interface CareerContextValue {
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
  portfolioProjects: PortfolioProject[];
  portfolioTheme: PortfolioTheme;
  setPortfolioTheme: (t: PortfolioTheme) => void;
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
  myCareerSubTab: MyCareerSubTab;
  setMyCareerSubTab: (sub: MyCareerSubTab) => void;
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
  runManualDiscovery: () => void;
  updateProfile: (patch: Partial<ResumeProfile>) => void;
  saveMilestone: (milestone: CareerMilestone, isNew: boolean) => void;
  deleteMilestone: (id: string) => void;
  moveMilestone: (index: number, direction: -1 | 1) => void;
  markCurrentMilestone: (id: string) => void;
  applyParsedResume: (result: ParsedResumeResult) => void;
  restoreDefaults: () => void;
  clearAllData: () => void;
  toggleSaveJob: (jobId: string) => void;
  skipJob: (jobId: string) => void;
  resetSkippedJobs: () => void;
  getOrCreateTailoredResume: (jobId: string) => TailoredResume | null;
  updateTailoredResume: (jobId: string, patch: Partial<TailoredResume>) => void;
  prepareApplicationForJob: (jobId: string) => ApplicationRecord | null;
  approveApplication: (appId: string) => void;
  editApplicationContent: (
    appId: string,
    patch: Partial<Pick<ApplicationRecord, 'tailoredSummary' | 'coverLetter' | 'formResponses' | 'emailSubject' | 'emailBody'>>
  ) => void;
  submitApprovedApplication: (appId: string) => void;
  setApplicationApprovalStatus: (appId: string, status: ApprovalStatus) => void;
  deleteApplication: (appId: string) => void;
  submitApplication: (job: MatchedJob, emailSubject: string, emailBody: string) => ApplicationRecord;
  updateApplicationStage: (appId: string, stage: ApplicationStage) => void;
  addPortfolioProject: (p: Omit<PortfolioProject, 'id'>) => void;
  updatePortfolioProject: (id: string, patch: Partial<PortfolioProject>) => void;
  deletePortfolioProject: (id: string) => void;
  toast: ToastState | null;
  showToast: (message: string, onUndo?: () => void, undoLabel?: string) => void;
  dismissToast: () => void;
  liveSignalText: string;
  pendingApprovalCount: number;
}

const DEFAULT_FILTERS: FilterState = {
  minSalary: 35,
  maxSalary: 95,
  minMatchScore: 60,
  workMode: 'All',
  roleLevel: 'All',
  employmentType: 'All',
  country: 'All',
  state: 'All',
  city: '',
  company: '',
  freshnessDays: 30,
  maxExperience: 10,
  selectedSkills: [],
  searchQuery: '',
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
    // Ignore storage quota restrictions
  }
}

const CareerContext = createContext<CareerContextValue | null>(null);

export function CareerProvider({ children }: { children: React.ReactNode }) {
  const [milestones, setMilestones] = useState<CareerMilestone[]>(() => {
    const loaded = safeRead<CareerMilestone[]>(STORAGE_KEYS.milestones, DEFAULT_MILESTONES);
    return Array.isArray(loaded) && loaded.length > 0 ? loaded : DEFAULT_MILESTONES;
  });
  const [profile, setProfile] = useState<ResumeProfile>(() =>
    safeRead<ResumeProfile>(STORAGE_KEYS.profile, DEFAULT_PROFILE)
  );
  const [applications, setApplications] = useState<ApplicationRecord[]>(() =>
    safeRead<ApplicationRecord[]>(STORAGE_KEYS.applications, DEFAULT_APPLICATIONS)
  );
  const [activityFeed, setActivityFeed] = useState<ActivityEvent[]>(() =>
    safeRead<ActivityEvent[]>(STORAGE_KEYS.activity, DEFAULT_ACTIVITY)
  );
  const [portfolioProjects, setPortfolioProjects] = useState<PortfolioProject[]>(() =>
    safeRead<PortfolioProject[]>(STORAGE_KEYS.portfolio, DEFAULT_PORTFOLIO_PROJECTS)
  );
  const [notifications, setNotifications] = useState<NotificationSettings>(() =>
    safeRead<NotificationSettings>(STORAGE_KEYS.notifications, DEFAULT_NOTIFICATIONS)
  );
  const [matchWeights, setMatchWeights] = useState<MatchWeights>(() =>
    safeRead<MatchWeights>(STORAGE_KEYS.weights, DEFAULT_MATCH_WEIGHTS)
  );
  const [savedJobIds, setSavedJobIds] = useState<string[]>(() =>
    safeRead<string[]>(STORAGE_KEYS.savedJobs, ['job-stripe-staff-ui'])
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
      safeRead<{ currency: CurrencyFormat; speed: AnimationSpeed; portfolioTheme: PortfolioTheme }>(
        STORAGE_KEYS.settings,
        { currency: 'INR_LPA', speed: 'normal', portfolioTheme: 'obsidian-grid' }
      ),
    []
  );
  const [currency, setCurrency] = useState<CurrencyFormat>(initSettings.currency);
  const [speed, setSpeed] = useState<AnimationSpeed>(initSettings.speed);
  const [portfolioTheme, setPortfolioTheme] = useState<PortfolioTheme>(
    initSettings.portfolioTheme ?? 'obsidian-grid'
  );
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [myCareerSubTab, setMyCareerSubTab] = useState<MyCareerSubTab>('resume');
  const [shellPreview, setShellPreview] = useState<ShellPreviewMode>('auto');
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [lastScanLabel, setLastScanLabel] = useState('Today · preview dataset');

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
  useEffect(() => safeWrite(STORAGE_KEYS.activity, activityFeed), [activityFeed]);
  useEffect(() => safeWrite(STORAGE_KEYS.portfolio, portfolioProjects), [portfolioProjects]);
  useEffect(() => safeWrite(STORAGE_KEYS.notifications, notifications), [notifications]);
  useEffect(() => safeWrite(STORAGE_KEYS.weights, matchWeights), [matchWeights]);
  useEffect(() => safeWrite(STORAGE_KEYS.savedJobs, savedJobIds), [savedJobIds]);
  useEffect(() => safeWrite(STORAGE_KEYS.skippedJobs, skippedJobIds), [skippedJobIds]);
  useEffect(() => safeWrite(STORAGE_KEYS.tailoredMap, tailoredResumes), [tailoredResumes]);
  useEffect(() => safeWrite(STORAGE_KEYS.isSampleData, isSampleData), [isSampleData]);
  useEffect(() => safeWrite(STORAGE_KEYS.settings, { currency, speed, portfolioTheme }), [
    currency,
    speed,
    portfolioTheme,
  ]);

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
    toastTimerRef.current = window.setTimeout(() => setToast(null), onUndo ? 5500 : 3000);
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast(null);
  }, []);

  const metrics = useMemo(() => computeMilestoneMetrics(milestones), [milestones]);
  const overallStats = useMemo(() => computeOverallStats(milestones), [milestones]);
  const jobs = SAMPLE_MATCHED_JOBS;

  const scoredJobs = useMemo<ScoredJob[]>(() => {
    return jobs
      .map((job) => ({
        job,
        match: computeJobMatch(job, milestones, profile, filters, matchWeights),
      }))
      .sort((a, b) => b.match.total - a.match.total);
  }, [jobs, milestones, profile, filters, matchWeights]);

  const filteredJobs = useMemo<ScoredJob[]>(() => {
    const q = filters.searchQuery.trim().toLowerCase();
    const cityQ = filters.city.trim().toLowerCase();
    const companyQ = filters.company.trim().toLowerCase();
    return scoredJobs.filter(({ job, match }) => {
      if (job.salaryMax < filters.minSalary) return false;
      if (job.salaryMin > filters.maxSalary) return false;
      if (match.total < filters.minMatchScore) return false;
      if (filters.workMode !== 'All' && job.workMode !== filters.workMode) return false;
      if (filters.roleLevel !== 'All' && job.level !== filters.roleLevel) return false;
      if (filters.employmentType !== 'All' && job.employmentType !== filters.employmentType) return false;
      if (filters.country !== 'All' && job.country !== filters.country) return false;
      if (filters.state !== 'All' && job.state !== filters.state) return false;
      if (cityQ && !job.city.toLowerCase().includes(cityQ) && !job.location.toLowerCase().includes(cityQ)) return false;
      if (companyQ && !job.company.toLowerCase().includes(companyQ)) return false;
      if (job.postedDaysAgo > filters.freshnessDays) return false;
      if (job.minYearsExp > filters.maxExperience) return false;
      if (filters.selectedSkills.length > 0) {
        const allKw = [...job.requiredSkills, ...job.preferredSkills].map((k) => k.toLowerCase());
        if (!filters.selectedSkills.some((s) => allKw.includes(s.toLowerCase()))) return false;
      }
      if (q) {
        const hay = `${job.company} ${job.role} ${job.location} ${job.requiredSkills.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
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
    () => applications.filter((a) => a.approvalStatus === 'Pending review').length,
    [applications]
  );

  const liveSignalText = useMemo(() => {
    const count = filteredJobs.length;
    if (count === 0) {
      return 'No roles match current filters · Widen salary or match score thresholds.';
    }
    const avgFit = Math.round(filteredJobs.reduce((sum, x) => sum + x.match.total, 0) / count);
    const pos = filteredJobs
      .map((x) => x.match.projectedJumpPercent)
      .filter((v): v is number => v !== null && v > 0);
    const avgJump = pos.length > 0 ? Math.round(pos.reduce((a, b) => a + b, 0) / pos.length) : 0;
    return `${count} preview ${count === 1 ? 'role matches' : 'roles match'} ${avgFit}% avg fit · +${avgJump}% avg projected jump · ${pendingApprovalCount} pending approval`;
  }, [filteredJobs, pendingApprovalCount]);

  const resetFilters = useCallback(() => setFilters(DEFAULT_FILTERS), []);

  const runManualDiscovery = useCallback(() => {
    const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setLastScanLabel(`Scanned at ${now} · preview catalog`);
    logActivity(
      'Manual discovery check completed',
      `Evaluated ${jobs.length} preview roles using your active weighted preferences`,
      'discovery'
    );
    showToast(`Discovery refreshed · ${filteredJobs.length} roles match your criteria`);
  }, [jobs.length, filteredJobs.length, logActivity, showToast]);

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
      logActivity(
        isNew ? `Added ${milestone.company}` : `Updated ${milestone.company}`,
        `${milestone.role} synced with Career Journey Graph`,
        'graph'
      );
      showToast(isNew ? `Added ${milestone.company}` : `Updated ${milestone.company}`);
    },
    [logActivity, showToast]
  );

  const deleteMilestone = useCallback(
    (id: string) => {
      const snapshot = milestones;
      const target = milestones.find((m) => m.id === id);
      if (!target) return;
      setMilestones((prev) => prev.filter((m) => m.id !== id));
      logActivity(`Removed ${target.company}`, 'Deleted milestone from career history', 'graph');
      showToast(`Removed ${target.company}`, () => setMilestones(snapshot));
    },
    [milestones, logActivity, showToast]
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
    (result: ParsedResumeResult) => {
      setMilestones(result.milestones);
      setProfile((prev) => ({
        ...prev,
        ...result.profilePatch,
        coreSkills: result.extractedSkills.length > 0 ? result.extractedSkills : prev.coreSkills,
      }));
      setIsSampleData(false);
      setSelectedMilestoneIndex(Math.max(0, result.milestones.length - 1));
      setImportModalOpen(false);
      setActiveTab('home');
      logActivity(
        'Resume imported & parsed',
        `Extracted ${result.milestones.length} work milestones from ${result.sourceLabel}`,
        'resume'
      );
      showToast(`Career Journey updated from ${result.sourceLabel}`);
    },
    [logActivity, showToast]
  );

  const restoreDefaults = useCallback(() => {
    const prevM = milestones;
    setMilestones(DEFAULT_MILESTONES);
    setProfile(DEFAULT_PROFILE);
    setApplications(DEFAULT_APPLICATIONS);
    setActivityFeed(DEFAULT_ACTIVITY);
    setPortfolioProjects(DEFAULT_PORTFOLIO_PROJECTS);
    setNotifications(DEFAULT_NOTIFICATIONS);
    setMatchWeights(DEFAULT_MATCH_WEIGHTS);
    setFilters(DEFAULT_FILTERS);
    setIsSampleData(true);
    setSelectedMilestoneIndex(DEFAULT_MILESTONES.length - 1);
    setSelectedApplicationId(DEFAULT_APPLICATIONS[0]?.id ?? null);
    setManageHistoryOpen(false);
    showToast('Restored sample preview data', () => setMilestones(prevM));
  }, [milestones, showToast]);

  const clearAllData = useCallback(() => {
    Object.values(STORAGE_KEYS).forEach((k) => {
      try {
        window.localStorage.removeItem(k);
      } catch {
        // Ignore
      }
    });
    setMilestones([]);
    setApplications([]);
    setPortfolioProjects([]);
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
        syncedToGraph: false,
      };
      setApplications((prev) => [rec, ...prev]);
      setSelectedApplicationId(rec.id);
      logActivity(
        `Prepared ${scored.job.company} application`,
        `${scored.match.total}% match · awaiting your version approval`,
        'approval'
      );
      return rec;
    },
    [applications, scoredJobs, getOrCreateTailoredResume, profile, milestones, logActivity]
  );

  // Explicit version-locked approval
  const approveApplication = useCallback(
    (appId: string) => {
      const target = applications.find((a) => a.id === appId);
      if (!target) return;
      const today = new Date().toISOString().slice(0, 10);
      setApplications((prev) =>
        prev.map((a) =>
          a.id === appId
            ? {
                ...a,
                approvalStatus: 'Approved',
                approvedVersion: a.versionNumber,
                approvalRevokedReason: undefined,
                updatedAt: today,
              }
            : a
        )
      );
      logActivity(
        `Approved ${target.company} (v${target.versionNumber})`,
        'Exact application version locked and authorized for submission',
        'approval'
      );
      showToast(`${target.company} v${target.versionNumber} approved & locked`);
    },
    [applications, logActivity, showToast]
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
                approvalStatus: wasApproved ? 'Pending review' : a.approvalStatus,
                approvalRevokedReason: wasApproved
                  ? `Edited after v${a.versionNumber} approval — re-approval required before submission.`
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
        showToast(`Edit detected — ${target.company} approval revoked (now v${nextVersion})`);
      }
    },
    [applications, logActivity, showToast]
  );

  const submitApprovedApplication = useCallback(
    (appId: string) => {
      const target = applications.find((a) => a.id === appId);
      if (!target) return;
      if (target.approvalStatus !== 'Approved' || target.approvedVersion !== target.versionNumber) {
        showToast('Explicit approval of this exact version is required before submission.');
        return;
      }
      const today = new Date().toISOString().slice(0, 10);
      setApplications((prev) =>
        prev.map((a) =>
          a.id === appId
            ? { ...a, approvalStatus: 'Applied', stage: 'Applied', appliedAt: today, updatedAt: today }
            : a
        )
      );
      logActivity(
        `Submitted ${target.company} (v${target.versionNumber})`,
        `Logged via ${target.channel} (preview simulation)`,
        'approval'
      );
      showToast(`Authorized & submitted ${target.company} (preview simulation)`);
    },
    [applications, logActivity, showToast]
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
      if (selectedApplicationId === appId) {
        setSelectedApplicationId(applications.find((a) => a.id !== appId)?.id ?? null);
      }
      if (target) {
        logActivity(`Deleted ${target.company} record`, target.role, 'system');
        showToast(`Deleted ${target.company}`, () => setApplications(snapshot));
      }
    },
    [applications, selectedApplicationId, logActivity, showToast]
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
        matchScore: scored?.match.total ?? 88,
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
        syncedToGraph: false,
      };

      setApplications((prev) => [record, ...prev.filter((a) => a.jobId !== job.id)]);
      setSelectedApplicationId(record.id);
      if (resume) {
        setTailoredResumes((prev) => ({ ...prev, [job.id]: { ...resume, locked: true } }));
      }
      logActivity(`Applied to ${job.company}`, `${record.matchScore}% fit · submitted via pre-flight`, 'approval');
      showToast(`Applied to ${job.company} · Logged in Applications`);
      return record;
    },
    [scoredJobs, getOrCreateTailoredResume, profile.summary, logActivity, showToast]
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
          skills: jobMatch?.requiredSkills ?? ['TypeScript', 'React', 'System Design'],
          responsibilities: [
            `Accepted offer via CareerChoice (${targetApp.matchScore}% Fit).`,
            'Transitioning directly into the new role trajectory.',
          ],
          projects: jobMatch?.highlights.slice(0, 2) ?? [],
          insight: `Offer accepted! Trajectory automatically updated from your ${targetApp.company} application.`,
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
    [applications, jobs, logActivity, showToast]
  );

  const addPortfolioProject = useCallback(
    (p: Omit<PortfolioProject, 'id'>) => {
      setPortfolioProjects((prev) => [{ ...p, id: `proj-${Date.now()}` }, ...prev]);
      showToast('Added project to portfolio');
    },
    [showToast]
  );

  const updatePortfolioProject = useCallback((id: string, patch: Partial<PortfolioProject>) => {
    setPortfolioProjects((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  }, []);

  const deletePortfolioProject = useCallback(
    (id: string) => {
      setPortfolioProjects((prev) => prev.filter((p) => p.id !== id));
      showToast('Removed portfolio project');
    },
    [showToast]
  );

  const openPreflightForJob = useCallback((jobId: string) => {
    setActivePreflightJobId(jobId);
  }, []);

  const closePreflight = useCallback(() => {
    setActivePreflightJobId(null);
  }, []);

  const value: CareerContextValue = {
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
    portfolioProjects,
    portfolioTheme,
    setPortfolioTheme,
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
    myCareerSubTab,
    setMyCareerSubTab,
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
    approveApplication,
    editApplicationContent,
    submitApprovedApplication,
    setApplicationApprovalStatus,
    deleteApplication,
    submitApplication,
    updateApplicationStage,
    addPortfolioProject,
    updatePortfolioProject,
    deletePortfolioProject,
    toast,
    showToast,
    dismissToast,
    liveSignalText,
    pendingApprovalCount,
  };

  return <CareerContext.Provider value={value}>{children}</CareerContext.Provider>;
}

export function useCareerStore(): CareerContextValue {
  const ctx = useContext(CareerContext);
  if (!ctx) throw new Error('useCareerStore must be used inside CareerProvider');
  return ctx;
}

import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  AnimationSpeed,
  ApplicationRecord,
  CareerMilestone,
  CurrencyFormat,
  LivePlatformId,
  MatchWeights,
  NotificationSettings,
  PortfolioCaseStudy,
  PublicPortfolio,
  ResumeProfile,
  ResumeTemplateId,
  ResumeTrack,
  SavedBoardWatch,
} from '../types/career';

function safeId(raw: string, fallbackPrefix = 'item'): string {
  const cleaned = String(raw || '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
  return cleaned || `${fallbackPrefix}-${Date.now()}`;
}

function trunc(raw: unknown, maxLen: number): string {
  return String(raw ?? '').slice(0, maxLen);
}

function truncList(raw: unknown, maxItems: number, maxLen = 120): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .slice(0, maxItems)
    .map((v) => v.slice(0, maxLen));
}

export interface WorkspacePayload {
  profile: ResumeProfile;
  currency: CurrencyFormat;
  speed: AnimationSpeed;
  notifications: NotificationSettings;
  matchWeights: MatchWeights;
  connectedPlatforms: LivePlatformId[];
  savedWatchlist: SavedBoardWatch[];
  resumeTemplate: ResumeTemplateId;
  publishedPortfolioSlug: string | null;
  savedJobIds: string[];
  skippedJobIds: string[];
  isSampleData: boolean;
}

export interface LoadedCloudState {
  hasWorkspace: boolean;
  workspace: Partial<WorkspacePayload> | null;
  milestones: CareerMilestone[];
  applications: ApplicationRecord[];
  resumeTracks: ResumeTrack[];
  caseStudies: PortfolioCaseStudy[];
}

export async function ensureUserAccountDoc(
  fbUser: User
): Promise<{ onboardingCompleted: boolean }> {
  const uid = safeId(fbUser.uid, 'user');
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);

  try {
    const snap = await getDoc(ref);
    const displayName = trunc(fbUser.displayName || fbUser.email?.split('@')[0] || 'Candidate', 120);
    const email = trunc(fbUser.email || 'user@example.com', 254);
    const photoURL = fbUser.photoURL ? trunc(fbUser.photoURL, 512) : null;

    if (!snap.exists()) {
      const payload: Record<string, unknown> = {
        uid,
        email,
        displayName,
        plan: 'Starter',
        onboardingCompleted: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (photoURL) payload.photoURL = photoURL;
      await setDoc(ref, payload);
      return { onboardingCompleted: false };
    }

    const data = snap.data();
    const updatePayload: Record<string, unknown> = {
      uid,
      email,
      displayName,
      plan: data.plan || 'Starter',
      onboardingCompleted: Boolean(data.onboardingCompleted),
      createdAt: data.createdAt,
      updatedAt: serverTimestamp(),
    };
    if (photoURL) updatePayload.photoURL = photoURL;
    await setDoc(ref, updatePayload);
    return { onboardingCompleted: Boolean(data.onboardingCompleted) };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserOnboardingStatus(
  uid: string,
  completed: boolean
): Promise<void> {
  const cleanUid = safeId(uid, 'user');
  const path = `users/${cleanUid}`;
  const ref = doc(db, 'users', cleanUid);
  try {
    await setDoc(
      ref,
      {
        onboardingCompleted: completed,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

function serializeWorkspace(uid: string, ws: WorkspacePayload) {
  const safeProfile = {
    fullName: trunc(ws.profile.fullName, 120),
    headline: trunc(ws.profile.headline, 180),
    email: trunc(ws.profile.email, 254),
    phone: trunc(ws.profile.phone, 40),
    location: trunc(ws.profile.location, 120),
    summary: trunc(ws.profile.summary, 4000),
    portfolioUrl: trunc(ws.profile.portfolioUrl, 300),
    githubUrl: trunc(ws.profile.githubUrl || '', 300),
    linkedinUrl: trunc(ws.profile.linkedinUrl || '', 300),
    certifications: truncList(ws.profile.certifications, 15, 100),
    languages: truncList(ws.profile.languages, 10, 40),
    autoFillVault: {
      noticePeriod: trunc(ws.profile.autoFillVault?.noticePeriod || '', 40),
      expectedSalary: trunc(ws.profile.autoFillVault?.expectedSalary || '', 40),
      workAuthorization: trunc(ws.profile.autoFillVault?.workAuthorization || '', 80),
      currentCompany: trunc(ws.profile.autoFillVault?.currentCompany || '', 80),
      preferredLocation: trunc(ws.profile.autoFillVault?.preferredLocation || '', 80),
    },
    coreSkills: truncList(ws.profile.coreSkills, 40, 80),
    targetRoles: truncList(ws.profile.targetRoles, 10, 100),
    yearsExperience: typeof ws.profile.yearsExperience === 'number' ? ws.profile.yearsExperience : 0,
  };

  return {
    ownerId: uid,
    profile: safeProfile,
    currency: ws.currency === 'USD_K' ? 'USD_K' : 'INR_LPA',
    speed: ['slow', 'normal', 'fast'].includes(ws.speed) ? ws.speed : 'normal',
    notifications: {
      schedule: ws.notifications.schedule || 'manual',
      dailyAlerts: Boolean(ws.notifications.dailyAlerts),
      weeklySummary: Boolean(ws.notifications.weeklySummary),
      monthlySummary: Boolean(ws.notifications.monthlySummary),
      expiryAlerts: Boolean(ws.notifications.expiryAlerts),
      followUpAfterDays: Math.min(30, Math.max(1, Number(ws.notifications.followUpAfterDays) || 3)),
      autoCloseAfterDays: Math.min(60, Math.max(3, Number(ws.notifications.autoCloseAfterDays) || 14)),
      closedResetHours: Math.min(168, Math.max(12, Number(ws.notifications.closedResetHours) || 48)),
      lastAutoDiscoveryAt: trunc(ws.notifications.lastAutoDiscoveryAt || '', 40),
      lastDigestSummary: trunc(ws.notifications.lastDigestSummary || '', 240),
      channels: {
        inApp: Boolean(ws.notifications.channels?.inApp),
        browserPush: Boolean(ws.notifications.channels?.browserPush),
        email: Boolean(ws.notifications.channels?.email),
        whatsappConsent: Boolean(ws.notifications.channels?.whatsappConsent),
      },
    },
    matchWeights: {
      skills: Number(ws.matchWeights.skills) || 35,
      experience: Number(ws.matchWeights.experience) || 20,
      role: Number(ws.matchWeights.role) || 20,
      location: Number(ws.matchWeights.location) || 15,
      compensation: Number(ws.matchWeights.compensation) || 10,
    },
    connectedPlatforms: truncList(ws.connectedPlatforms, 10, 32),
    savedWatchlist: (ws.savedWatchlist || []).slice(0, 30).map((b) => ({
      id: safeId(b.id, 'w'),
      provider: b.provider,
      slug: trunc(b.slug, 80),
      label: trunc(b.label, 80),
    })),
    resumeTemplate: ['classic-ats', 'modern-clean', 'executive'].includes(ws.resumeTemplate)
      ? ws.resumeTemplate
      : 'classic-ats',
    publishedPortfolioSlug: trunc(ws.publishedPortfolioSlug || '', 80),
    savedJobIds: truncList(ws.savedJobIds, 100, 120),
    skippedJobIds: truncList(ws.skippedJobIds, 100, 120),
    isSampleData: Boolean(ws.isSampleData),
  };
}

export async function saveWorkspaceToCloud(
  uid: string,
  ws: WorkspacePayload
): Promise<void> {
  const cleanUid = safeId(uid, 'user');
  const path = `users/${cleanUid}/workspace/main`;
  const ref = doc(db, 'users', cleanUid, 'workspace', 'main');
  try {
    const existingSnap = await getDoc(ref);
    const body = serializeWorkspace(cleanUid, ws);
    if (!existingSnap.exists()) {
      await setDoc(ref, {
        ...body,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...body,
        createdAt: existingSnap.data().createdAt,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function serializeMilestone(uid: string, m: CareerMilestone) {
  const id = safeId(m.id, 'ms');
  const base: Record<string, unknown> = {
    id,
    ownerId: uid,
    company: trunc(m.company || 'Company', 120),
    role: trunc(m.role || 'Role', 120),
    employmentType: m.employmentType || 'Full-time',
    startDate: trunc(m.startDate, 16),
    endDate: m.endDate ? trunc(m.endDate, 16) : null,
    isCurrent: Boolean(m.isCurrent),
    salary: typeof m.salary === 'number' && Number.isFinite(m.salary) ? m.salary : null,
    location: trunc(m.location || '', 120),
    monogram: trunc(m.monogram || 'CC', 4),
    accentColor: trunc(m.accentColor || '#4DA3FF', 16),
    skills: truncList(m.skills, 40, 80),
    responsibilities: truncList(m.responsibilities, 25, 400),
    projects: truncList(m.projects, 25, 400),
    insight: trunc(m.insight || '', 600),
  };
  return { id, body: base };
}

export async function saveMilestoneToCloud(uid: string, m: CareerMilestone): Promise<void> {
  const cleanUid = safeId(uid, 'user');
  const { id, body } = serializeMilestone(cleanUid, m);
  const path = `users/${cleanUid}/milestones/${id}`;
  const ref = doc(db, 'users', cleanUid, 'milestones', id);
  try {
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, {
        ...body,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...body,
        createdAt: existingSnap.data().createdAt,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteMilestoneFromCloud(uid: string, milestoneId: string): Promise<void> {
  const cleanUid = safeId(uid, 'user');
  const cleanId = safeId(milestoneId, 'ms');
  const path = `users/${cleanUid}/milestones/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'users', cleanUid, 'milestones', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function serializeApplication(uid: string, app: ApplicationRecord) {
  const id = safeId(app.id, 'app');
  const body: Record<string, unknown> = {
    id,
    ownerId: uid,
    jobId: trunc(app.jobId, 128),
    company: trunc(app.company || 'Company', 120),
    monogram: trunc(app.monogram || 'CC', 4),
    accentColor: trunc(app.accentColor || '#4DA3FF', 16),
    role: trunc(app.role || 'Role', 140),
    level: app.level || 'Mid-Level',
    workMode: app.workMode || 'Remote',
    location: trunc(app.location || '', 160),
    salaryMin: Number(app.salaryMin) || 0,
    salaryMax: Number(app.salaryMax) || 0,
    matchScore: Math.max(0, Math.min(100, Number(app.matchScore) || 0)),
    channel: trunc(app.channel || 'Direct Employer Portal', 64),
    approvalStatus: app.approvalStatus || 'Pending review',
    stage: app.stage || 'Applied',
    versionNumber: Math.max(1, Number(app.versionNumber) || 1),
    approvedVersion: typeof app.approvedVersion === 'number' ? app.approvedVersion : null,
    sha256Hash: app.sha256Hash ? trunc(app.sha256Hash, 128) : null,
    approvalRevokedReason: app.approvalRevokedReason ? trunc(app.approvalRevokedReason, 240) : null,
    pausedVerificationReason: app.pausedVerificationReason ? trunc(app.pausedVerificationReason, 64) : null,
    appliedAt: app.appliedAt ? trunc(app.appliedAt, 40) : null,
    updatedAtLabel: trunc(app.updatedAt || new Date().toISOString().slice(0, 10), 40),
    resumeVersion: trunc(app.resumeVersion || '', 120),
    tailoredSummary: trunc(app.tailoredSummary || '', 4000),
    coverLetter: trunc(app.coverLetter || '', 8000),
    formResponses: (app.formResponses || []).slice(0, 20).map((r) => ({
      question: trunc(r.question, 500),
      answer: trunc(r.answer, 2000),
    })),
    emailSubject: trunc(app.emailSubject || '', 300),
    emailBody: trunc(app.emailBody || '', 8000),
    recruiterName: app.recruiterName ? trunc(app.recruiterName, 120) : null,
    recruiterEmail: app.recruiterEmail ? trunc(app.recruiterEmail, 254) : null,
    recruiterNotes: app.recruiterNotes ? trunc(app.recruiterNotes, 2000) : null,
    followUpDate: app.followUpDate ? trunc(app.followUpDate, 32) : null,
    followUpDraftSubject: app.followUpDraftSubject ? trunc(app.followUpDraftSubject, 240) : null,
    followUpDraftBody: app.followUpDraftBody ? trunc(app.followUpDraftBody, 4000) : null,
    followUpCount: typeof app.followUpCount === 'number' && Number.isFinite(app.followUpCount) ? Math.max(0, Math.round(app.followUpCount)) : null,
    lastFollowUpSentAt: app.lastFollowUpSentAt ? trunc(app.lastFollowUpSentAt, 40) : null,
    closedAt: app.closedAt ? trunc(app.closedAt, 40) : null,
    archivedAt: app.archivedAt ? trunc(app.archivedAt, 40) : null,
    waitExtendedUntil: app.waitExtendedUntil ? trunc(app.waitExtendedUntil, 40) : null,
    lastReplyCheckedAt: app.lastReplyCheckedAt ? trunc(app.lastReplyCheckedAt, 40) : null,
    interviewDate: app.interviewDate ? trunc(app.interviewDate, 40) : null,
    platformSource: app.platformSource ? trunc(app.platformSource, 40) : null,
    offeredSalaryMin:
      typeof app.offeredSalaryMin === 'number' && Number.isFinite(app.offeredSalaryMin)
        ? app.offeredSalaryMin
        : null,
    offeredSalaryMax:
      typeof app.offeredSalaryMax === 'number' && Number.isFinite(app.offeredSalaryMax)
        ? app.offeredSalaryMax
        : null,
    offeredCurrency: app.offeredCurrency === 'USD_K' ? 'USD_K' : app.offeredCurrency === 'INR_LPA' ? 'INR_LPA' : null,
    offeredCompensationNotes: app.offeredCompensationNotes
      ? trunc(app.offeredCompensationNotes, 600)
      : null,
    offeredAt: app.offeredAt ? trunc(app.offeredAt, 40) : null,
    applyUrl: app.applyUrl ? trunc(app.applyUrl, 512) : null,
    source: app.source ? trunc(app.source, 32) : null,
    downloadedPackAt: app.downloadedPackAt ? trunc(app.downloadedPackAt, 40) : null,
    auditReceipt: app.auditReceipt
      ? {
          receiptId: trunc(app.auditReceipt.receiptId, 80),
          applicationId: trunc(app.auditReceipt.applicationId, 120),
          company: trunc(app.auditReceipt.company, 120),
          role: trunc(app.auditReceipt.role, 140),
          versionNumber: Number(app.auditReceipt.versionNumber) || 1,
          sha256Hash: trunc(app.auditReceipt.sha256Hash, 128),
          approvedAt: trunc(app.auditReceipt.approvedAt, 40),
          exportedAt: trunc(app.auditReceipt.exportedAt, 40),
          channel: trunc(app.auditReceipt.channel, 64),
          fileName: trunc(app.auditReceipt.fileName, 160),
          note: trunc(app.auditReceipt.note, 400),
        }
      : null,
    syncedToGraph: Boolean(app.syncedToGraph),
  };
  return { id, body };
}

export async function saveApplicationToCloud(
  uid: string,
  app: ApplicationRecord
): Promise<void> {
  const cleanUid = safeId(uid, 'user');
  const { id, body } = serializeApplication(cleanUid, app);
  const path = `users/${cleanUid}/applications/${id}`;
  const ref = doc(db, 'users', cleanUid, 'applications', id);
  try {
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, {
        ...body,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...body,
        createdAt: existingSnap.data().createdAt,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteApplicationFromCloud(uid: string, appId: string): Promise<void> {
  const cleanUid = safeId(uid, 'user');
  const cleanId = safeId(appId, 'app');
  const path = `users/${cleanUid}/applications/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'users', cleanUid, 'applications', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveResumeTrackToCloud(uid: string, track: ResumeTrack): Promise<void> {
  const cleanUid = safeId(uid, 'user');
  const id = safeId(track.id, 'trk');
  const path = `users/${cleanUid}/resumeTracks/${id}`;
  const ref = doc(db, 'users', cleanUid, 'resumeTracks', id);
  const body = {
    id,
    ownerId: cleanUid,
    label: trunc(track.label || 'Track', 100),
    targetRole: trunc(track.targetRole || '', 140),
    summary: trunc(track.summary || '', 4000),
    highlightedSkills: truncList(track.highlightedSkills, 30, 80),
  };
  try {
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, { ...body, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    } else {
      await setDoc(ref, {
        ...body,
        createdAt: existingSnap.data().createdAt,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteResumeTrackFromCloud(uid: string, trackId: string): Promise<void> {
  const cleanUid = safeId(uid, 'user');
  const cleanId = safeId(trackId, 'trk');
  const path = `users/${cleanUid}/resumeTracks/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'users', cleanUid, 'resumeTracks', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveCaseStudyToCloud(uid: string, cs: PortfolioCaseStudy): Promise<void> {
  const cleanUid = safeId(uid, 'user');
  const id = safeId(cs.id, 'cs');
  const path = `users/${cleanUid}/caseStudies/${id}`;
  const ref = doc(db, 'users', cleanUid, 'caseStudies', id);
  const body = {
    id,
    ownerId: cleanUid,
    title: trunc(cs.title || 'Case Study', 160),
    company: trunc(cs.company || '', 120),
    role: trunc(cs.role || '', 120),
    problem: trunc(cs.problem || '', 3000),
    approach: trunc(cs.approach || '', 3000),
    outcome: trunc(cs.outcome || '', 2000),
    tags: truncList(cs.tags, 15, 60),
  };
  try {
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, { ...body, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    } else {
      await setDoc(ref, {
        ...body,
        createdAt: existingSnap.data().createdAt,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCaseStudyFromCloud(uid: string, studyId: string): Promise<void> {
  const cleanUid = safeId(uid, 'user');
  const cleanId = safeId(studyId, 'cs');
  const path = `users/${cleanUid}/caseStudies/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'users', cleanUid, 'caseStudies', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Publishes strictly salary-free, email-free, phone-free public portfolio snapshot
export async function publishPublicPortfolioToCloud(
  uid: string,
  portfolio: PublicPortfolio
): Promise<void> {
  const cleanUid = safeId(uid, 'user');
  const cleanSlug = safeId(portfolio.slug.toLowerCase(), 'candidate').slice(0, 80);
  const path = `publicPortfolios/${cleanSlug}`;
  const ref = doc(db, 'publicPortfolios', cleanSlug);

  const sanitizedBody: Record<string, unknown> = {
    slug: cleanSlug,
    ownerId: cleanUid,
    publishedAt: trunc(portfolio.publishedAt || new Date().toISOString(), 40),
    theme: ['obsidian-grid', 'cobalt-glass', 'emerald-minimal'].includes(portfolio.theme)
      ? portfolio.theme
      : 'obsidian-grid',
    fullName: trunc(portfolio.fullName || 'Candidate', 120),
    headline: trunc(portfolio.headline || '', 180),
    location: trunc(portfolio.location || '', 120),
    summary: trunc(portfolio.summary || '', 4000),
    skills: truncList(portfolio.skills, 40, 80),
    milestones: (portfolio.milestones || []).slice(0, 25).map((m) => ({
      company: trunc(m.company, 120),
      role: trunc(m.role, 120),
      employmentType: m.employmentType,
      startDate: trunc(m.startDate, 16),
      endDate: m.endDate ? trunc(m.endDate, 16) : null,
      isCurrent: Boolean(m.isCurrent),
      location: trunc(m.location || '', 120),
      monogram: trunc(m.monogram, 4),
      accentColor: trunc(m.accentColor, 16),
      skills: truncList(m.skills, 25, 80),
      responsibilities: truncList(m.responsibilities, 15, 300),
      projects: truncList(m.projects, 15, 300),
    })),
    caseStudies: (portfolio.caseStudies || []).slice(0, 20).map((cs) => ({
      id: safeId(cs.id, 'cs'),
      title: trunc(cs.title, 160),
      company: trunc(cs.company, 120),
      role: trunc(cs.role, 120),
      problem: trunc(cs.problem, 2000),
      approach: trunc(cs.approach, 2000),
      outcome: trunc(cs.outcome, 1500),
      tags: truncList(cs.tags, 10, 60),
      createdAt: trunc(cs.createdAt, 40),
    })),
    openToRoles: truncList(portfolio.openToRoles, 10, 100),
    allowAiTwin: Boolean(portfolio.allowAiTwin),
    education: (portfolio.education || []).slice(0, 12).map((edu) => ({
      id: safeId(edu.id, 'edu'),
      level: ['school', 'college', 'certification'].includes(edu.level) ? edu.level : 'college',
      institution: trunc(edu.institution, 140),
      degree: trunc(edu.degree, 120),
      field: trunc(edu.field, 120),
      startYear: trunc(edu.startYear, 10),
      endYear: trunc(edu.endYear, 10),
      highlights: trunc(edu.highlights, 360),
    })),
  };
  if (portfolio.portfolioUrl) {
    sanitizedBody.portfolioUrl = trunc(portfolio.portfolioUrl, 300);
  }

  try {
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, {
        ...sanitizedBody,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...sanitizedBody,
        createdAt: existingSnap.data().createdAt,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchPublicPortfolioBySlug(
  slug: string
): Promise<PublicPortfolio | null> {
  const cleanSlug = safeId(slug.toLowerCase(), '');
  if (!cleanSlug || cleanSlug.length < 2) return null;
  const path = `publicPortfolios/${cleanSlug}`;
  try {
    const snap = await getDoc(doc(db, 'publicPortfolios', cleanSlug));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      slug: String(d.slug || cleanSlug),
      publishedAt: String(d.publishedAt || ''),
      theme: (d.theme as PublicPortfolio['theme']) || 'obsidian-grid',
      fullName: String(d.fullName || ''),
      headline: String(d.headline || ''),
      location: String(d.location || ''),
      summary: String(d.summary || ''),
      skills: Array.isArray(d.skills) ? d.skills : [],
      milestones: Array.isArray(d.milestones) ? d.milestones : [],
      education: Array.isArray(d.education) ? d.education : [],
      caseStudies: Array.isArray(d.caseStudies) ? d.caseStudies : [],
      openToRoles: Array.isArray(d.openToRoles) ? d.openToRoles : [],
      portfolioUrl: typeof d.portfolioUrl === 'string' ? d.portfolioUrl : undefined,
      allowAiTwin: Boolean(d.allowAiTwin),
    };
  } catch (error) {
    console.warn(`Public portfolio fetch skipped for ${path}:`, error);
    return null;
  }
}

export async function loadUserCloudState(uid: string): Promise<LoadedCloudState> {
  const cleanUid = safeId(uid, 'user');
  const wsPath = `users/${cleanUid}/workspace/main`;

  try {
    const wsSnap = await getDoc(doc(db, 'users', cleanUid, 'workspace', 'main'));
    const [msSnap, appSnap, trkSnap, csSnap] = await Promise.all([
      getDocs(query(collection(db, 'users', cleanUid, 'milestones'), where('ownerId', '==', cleanUid), limit(50))),
      getDocs(query(collection(db, 'users', cleanUid, 'applications'), where('ownerId', '==', cleanUid), limit(50))),
      getDocs(query(collection(db, 'users', cleanUid, 'resumeTracks'), where('ownerId', '==', cleanUid), limit(30))),
      getDocs(query(collection(db, 'users', cleanUid, 'caseStudies'), where('ownerId', '==', cleanUid), limit(30))),
    ]);

    const milestones: CareerMilestone[] = msSnap.docs
      .map((d) => {
        const x = d.data();
        return {
          id: String(x.id || d.id),
          company: String(x.company || ''),
          role: String(x.role || ''),
          employmentType: x.employmentType || 'Full-time',
          startDate: String(x.startDate || ''),
          endDate: typeof x.endDate === 'string' ? x.endDate : null,
          isCurrent: Boolean(x.isCurrent),
          salary: typeof x.salary === 'number' ? x.salary : null,
          location: typeof x.location === 'string' ? x.location : '',
          monogram: String(x.monogram || 'CC'),
          accentColor: String(x.accentColor || '#4DA3FF'),
          logoDataUrl: null,
          skills: Array.isArray(x.skills) ? x.skills : [],
          responsibilities: Array.isArray(x.responsibilities) ? x.responsibilities : [],
          projects: Array.isArray(x.projects) ? x.projects : [],
          insight: String(x.insight || ''),
        } as CareerMilestone;
      })
      .sort((a, b) => a.startDate.localeCompare(b.startDate));

    const applications: ApplicationRecord[] = appSnap.docs.map((d) => {
      const x = d.data();
      return {
        id: String(x.id || d.id),
        jobId: String(x.jobId || ''),
        company: String(x.company || ''),
        monogram: String(x.monogram || 'CC'),
        accentColor: String(x.accentColor || '#4DA3FF'),
        role: String(x.role || ''),
        level: x.level || 'Mid-Level',
        workMode: x.workMode || 'Remote',
        location: String(x.location || ''),
        salaryMin: Number(x.salaryMin) || 0,
        salaryMax: Number(x.salaryMax) || 0,
        matchScore: Number(x.matchScore) || 0,
        channel: x.channel || 'Direct Employer Portal',
        approvalStatus: x.approvalStatus || 'Pending review',
        stage: x.stage || 'Applied',
        versionNumber: Number(x.versionNumber) || 1,
        approvedVersion: typeof x.approvedVersion === 'number' ? x.approvedVersion : null,
        sha256Hash: typeof x.sha256Hash === 'string' ? x.sha256Hash : null,
        approvalRevokedReason: typeof x.approvalRevokedReason === 'string' ? x.approvalRevokedReason : undefined,
        pausedVerificationReason: (x.pausedVerificationReason as ApplicationRecord['pausedVerificationReason']) || null,
        appliedAt: typeof x.appliedAt === 'string' ? x.appliedAt : null,
        updatedAt: String(x.updatedAtLabel || ''),
        resumeVersion: String(x.resumeVersion || ''),
        tailoredSummary: String(x.tailoredSummary || ''),
        coverLetter: String(x.coverLetter || ''),
        formResponses: Array.isArray(x.formResponses) ? x.formResponses : [],
        emailSubject: String(x.emailSubject || ''),
        emailBody: String(x.emailBody || ''),
        recruiterName: typeof x.recruiterName === 'string' ? x.recruiterName : undefined,
        recruiterEmail: typeof x.recruiterEmail === 'string' ? x.recruiterEmail : undefined,
        recruiterNotes: typeof x.recruiterNotes === 'string' ? x.recruiterNotes : undefined,
        followUpDate: typeof x.followUpDate === 'string' ? x.followUpDate : undefined,
        followUpDraftSubject: typeof x.followUpDraftSubject === 'string' ? x.followUpDraftSubject : undefined,
        followUpDraftBody: typeof x.followUpDraftBody === 'string' ? x.followUpDraftBody : undefined,
        followUpCount: typeof x.followUpCount === 'number' ? x.followUpCount : undefined,
        lastFollowUpSentAt: typeof x.lastFollowUpSentAt === 'string' ? x.lastFollowUpSentAt : undefined,
        closedAt: typeof x.closedAt === 'string' ? x.closedAt : undefined,
        archivedAt: typeof x.archivedAt === 'string' ? x.archivedAt : undefined,
        waitExtendedUntil: typeof x.waitExtendedUntil === 'string' ? x.waitExtendedUntil : undefined,
        lastReplyCheckedAt: typeof x.lastReplyCheckedAt === 'string' ? x.lastReplyCheckedAt : undefined,
        interviewDate: typeof x.interviewDate === 'string' ? x.interviewDate : undefined,
        platformSource: typeof x.platformSource === 'string' ? x.platformSource : undefined,
        offeredSalaryMin: typeof x.offeredSalaryMin === 'number' ? x.offeredSalaryMin : undefined,
        offeredSalaryMax: typeof x.offeredSalaryMax === 'number' ? x.offeredSalaryMax : undefined,
        offeredCurrency: x.offeredCurrency === 'USD_K' || x.offeredCurrency === 'INR_LPA' ? x.offeredCurrency : undefined,
        offeredCompensationNotes: typeof x.offeredCompensationNotes === 'string' ? x.offeredCompensationNotes : undefined,
        offeredAt: typeof x.offeredAt === 'string' ? x.offeredAt : undefined,
        applyUrl: typeof x.applyUrl === 'string' ? x.applyUrl : undefined,
        source: x.source || undefined,
        downloadedPackAt: typeof x.downloadedPackAt === 'string' ? x.downloadedPackAt : null,
        auditReceipt: x.auditReceipt || null,
        syncedToGraph: Boolean(x.syncedToGraph),
      } as ApplicationRecord;
    });

    const resumeTracks: ResumeTrack[] = trkSnap.docs.map((d) => {
      const x = d.data();
      return {
        id: String(x.id || d.id),
        label: String(x.label || ''),
        targetRole: String(x.targetRole || ''),
        summary: String(x.summary || ''),
        highlightedSkills: Array.isArray(x.highlightedSkills) ? x.highlightedSkills : [],
        updatedAt: new Date().toISOString().slice(0, 10),
      };
    });

    const caseStudies: PortfolioCaseStudy[] = csSnap.docs.map((d) => {
      const x = d.data();
      return {
        id: String(x.id || d.id),
        title: String(x.title || ''),
        company: String(x.company || ''),
        role: String(x.role || ''),
        problem: String(x.problem || ''),
        approach: String(x.approach || ''),
        outcome: String(x.outcome || ''),
        tags: Array.isArray(x.tags) ? x.tags : [],
        createdAt: new Date().toISOString().slice(0, 10),
      };
    });

    if (!wsSnap.exists()) {
      return {
        hasWorkspace: false,
        workspace: null,
        milestones,
        applications,
        resumeTracks,
        caseStudies,
      };
    }

    const w = wsSnap.data();
    return {
      hasWorkspace: true,
      workspace: {
        profile: w.profile,
        currency: w.currency,
        speed: w.speed,
        notifications: w.notifications,
        matchWeights: w.matchWeights,
        connectedPlatforms: w.connectedPlatforms,
        savedWatchlist: w.savedWatchlist,
        resumeTemplate: w.resumeTemplate,
        publishedPortfolioSlug: w.publishedPortfolioSlug || null,
        savedJobIds: w.savedJobIds,
        skippedJobIds: w.skippedJobIds,
        isSampleData: Boolean(w.isSampleData),
      },
      milestones,
      applications,
      resumeTracks,
      caseStudies,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, wsPath);
  }
}

export async function seedInitialUserCloudData(
  uid: string,
  ws: WorkspacePayload,
  milestones: CareerMilestone[],
  applications: ApplicationRecord[]
): Promise<void> {
  const cleanUid = safeId(uid, 'user');
  const path = `users/${cleanUid}`;
  try {
    const batch = writeBatch(db);
    const wsRef = doc(db, 'users', cleanUid, 'workspace', 'main');
    batch.set(wsRef, {
      ...serializeWorkspace(cleanUid, ws),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Cap initial seed to <= 6 docs total for quota efficiency
    for (const m of milestones.slice(0, 4)) {
      const { id, body } = serializeMilestone(cleanUid, m);
      batch.set(doc(db, 'users', cleanUid, 'milestones', id), {
        ...body,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const a of applications.slice(0, 3)) {
      const { id, body } = serializeApplication(cleanUid, a);
      batch.set(doc(db, 'users', cleanUid, 'applications', id), {
        ...body,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteAllUserCloudData(
  uid: string,
  publishedSlug?: string | null
): Promise<void> {
  const cleanUid = safeId(uid, 'user');
  const path = `users/${cleanUid}`;
  try {
    const subcollections = ['milestones', 'applications', 'resumeTracks', 'caseStudies'] as const;
    const batch = writeBatch(db);
    for (const colName of subcollections) {
      const snap = await getDocs(
        query(collection(db, 'users', cleanUid, colName), where('ownerId', '==', cleanUid), limit(50))
      );
      snap.docs.forEach((d) => batch.delete(d.ref));
    }
    batch.delete(doc(db, 'users', cleanUid, 'workspace', 'main'));
    if (publishedSlug) {
      const cleanSlug = safeId(publishedSlug.toLowerCase(), '');
      if (cleanSlug) {
        batch.delete(doc(db, 'publicPortfolios', cleanSlug));
      }
    }
    batch.delete(doc(db, 'users', cleanUid));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

import type { CareerMilestone, ResumeProfile } from '../types/career';

export type FieldCheckStatus = 'verified' | 'review' | 'missing';

export interface CrossCheckItem {
  id: string;
  label: string;
  status: FieldCheckStatus;
  detail: string;
}

export interface ResumeCrossCheckReport {
  overallScore: number; // 0..100 readiness
  readyToSave: boolean;
  items: CrossCheckItem[];
  duplicateCompanies: string[];
  invertedDateIndices: number[];
}

/**
 * Deterministic sanity cross-checker run after uploading/parsing a resume
 * so users immediately spot missing contact info, bad dates, education leaks,
 * or empty roles before saving into their profile & career graph.
 */
export function crossCheckParsedResume(
  profile: Partial<ResumeProfile>,
  milestones: CareerMilestone[]
): ResumeCrossCheckReport {
  const items: CrossCheckItem[] = [];
  let points = 0;
  let maxPoints = 0;

  // 1. Name check
  maxPoints += 15;
  if (profile.fullName && profile.fullName.trim().length >= 3) {
    points += 15;
    items.push({ id: 'name', label: 'Full Name', status: 'verified', detail: profile.fullName.trim() });
  } else {
    items.push({ id: 'name', label: 'Full Name', status: 'missing', detail: 'Add your real name before saving.' });
  }

  // 2. Email check
  maxPoints += 15;
  if (profile.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email.trim())) {
    points += 15;
    items.push({ id: 'email', label: 'Email Address', status: 'verified', detail: profile.email.trim() });
  } else {
    items.push({ id: 'email', label: 'Email Address', status: 'missing', detail: 'No valid email detected — recruiters need this.' });
  }

  // 3. Location check
  maxPoints += 10;
  if (profile.location && profile.location.trim().length >= 2) {
    points += 10;
    items.push({ id: 'loc', label: 'Location', status: 'verified', detail: profile.location.trim() });
  } else {
    items.push({ id: 'loc', label: 'Location', status: 'review', detail: 'Missing city/region — helps match remote & local jobs.' });
  }

  // 4. Skills check
  maxPoints += 20;
  const skillCount = profile.coreSkills?.length ?? 0;
  if (skillCount >= 5) {
    points += 20;
    items.push({ id: 'skills', label: 'Core Skills', status: 'verified', detail: `${skillCount} skills extracted.` });
  } else if (skillCount > 0) {
    points += 10;
    items.push({ id: 'skills', label: 'Core Skills', status: 'review', detail: `Only ${skillCount} skills found — add more for sharper matching.` });
  } else {
    items.push({ id: 'skills', label: 'Core Skills', status: 'missing', detail: 'No skills detected — please add your core stack.' });
  }

  // 5. Work milestones check
  maxPoints += 25;
  const realRoles = milestones.filter((m) => m.employmentType !== 'Employment Break');
  if (realRoles.length >= 2) {
    points += 25;
    items.push({ id: 'roles', label: 'Career History', status: 'verified', detail: `${realRoles.length} professional roles parsed.` });
  } else if (realRoles.length === 1) {
    points += 18;
    items.push({ id: 'roles', label: 'Career History', status: 'review', detail: '1 role parsed — verify earlier internships or jobs aren’t missing.' });
  } else {
    items.push({ id: 'roles', label: 'Career History', status: 'missing', detail: 'No work roles found — add at least one role or internship.' });
  }

  // 6. Date sanity & duplicates
  maxPoints += 15;
  const invertedDateIndices: number[] = [];
  const seenCos = new Set<string>();
  const duplicateCompanies: string[] = [];

  milestones.forEach((m, idx) => {
    const key = `${m.company.trim().toLowerCase()}::${m.role.trim().toLowerCase()}`;
    if (seenCos.has(key)) duplicateCompanies.push(m.company);
    seenCos.add(key);
    if (!m.isCurrent && m.endDate && m.endDate < m.startDate) {
      invertedDateIndices.push(idx);
    }
  });

  if (invertedDateIndices.length === 0 && duplicateCompanies.length === 0) {
    points += 15;
    items.push({ id: 'dates', label: 'Date & Duplicate Check', status: 'verified', detail: 'Chronology looks clean with no duplicate roles.' });
  } else {
    const issues: string[] = [];
    if (invertedDateIndices.length > 0) issues.push(`${invertedDateIndices.length} role(s) have end date before start date`);
    if (duplicateCompanies.length > 0) issues.push(`duplicate entries at ${Array.from(new Set(duplicateCompanies)).join(', ')}`);
    items.push({ id: 'dates', label: 'Date & Duplicate Check', status: 'review', detail: issues.join(' · ') });
  }

  // 7. Education leak check
  const eduLeak = milestones.find((m) =>
    /(university|college|high school|b\.?tech|bachelor|master of)/i.test(`${m.company} ${m.role}`)
  );
  if (eduLeak) {
    items.push({
      id: 'edu',
      label: 'Education Filter',
      status: 'review',
      detail: `"${eduLeak.company}" looks like education — remove it so the graph starts at work history.`,
    });
  }

  const overallScore = Math.round((points / Math.max(1, maxPoints)) * 100);
  return {
    overallScore,
    readyToSave: overallScore >= 55 && realRoles.length > 0,
    items,
    duplicateCompanies,
    invertedDateIndices,
  };
}

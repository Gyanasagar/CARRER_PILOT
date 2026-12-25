import type {
  CareerMilestone,
  ComputedMilestoneMetrics,
  CurrencyFormat,
} from '../types/career';

export const STORAGE_KEY = 'careerchoice_journey_milestones_v1';
export const SETTINGS_KEY = 'careerchoice_journey_settings_v1';

export const DEFAULT_MILESTONES: CareerMilestone[] = [
  {
    id: 'startline-tech-labs',
    company: 'StartLine Tech Labs',
    role: 'Software Engineering Intern',
    employmentType: 'Internship',
    startDate: '2023-01',
    endDate: '2023-06',
    isCurrent: false,
    salary: 3.6,
    location: 'Bengaluru, India',
    monogram: 'SL',
    accentColor: '#36E0D0',
    logoDataUrl: null,
    skills: ['JavaScript', 'HTML/CSS', 'React Basics', 'Git', 'REST APIs'],
    responsibilities: [
      'Implemented reusable UI components for customer onboarding flows.',
      'Fixed responsive layout bugs and reduced frontend bundle warnings.',
      'Participated in daily stand-ups, code reviews, and sprint demos.',
    ],
    projects: [
      'Interactive applicant onboarding checklist.',
      'Internal QA bug triage dashboard.',
    ],
    insight:
      'Your first professional role converts classroom theory into shipping habits, code review discipline, and collaborative momentum.',
    quote:
      'Every strong trajectory begins with a single real-world commit and the courage to learn in public.',
  },
  {
    id: 'apex-digital',
    company: 'Apex Digital',
    role: 'Junior Software Developer',
    employmentType: 'Full-time',
    startDate: '2023-07',
    endDate: '2024-12',
    isCurrent: false,
    salary: 11.5,
    location: 'Hyderabad, India',
    monogram: 'AD',
    accentColor: '#4DA3FF',
    logoDataUrl: null,
    skills: ['React', 'TypeScript', 'Node.js', 'PostgreSQL', 'Tailwind CSS'],
    responsibilities: [
      'Built end-to-end client portal features spanning React UI and Node.js APIs.',
      'Collaborated with product designers to standardize the component system.',
      'Wrote integration tests that decreased regression defects across releases.',
    ],
    projects: [
      'Client analytics portal with scheduled PDF reporting.',
      'Role-based workflow engine for partner approvals.',
      'Shared UI component kit used across four web products.',
    ],
    insight:
      'Transitioning from internship to full-time ownership unlocked a +219% compensation jump by delivering production features reliably.',
    quote:
      'Momentum compounds when you stop waiting for instructions and start owning outcomes end to end.',
  },
  {
    id: 'microsoft',
    company: 'Microsoft',
    role: 'Software Engineer',
    employmentType: 'Full-time',
    startDate: '2025-01',
    endDate: '2026-01',
    isCurrent: false,
    salary: 28,
    location: 'Bengaluru, India',
    monogram: 'MS',
    accentColor: '#55E6A5',
    logoDataUrl: null,
    skills: ['React', 'TypeScript', 'Node.js', 'Cloud Computing', 'Azure', 'System Design'],
    responsibilities: [
      'Architected high-density enterprise dashboards serving global teams.',
      'Led frontend performance profiling and state-management simplification.',
      'Mentored two incoming interns on testing, accessibility, and API contracts.',
    ],
    projects: [
      'Enterprise dashboard.',
      'Cloud-based application.',
      'Performance optimization.',
    ],
    insight:
      'Moving into hyperscale engineering sharpened architectural judgment and delivered a +143% package leap from ₹11.5 LPA to ₹28 LPA.',
    quote:
      'Your career is not a straight line. Every experience builds your next opportunity.',
  },
  {
    id: 'google',
    company: 'Google',
    role: 'Senior Software Engineer',
    employmentType: 'Full-time',
    startDate: '2026-02',
    endDate: null,
    isCurrent: true,
    salary: 48,
    location: 'Bengaluru, India',
    monogram: 'GO',
    accentColor: '#9275FF',
    logoDataUrl: null,
    skills: ['Distributed Systems', 'TypeScript', 'Go', 'Performance Engineering', 'Technical Leadership'],
    responsibilities: [
      'Technical lead for real-time visualization and developer workflow surfaces.',
      'Partnered with cross-functional staff engineers to set reliability SLOs.',
      'Guided quarterly roadmap planning, design reviews, and engineer growth.',
    ],
    projects: [
      'Low-latency real-time telemetry workspace.',
      'Cross-product rendering pipeline cutting p95 interaction time by 42%.',
      'Automated design-system accessibility verification suite.',
    ],
    insight:
      'Reaching senior leadership multiplies your impact beyond individual code—shaping teams, standards, and long-term product velocity.',
    quote:
      'Compound skill, compound curiosity, and the ceiling keeps moving higher with every chapter.',
  },
];

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export function parseYearMonth(ym: string | null | undefined): { year: number; month: number } | null {
  if (!ym) return null;
  const match = /^(\d{4})-(\d{2})$/.exec(ym.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) return null;
  return { year, month };
}

export function getCurrentYearMonth(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function formatMonthYear(ym: string | null | undefined, short = false): string {
  const parsed = parseYearMonth(ym);
  if (!parsed) return 'Present';
  const list = short ? SHORT_MONTHS : MONTH_NAMES;
  return `${list[parsed.month - 1]} ${parsed.year}`;
}

export function formatDateRange(milestone: CareerMilestone, short = false): string {
  const start = formatMonthYear(milestone.startDate, short);
  const end = milestone.isCurrent || !milestone.endDate ? 'Present' : formatMonthYear(milestone.endDate, short);
  return `${start} – ${end}`;
}

export function calculateDurationMonths(startDate: string, endDate: string | null, isCurrent: boolean): number {
  const start = parseYearMonth(startDate);
  const end = isCurrent || !endDate ? parseYearMonth(getCurrentYearMonth()) : parseYearMonth(endDate);
  if (!start || !end) return 1;
  const diff = (end.year - start.year) * 12 + (end.month - start.month) + 1;
  return Math.max(1, diff);
}

export function formatDuration(months: number): string {
  if (months < 12) {
    return `${months} ${months === 1 ? 'mo' : 'mos'}`;
  }
  const years = Math.floor(months / 12);
  const rem = months % 12;
  const yLabel = `${years} ${years === 1 ? 'yr' : 'yrs'}`;
  if (rem === 0) return yLabel;
  return `${yLabel} ${rem} ${rem === 1 ? 'mo' : 'mos'}`;
}

export function formatSalary(value: number | null, currency: CurrencyFormat = 'INR_LPA', compact = false): string {
  if (value === null || Number.isNaN(value)) return 'Not disclosed';
  const rounded = Number.isInteger(value) ? value.toString() : value.toFixed(1).replace(/\.0$/, '');
  if (currency === 'USD_K') {
    return compact ? `$${rounded}K` : `$${rounded}K / yr`;
  }
  return compact ? `₹${rounded}L` : `₹${rounded} LPA`;
}

export function computeMilestoneMetrics(milestones: CareerMilestone[]): ComputedMilestoneMetrics[] {
  return milestones.map((m, idx) => {
    const durationMonths = calculateDurationMonths(m.startDate, m.endDate, m.isCurrent);
    const durationLabel = formatDuration(durationMonths);

    // Find most recent preceding non-break milestone with salary
    let prev: CareerMilestone | null = null;
    for (let j = idx - 1; j >= 0; j--) {
      if (milestones[j].employmentType !== 'Employment Break') {
        prev = milestones[j];
        break;
      }
    }

    let previousSalary: number | null = null;
    if (prev && prev.salary !== null) {
      previousSalary = prev.salary;
    } else if (idx > 0) {
      for (let j = idx - 1; j >= 0; j--) {
        if (milestones[j].salary !== null) {
          previousSalary = milestones[j].salary;
          break;
        }
      }
    }

    let growthPercent: number | null = null;
    let absoluteDelta: number | null = null;
    if (
      m.employmentType !== 'Employment Break' &&
      m.salary !== null &&
      previousSalary !== null &&
      previousSalary > 0
    ) {
      absoluteDelta = Number((m.salary - previousSalary).toFixed(2));
      growthPercent = Math.round(((m.salary - previousSalary) / previousSalary) * 100);
    }

    return {
      index: idx,
      durationLabel,
      durationMonths,
      previousSalary,
      previousRole: prev?.role ?? null,
      previousCompany: prev?.company ?? null,
      growthPercent,
      absoluteDelta,
    };
  });
}

export function loadMilestones(): CareerMilestone[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_MILESTONES;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_MILESTONES;
    return parsed.filter(
      (item): item is CareerMilestone =>
        item &&
        typeof item.id === 'string' &&
        typeof item.company === 'string' &&
        typeof item.role === 'string'
    );
  } catch {
    return DEFAULT_MILESTONES;
  }
}

export function saveMilestones(milestones: CareerMilestone[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(milestones));
  } catch {
    // Ignore quota errors silently in restricted contexts
  }
}

export function makeMonogram(name: string): string {
  const cleaned = name.trim().replace(/[^a-zA-Z0-9\s]/g, '');
  if (!cleaned) return 'CO';
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}

export function computeOverallStats(milestones: CareerMilestone[]) {
  const active = milestones.filter((m) => m.employmentType !== 'Employment Break');
  const withSalary = active.filter((m) => typeof m.salary === 'number' && m.salary > 0);
  const startSalary = withSalary[0]?.salary ?? null;
  const currentSalary = withSalary[withSalary.length - 1]?.salary ?? null;

  let totalGrowthPct: number | null = null;
  if (startSalary !== null && currentSalary !== null && startSalary > 0 && withSalary.length >= 2) {
    totalGrowthPct = Math.round(((currentSalary - startSalary) / startSalary) * 100);
  }

  const totalMonths = milestones.reduce(
    (sum, m) => sum + calculateDurationMonths(m.startDate, m.endDate, m.isCurrent),
    0
  );

  const uniqueSkills = new Set<string>();
  milestones.forEach((m) => m.skills.forEach((s) => uniqueSkills.add(s.trim().toLowerCase())));

  return {
    companyCount: active.length,
    breakCount: milestones.length - active.length,
    totalMonths,
    totalDurationLabel: formatDuration(totalMonths),
    startSalary,
    currentSalary,
    totalGrowthPct,
    skillCount: uniqueSkills.size,
  };
}

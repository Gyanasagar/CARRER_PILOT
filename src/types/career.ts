export type EmploymentType =
  | 'Internship'
  | 'Full-time'
  | 'Contract'
  | 'Freelance'
  | 'Employment Break';

export type AnimationMode = 'draw' | 'spotlight' | 'focus' | 'combined';

export type AnimationSpeed = 'slow' | 'normal' | 'fast';

export type CurrencyFormat = 'INR_LPA' | 'USD_K';

export interface CareerMilestone {
  id: string;
  company: string;
  role: string;
  employmentType: EmploymentType;
  startDate: string; // YYYY-MM
  endDate: string | null; // YYYY-MM or null when current
  isCurrent: boolean;
  salary: number | null; // Numeric value in active currency units (e.g. 28 means 28 LPA)
  location?: string;
  monogram: string;
  accentColor: string;
  logoDataUrl?: string | null;
  skills: string[];
  responsibilities: string[];
  projects: string[];
  insight: string;
  quote: string;
}

export interface CareerProfileMeta {
  currency: CurrencyFormat;
  defaultMode: AnimationMode;
  defaultSpeed: AnimationSpeed;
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

export const MODE_META: Record<
  AnimationMode,
  { id: AnimationMode; code: string; label: string; shortLabel: string; description: string }
> = {
  draw: {
    id: 'draw',
    code: 'A',
    label: 'Animated Drawing',
    shortLabel: 'Draw',
    description: 'Progressively sketches the trajectory line and reveals each milestone along the way.',
  },
  spotlight: {
    id: 'spotlight',
    code: 'B',
    label: 'Moving Spotlight',
    shortLabel: 'Spotlight',
    description: 'Keeps the full chart visible while a glowing marker glides from company to company.',
  },
  focus: {
    id: 'focus',
    code: 'C',
    label: 'Camera Zoom & Focus',
    shortLabel: 'Focus',
    description: 'Smoothly pans and zooms into whichever milestone you select for close inspection.',
  },
  combined: {
    id: 'combined',
    code: 'D',
    label: 'Combined Experience',
    shortLabel: 'Combined',
    description: 'Progressive line drawing, moving spotlight, auto-highlighting, and cinematic camera framing.',
  },
};

export const SPEED_CONFIG: Record<
  AnimationSpeed,
  { label: string; segmentMs: number; holdMs: number; drawMs: number }
> = {
  slow: { label: 'Slow', segmentMs: 2400, holdMs: 2600, drawMs: 5600 },
  normal: { label: 'Normal', segmentMs: 1450, holdMs: 1900, drawMs: 3600 },
  fast: { label: 'Fast', segmentMs: 850, holdMs: 1200, drawMs: 2100 },
};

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

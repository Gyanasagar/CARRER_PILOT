import type { CareerMilestone } from '../types/career';
import { makeMonogram } from '../data/sampleJourney';

interface CompanyMarkProps {
  milestone: Pick<CareerMilestone, 'company' | 'monogram' | 'accentColor' | 'logoDataUrl' | 'employmentType'>;
  size?: 'sm' | 'md' | 'lg' | 'watermark';
  className?: string;
}

export function CompanyMark({ milestone, size = 'md', className = '' }: CompanyMarkProps) {
  const key = milestone.company.trim().toLowerCase();
  const isBreak = milestone.employmentType === 'Employment Break';

  const dims =
    size === 'sm'
      ? 'h-8 w-8 rounded-lg text-[11px]'
      : size === 'lg'
        ? 'h-12 w-12 rounded-xl text-sm'
        : size === 'watermark'
          ? 'h-40 w-40 rounded-3xl text-5xl'
          : 'h-10 w-10 rounded-xl text-xs';

  const iconSize = size === 'sm' ? 18 : size === 'lg' ? 24 : size === 'watermark' ? 112 : 20;

  if (milestone.logoDataUrl && size !== 'watermark') {
    return (
      <div
        className={`relative flex shrink-0 items-center justify-center overflow-hidden border border-white/15 bg-white/5 ${dims} ${className}`}
      >
        <img
          src={milestone.logoDataUrl}
          alt={`${milestone.company} logo`}
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  // Brand-inspired clean geometric marks
  const renderGeometricMark = () => {
    if (isBreak) {
      return (
        <svg width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="6" y="5" width="4" height="14" rx="1.5" fill={milestone.accentColor} fillOpacity="0.85" />
          <rect x="14" y="5" width="4" height="14" rx="1.5" fill={milestone.accentColor} fillOpacity="0.55" />
        </svg>
      );
    }

    if (key.includes('microsoft')) {
      return (
        <svg width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="3" y="3" width="8.5" height="8.5" rx="1" fill="#F25022" />
          <rect x="12.5" y="3" width="8.5" height="8.5" rx="1" fill="#7FBA00" />
          <rect x="3" y="12.5" width="8.5" height="8.5" rx="1" fill="#00A4EF" />
          <rect x="12.5" y="12.5" width="8.5" height="8.5" rx="1" fill="#FFB900" />
        </svg>
      );
    }

    if (key.includes('google')) {
      return (
        <svg width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M21 12.2c0-.7-.1-1.4-.2-2H12v3.9h5.1c-.2 1.2-.9 2.2-1.9 2.9v2.4h3c1.8-1.6 2.8-4.1 2.8-7.2z"
            fill="#4DA3FF"
          />
          <path
            d="M12 21.4c2.5 0 4.7-.8 6.2-2.2l-3-2.4c-.8.6-1.9.9-3.2.9-2.5 0-4.6-1.7-5.3-3.9H3.6v2.5c1.6 3.1 4.8 5.1 8.4 5.1z"
            fill="#55E6A5"
          />
          <path
            d="M6.7 13.8a5.6 5.6 0 010-3.6V7.7H3.6a9.3 9.3 0 000 8.6l3.1-2.5z"
            fill="#FBBF24"
          />
          <path
            d="M12 6.3c1.4 0 2.6.5 3.6 1.4l2.7-2.7C16.7 3.5 14.5 2.6 12 2.6c-3.6 0-6.8 2-8.4 5.1l3.1 2.5C7.4 8 9.5 6.3 12 6.3z"
            fill="#F87171"
          />
        </svg>
      );
    }

    if (key.includes('startline')) {
      return (
        <svg width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M4 17L10 11L14 15L20 7" stroke="#36E0D0" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="20" cy="7" r="2.2" fill="#55E6A5" />
          <circle cx="4" cy="17" r="2" fill="#4DA3FF" />
        </svg>
      );
    }

    if (key.includes('apex')) {
      return (
        <svg width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M12 3.5L20.5 19H16.2L12 11.2L7.8 19H3.5L12 3.5Z" fill="#4DA3FF" />
          <path d="M10.2 15.8L12 12.6L13.8 15.8H10.2Z" fill="#36E0D0" />
        </svg>
      );
    }

    const letters = (milestone.monogram || makeMonogram(milestone.company)).slice(0, 2).toUpperCase();
    return (
      <span
        className="font-display font-bold tracking-tight"
        style={{ color: milestone.accentColor }}
      >
        {letters}
      </span>
    );
  };

  if (size === 'watermark') {
    return (
      <div
        className={`pointer-events-none select-none flex items-center justify-center opacity-[0.06] ${dims} ${className}`}
        aria-hidden="true"
      >
        {renderGeometricMark()}
      </div>
    );
  }

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center border border-white/10 ${dims} ${className}`}
      style={{
        background: `linear-gradient(145deg, ${milestone.accentColor}22, ${milestone.accentColor}08)`,
        boxShadow: `inset 0 1px 0 rgba(255,255,255,0.08)`,
      }}
    >
      {renderGeometricMark()}
    </div>
  );
}

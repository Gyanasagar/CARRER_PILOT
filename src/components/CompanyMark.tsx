import { makeMonogram } from '../data/sampleData';
import type { EmploymentType } from '../types/career';

interface CompanyMarkProps {
  company: string;
  monogram?: string;
  accentColor: string;
  logoDataUrl?: string | null;
  employmentType?: EmploymentType;
  size?: 'sm' | 'md' | 'lg' | 'watermark';
  className?: string;
}

export function CompanyMark({
  company,
  monogram,
  accentColor,
  logoDataUrl,
  employmentType,
  size = 'md',
  className = '',
}: CompanyMarkProps) {
  const key = company.trim().toLowerCase();
  const isBreak = employmentType === 'Employment Break';

  const dims =
    size === 'sm'
      ? 'h-8 w-8 rounded-lg text-[11px]'
      : size === 'lg'
        ? 'h-12 w-12 rounded-xl text-sm'
        : size === 'watermark'
          ? 'h-36 w-36 rounded-3xl text-5xl'
          : 'h-10 w-10 rounded-xl text-xs';

  const iconSize = size === 'sm' ? 16 : size === 'lg' ? 24 : size === 'watermark' ? 104 : 20;

  if (logoDataUrl && size !== 'watermark') {
    return (
      <div
        className={`relative flex shrink-0 items-center justify-center overflow-hidden border border-white/15 bg-white/5 ${dims} ${className}`}
      >
        <img
          src={logoDataUrl}
          alt={`${company} logo`}
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  const renderGlyph = () => {
    if (isBreak) {
      return (
        <svg width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="6" y="5" width="4" height="14" rx="1.5" fill={accentColor} fillOpacity="0.9" />
          <rect x="14" y="5" width="4" height="14" rx="1.5" fill={accentColor} fillOpacity="0.55" />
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
          <path d="M21 12.2c0-.7-.1-1.4-.2-2H12v3.9h5.1c-.2 1.2-.9 2.2-1.9 2.9v2.4h3c1.8-1.6 2.8-4.1 2.8-7.2z" fill="#4DA3FF" />
          <path d="M12 21.4c2.5 0 4.7-.8 6.2-2.2l-3-2.4c-.8.6-1.9.9-3.2.9-2.5 0-4.6-1.7-5.3-3.9H3.6v2.5c1.6 3.1 4.8 5.1 8.4 5.1z" fill="#55E6A5" />
          <path d="M6.7 13.8a5.6 5.6 0 010-3.6V7.7H3.6a9.3 9.3 0 000 8.6l3.1-2.5z" fill="#FBBF24" />
          <path d="M12 6.3c1.4 0 2.6.5 3.6 1.4l2.7-2.7C16.7 3.5 14.5 2.6 12 2.6c-3.6 0-6.8 2-8.4 5.1l3.1 2.5C7.4 8 9.5 6.3 12 6.3z" fill="#F87171" />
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
    if (key.includes('vercel')) {
      return (
        <svg width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M12 4.5L20.5 19H3.5L12 4.5Z" fill="#F8FAFC" />
        </svg>
      );
    }
    if (key.includes('stripe')) {
      return (
        <svg width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M5 9.5L19 6V11.2L5 14.7V9.5Z" fill="#9275FF" />
          <path d="M5 15.8L19 12.3V16L5 19.5V15.8Z" fill="#4DA3FF" fillOpacity="0.8" />
        </svg>
      );
    }
    if (key.includes('linear')) {
      return (
        <svg width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="8" stroke="#4DA3FF" strokeWidth="1.8" />
          <path d="M6.5 14.5L14.5 6.5M8.5 17L17 8.5M11.5 19L19 11.5" stroke="#36E0D0" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    }
    if (key.includes('figma')) {
      return (
        <svg width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="7" y="3" width="5" height="6" rx="2.5" fill="#F87171" />
          <rect x="12" y="3" width="5" height="6" rx="2.5" fill="#9275FF" />
          <rect x="7" y="9" width="5" height="6" rx="2.5" fill="#4DA3FF" />
          <circle cx="14.5" cy="12" r="2.5" fill="#36E0D0" />
          <path d="M7 17.5a2.5 2.5 0 015 0v1a2.5 2.5 0 11-5 0v-1z" fill="#55E6A5" />
        </svg>
      );
    }

    const letters = (monogram || makeMonogram(company)).slice(0, 2).toUpperCase();
    return (
      <span className="font-display font-bold tracking-tight" style={{ color: accentColor }}>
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
        {renderGlyph()}
      </div>
    );
  }

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center border border-white/12 ${dims} ${className}`}
      style={{
        background: `linear-gradient(145deg, ${accentColor}26, ${accentColor}0A)`,
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.08)',
      }}
    >
      {renderGlyph()}
    </div>
  );
}

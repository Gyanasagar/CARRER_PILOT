import type { MatchedJob } from '../types/career';

export type AtsProvider = 'greenhouse' | 'lever' | 'ashby';

export interface LiveJobSearchResponse {
  query: string;
  count: number;
  jobs: MatchedJob[];
  sourcesQueried: string[];
  warnings: string[];
  fetchedAt: string;
}

export async function searchPublicJobBoards(params: {
  query: string;
  skills: string[];
  limit?: number;
}): Promise<LiveJobSearchResponse> {
  const res = await fetch('/api/jobs/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const payload = await res.json();
  if (!res.ok) {
    throw new Error(payload?.error || 'Live job search failed.');
  }
  return payload as LiveJobSearchResponse;
}

export async function fetchAuthorizedAtsBoard(params: {
  provider: AtsProvider;
  boardSlug: string;
  query?: string;
}): Promise<{
  provider: AtsProvider;
  boardSlug: string;
  count: number;
  jobs: MatchedJob[];
  fetchedAt: string;
}> {
  const res = await fetch('/api/jobs/ats', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const payload = await res.json();
  if (!res.ok) {
    throw new Error(payload?.error || `Could not fetch ${params.provider} board "${params.boardSlug}".`);
  }
  return payload;
}

/** Curated well-known public ATS board handles for 1-click live testing */
export const SUGGESTED_ATS_BOARDS: Array<{ provider: AtsProvider; slug: string; label: string }> = [
  { provider: 'greenhouse', slug: 'stripe', label: 'Stripe (Greenhouse)' },
  { provider: 'greenhouse', slug: 'cloudflare', label: 'Cloudflare (Greenhouse)' },
  { provider: 'greenhouse', slug: 'vercel', label: 'Vercel (Greenhouse)' },
  { provider: 'lever', slug: 'netflix', label: 'Netflix (Lever)' },
  { provider: 'ashby', slug: 'linear', label: 'Linear (Ashby)' },
  { provider: 'ashby', slug: 'notion', label: 'Notion (Ashby)' },
];

/**
 * Evaluates simple Boolean search expressions:
 * supports AND, OR, NOT, and quoted phrases (e.g. "React AND TypeScript NOT PHP").
 */
export function matchesBooleanQuery(haystack: string, rawQuery: string): boolean {
  const q = rawQuery.trim();
  if (!q) return true;
  const hay = haystack.toLowerCase();

  // If no boolean operator present, do standard multi-word substring check
  if (!/\b(AND|OR|NOT)\b/.test(q)) {
    return q.toLowerCase().split(/\s+/).every((term) => hay.includes(term));
  }

  // Split by OR branches (any branch matching returns true)
  const orBranches = q.split(/\s+OR\s+/);
  return orBranches.some((branch) => {
    const tokens = branch.split(/\s+/);
    let negateNext = false;
    for (const rawTok of tokens) {
      const tok = rawTok.trim();
      if (!tok || tok === 'AND') continue;
      if (tok === 'NOT') {
        negateNext = true;
        continue;
      }
      const clean = tok.replace(/^["']|["']$/g, '').toLowerCase();
      if (!clean) continue;
      const present = hay.includes(clean);
      if (negateNext && present) return false;
      if (!negateNext && !present) return false;
      negateNext = false;
    }
    return true;
  });
}

export interface MultiScanResponse {
  query: string;
  count: number;
  jobs: MatchedJob[];
  sourcesQueried: string[];
  warnings: string[];
  fetchedAt: string;
}

export async function scanMultiplePlatforms(params: {
  query: string;
  skills: string[];
  platforms: Array<'remotive' | 'arbeitnow' | 'greenhouse' | 'lever' | 'ashby'>;
  watchlistBoards: Array<{ provider: AtsProvider; slug: string; label?: string }>;
  limit?: number;
}): Promise<MultiScanResponse> {
  const res = await fetch('/api/jobs/scan-multi', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const payload = await res.json();
  if (!res.ok) {
    throw new Error(payload?.error || 'Multi-platform scan failed.');
  }
  return payload as MultiScanResponse;
}

export interface ExternalPlatformLink {
  id: 'linkedin' | 'naukri' | 'indeed';
  label: string;
  url: string;
  note: string;
}

export function buildExternalPlatformLinks(params: {
  query: string;
  location?: string;
  workMode?: string;
}): ExternalPlatformLink[] {
  const q = params.query.trim() || 'software engineer';
  const loc = params.location?.trim() || '';
  const cleanKeywordSlug = q
    .toLowerCase()
    .replace(/\b(and|or|not)\b/gi, ' ')
    .replace(/[^a-z0-9\s-]+/g, '')
    .trim()
    .replace(/\s+/g, '-') || 'software-engineer';

  const liParams = new URLSearchParams({ keywords: q });
  if (loc) liParams.set('location', loc);
  if (params.workMode === 'Remote') liParams.set('f_WT', '2');

  const indeedParams = new URLSearchParams({ q });
  if (loc) indeedParams.set('l', loc);
  else if (params.workMode === 'Remote') indeedParams.set('l', 'Remote');

  const naukriLocPath =
    loc && loc.toLowerCase() !== 'all'
      ? `-in-${loc.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')}`
      : '';

  return [
    {
      id: 'linkedin',
      label: 'LinkedIn Jobs',
      url: `https://www.linkedin.com/jobs/search/?${liParams.toString()}`,
      note: 'Opens pre-filled LinkedIn search in new tab',
    },
    {
      id: 'naukri',
      label: 'Naukri.com',
      url: `https://www.naukri.com/${cleanKeywordSlug}-jobs${naukriLocPath}`,
      note: 'Opens India-ready Naukri search in new tab',
    },
    {
      id: 'indeed',
      label: 'Indeed',
      url: `https://www.indeed.com/jobs?${indeedParams.toString()}`,
      note: 'Opens pre-filled Indeed search in new tab',
    },
  ];
}

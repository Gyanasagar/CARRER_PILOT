import type { ExternalPlatformId, LivePlatformId, MatchedJob } from '../types/career';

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

/** Curated public ATS board handles across Global & India-hiring tech teams */
export const SUGGESTED_ATS_BOARDS: Array<{
  provider: AtsProvider;
  slug: string;
  label: string;
  region?: 'Global' | 'India & Global';
}> = [
  { provider: 'greenhouse', slug: 'stripe', label: 'Stripe', region: 'India & Global' },
  { provider: 'greenhouse', slug: 'cloudflare', label: 'Cloudflare', region: 'India & Global' },
  { provider: 'greenhouse', slug: 'vercel', label: 'Vercel', region: 'Global' },
  { provider: 'greenhouse', slug: 'databricks', label: 'Databricks', region: 'India & Global' },
  { provider: 'greenhouse', slug: 'figma', label: 'Figma', region: 'Global' },
  { provider: 'greenhouse', slug: 'razorpay', label: 'Razorpay', region: 'India & Global' },
  { provider: 'greenhouse', slug: 'coinbase', label: 'Coinbase', region: 'India & Global' },
  { provider: 'greenhouse', slug: 'dropbox', label: 'Dropbox', region: 'Global' },
  { provider: 'greenhouse', slug: 'discord', label: 'Discord', region: 'Global' },
  { provider: 'greenhouse', slug: 'gitlab', label: 'GitLab', region: 'India & Global' },
  { provider: 'greenhouse', slug: 'twilio', label: 'Twilio', region: 'India & Global' },
  { provider: 'greenhouse', slug: 'postman', label: 'Postman', region: 'India & Global' },
  { provider: 'lever', slug: 'spotify', label: 'Spotify', region: 'Global' },
  { provider: 'lever', slug: 'netflix', label: 'Netflix', region: 'Global' },
  { provider: 'lever', slug: 'meesho', label: 'Meesho', region: 'India & Global' },
  { provider: 'ashby', slug: 'linear', label: 'Linear', region: 'Global' },
  { provider: 'ashby', slug: 'notion', label: 'Notion', region: 'Global' },
  { provider: 'ashby', slug: 'ramp', label: 'Ramp', region: 'Global' },
  { provider: 'ashby', slug: 'supabase', label: 'Supabase', region: 'Global' },
  { provider: 'ashby', slug: 'anthropic', label: 'Anthropic', region: 'Global' },
];

/**
 * Evaluates simple Boolean search expressions:
 * supports AND, OR, NOT, and quoted phrases (e.g. "React AND TypeScript NOT PHP").
 */
export function matchesBooleanQuery(haystack: string, rawQuery: string): boolean {
  const q = rawQuery.trim();
  if (!q) return true;
  const hay = haystack.toLowerCase();

  if (!/\b(AND|OR|NOT)\b/.test(q)) {
    return q.toLowerCase().split(/\s+/).every((term) => hay.includes(term));
  }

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
  platforms: LivePlatformId[];
  watchlistBoards: Array<{ provider: AtsProvider; slug: string; label?: string }>;
  limit?: number;
}): Promise<MultiScanResponse> {
  const res = await fetch('/api/jobs/scan-multi', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      query: params.query,
      skills: params.skills,
      platforms: params.platforms,
      watchlist: params.watchlistBoards,
      limit: params.limit,
    }),
  });
  const payload = await res.json();
  if (!res.ok) {
    throw new Error(payload?.error || 'Multi-platform scan failed.');
  }
  return payload as MultiScanResponse;
}

export interface ExternalPlatformLink {
  id: ExternalPlatformId;
  label: string;
  region: 'India' | 'Global' | 'India & Global';
  url: string;
  note: string;
}

export function buildExternalPlatformLinks(params: {
  query: string;
  location?: string;
  workMode?: string;
  roleLevel?: string;
}): ExternalPlatformLink[] {
  const baseQ = params.query.trim() || 'software engineer';
  const levelHint =
    params.roleLevel && params.roleLevel !== 'All' && params.roleLevel !== 'Mid-Level'
      ? params.roleLevel === 'Executive'
        ? 'CEO Managing Director'
        : params.roleLevel === 'Director'
          ? 'Director VP'
          : params.roleLevel === 'Lead'
            ? 'Lead Manager'
            : params.roleLevel
      : '';
  const q = levelHint && !baseQ.toLowerCase().includes(levelHint.toLowerCase())
    ? `${levelHint} ${baseQ}`.trim()
    : baseQ;
  const loc = params.location?.trim() || '';
  const cleanKeywordSlug =
    q
      .toLowerCase()
      .replace(/\b(and|or|not)\b/gi, ' ')
      .replace(/[^a-z0-9\s-]+/g, '')
      .trim()
      .replace(/\s+/g, '-') || 'software-engineer';

  const encodedQ = encodeURIComponent(q);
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
      id: 'naukri',
      label: 'Naukri.com',
      region: 'India',
      url: `https://www.naukri.com/${cleanKeywordSlug}-jobs${naukriLocPath}`,
      note: 'Pre-filled India Naukri search',
    },
    {
      id: 'linkedin',
      label: 'LinkedIn Jobs',
      region: 'India & Global',
      url: `https://www.linkedin.com/jobs/search/?${liParams.toString()}`,
      note: 'Pre-filled LinkedIn search',
    },
    {
      id: 'indeed',
      label: 'Indeed',
      region: 'India & Global',
      url: `https://www.indeed.com/jobs?${indeedParams.toString()}`,
      note: 'Pre-filled Indeed search',
    },
    {
      id: 'instahyre',
      label: 'Instahyre',
      region: 'India',
      url: `https://www.instahyre.com/search-jobs/?jobLocations=${encodeURIComponent(loc || 'India')}&skills=${encodedQ}`,
      note: 'Curated India tech hiring',
    },
    {
      id: 'cutshort',
      label: 'Cutshort',
      region: 'India',
      url: `https://cutshort.io/jobs/${cleanKeywordSlug}-jobs`,
      note: 'Startup & product teams in India',
    },
    {
      id: 'wellfound',
      label: 'Wellfound',
      region: 'India & Global',
      url: `https://wellfound.com/jobs?role=${encodedQ}`,
      note: 'Global & Indian startups (formerly AngelList)',
    },
    {
      id: 'internshala',
      label: 'Internshala',
      region: 'India',
      url: `https://internshala.com/jobs/${cleanKeywordSlug}-jobs/`,
      note: 'Internships & fresher roles in India',
    },
    {
      id: 'foundit',
      label: 'Foundit',
      region: 'India & Global',
      url: `https://www.foundit.in/srp/results?query=${encodedQ}${loc ? `&locations=${encodeURIComponent(loc)}` : ''}`,
      note: 'Formerly Monster India',
    },
    {
      id: 'glassdoor',
      label: 'Glassdoor',
      region: 'Global',
      url: `https://www.glassdoor.com/Job/jobs.htm?sc.keyword=${encodedQ}`,
      note: 'Roles with company reviews & salaries',
    },
    {
      id: 'yc',
      label: 'YC Startups',
      region: 'Global',
      url: `https://www.workatastartup.com/jobs?query=${encodedQ}`,
      note: 'Y Combinator Work at a Startup',
    },
  ];
}

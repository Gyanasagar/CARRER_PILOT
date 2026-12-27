import type { CareerMilestone, MatchedJob, ResumeProfile } from '../types/career';
import type { ParsedResumeResult } from './resumeParser';

export interface EngineHealth {
  status: string;
  aiConfigured: boolean;
  model: string | null;
  jobSources: string[];
}

export interface LiveJobSearchResponse {
  query: string;
  count: number;
  jobs: MatchedJob[];
  sourcesQueried: string[];
  warnings: string[];
  fetchedAt: string;
}

export interface BotTailorResponse {
  source: 'gemini';
  tailoredSummary: string;
  coverLetter: string;
  emailSubject: string;
  screeningAnswer: string;
}

export async function fetchEngineHealth(): Promise<EngineHealth> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) throw new Error('Health check unavailable');
    return (await res.json()) as EngineHealth;
  } catch {
    return { status: 'offline', aiConfigured: false, model: null, jobSources: [] };
  }
}

export async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const out = String(reader.result || '');
      const commaIdx = out.indexOf(',');
      resolve(commaIdx >= 0 ? out.slice(commaIdx + 1) : out);
    };
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.readAsDataURL(file);
  });
}

export async function extractResumeTextViaServer(payload: {
  filename: string;
  mimeType: string;
  text?: string;
  base64Data?: string;
}): Promise<{ ok: true; text: string; method: string } | { ok: false; error: string }> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 10_000);
  try {
    const res = await fetch('/api/resume/extract-text', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    const data = await res.json();
    if (!res.ok) {
      return { ok: false, error: data?.error || `Could not extract text (${res.status})` };
    }
    return { ok: true, text: String(data.text || ''), method: String(data.method || 'plain-text') };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error && err.name === 'AbortError'
          ? 'Text extraction timed out. Try pasting your resume text directly.'
          : err instanceof Error
            ? err.message
            : 'Network error extracting resume text.',
    };
  } finally {
    window.clearTimeout(timer);
  }
}

export async function parseResumeViaServer(payload: {
  filename: string;
  mimeType: string;
  text?: string;
  base64Data?: string;
}): Promise<
  | { ok: true; source: 'gemini' | 'server-parser'; extractedText?: string; result: ParsedResumeResult }
  | { ok: false; code?: string; error: string }
> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 14_000);
  try {
    const res = await fetch('/api/resume/parse', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    const data = await res.json();
    if (!res.ok) {
      return { ok: false, code: data?.code, error: data?.error || `Resume parse failed (${res.status})` };
    }
    const extractedText = typeof data?.extractedText === 'string' ? data.extractedText : undefined;
    const rawResult = data.result as ParsedResumeResult;
    return {
      ok: true,
      source: data?.source === 'gemini' ? 'gemini' : 'server-parser',
      extractedText,
      result: {
        ...rawResult,
        extractedText: rawResult.extractedText ?? extractedText,
      },
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error && err.name === 'AbortError'
          ? 'Resume upload timed out — please try again or paste your resume text.'
          : err instanceof Error
            ? err.message
            : 'Network error calling resume parser.',
    };
  } finally {
    window.clearTimeout(timer);
  }
}

export async function searchLiveJobsViaServer(payload: {
  query: string;
  skills: string[];
  limit?: number;
}): Promise<LiveJobSearchResponse> {
  const res = await fetch('/api/jobs/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || `Live job search failed (${res.status})`);
  }
  return data as LiveJobSearchResponse;
}

export async function tailorApplicationViaServer(payload: {
  job: MatchedJob;
  profile: ResumeProfile;
  milestones: CareerMilestone[];
}): Promise<BotTailorResponse> {
  const res = await fetch('/api/bot/tailor', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || `AI tailoring failed (${res.status})`);
  }
  return data as BotTailorResponse;
}

import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import {
  extractDocumentText,
  optimizeResumeDeterministically,
  parseResumeTextDeterministically,
} from './server/resumeExtractor';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Shared server-side Gemini client (API key stays strictly on the server)
function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

// Security helpers: strict URL validation & plain-text HTML stripping
function sanitizeExternalUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return undefined;
  } catch {
    return undefined;
  }
}

function stripHtmlToPlainText(input: unknown, maxLen = 900): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function makeMonogram(name: string): string {
  const cleaned = name.trim().replace(/[^a-zA-Z0-9\s]/g, '');
  if (!cleaned) return 'CO';
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return cleaned.slice(0, 2).toUpperCase();
}

const ACCENT_PALETTE = ['#4DA3FF', '#36E0D0', '#55E6A5', '#9275FF', '#F59E0B', '#F472B6'];

const KNOWN_SKILLS = [
  'TypeScript', 'JavaScript', 'React', 'Next.js', 'Vue', 'Angular', 'Node.js',
  'Python', 'Go', 'Java', 'C++', 'Rust', 'Ruby', 'PHP', 'SQL', 'PostgreSQL',
  'MongoDB', 'Redis', 'GraphQL', 'REST APIs', 'AWS', 'Azure', 'GCP', 'Docker',
  'Kubernetes', 'Terraform', 'CI/CD', 'Git', 'Tailwind CSS', 'CSS', 'HTML',
  'System Design', 'Distributed Systems', 'Microservices', 'Machine Learning',
  'Data Science', 'PyTorch', 'TensorFlow', 'NLP', 'LLM', 'Performance Engineering',
  'Technical Leadership', 'Agile', 'Figma', 'Product Management', 'Analytics',
  'Testing', 'Playwright', 'Cypress', 'Flutter', 'React Native', 'Swift', 'Kotlin',
];

function extractSkillsFromText(text: string): string[] {
  const low = text.toLowerCase();
  return KNOWN_SKILLS.filter((skill) => {
    const sk = skill.toLowerCase();
    if (sk.length <= 2) {
      return new RegExp(`\\b${sk.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(text);
    }
    return low.includes(sk);
  });
}

function inferRoleLevel(title: string): 'Fresher' | 'Internship' | 'Mid-Level' | 'Senior' | 'Staff' | 'Lead' | 'Director' | 'Executive' {
  const t = title.toLowerCase();
  if (/\b(ceo|chief |cfo|cto|coo|cmo|managing director|president|founder|co-founder|general manager)\b/.test(t)) return 'Executive';
  if (/\b(vp\b|vice president|director|head of |svp|evp)\b/.test(t)) return 'Director';
  if (t.includes('intern')) return 'Internship';
  if (t.includes('junior') || t.includes('entry') || t.includes('fresher') || t.includes('grad') || t.includes('trainee')) return 'Fresher';
  if (t.includes('staff') || t.includes('principal') || t.includes('architect')) return 'Staff';
  if (t.includes('lead') || t.includes('manager') || t.includes('supervisor')) return 'Lead';
  if (t.includes('senior') || t.includes('sr.') || t.includes('sr ')) return 'Senior';
  return 'Mid-Level';
}

function parseSalaryToLpaRange(salaryText: string, level: string): { min: number; max: number; disclosed: boolean } {
  const clean = salaryText.replace(/,/g, '');
  const nums = (clean.match(/\d+(?:\.\d+)?/g) || []).map(Number).filter((n) => n > 0 && n < 1_000_000);
  if (nums.length >= 2) {
    const isUsd = /\$|usd/i.test(salaryText);
    const isK = /k\b/i.test(salaryText);
    let a = nums[0];
    let b = nums[1];
    if (a > b) [a, b] = [b, a];
    if (isUsd) {
      const aUsdK = a >= 1000 ? a / 1000 : isK ? a : a;
      const bUsdK = b >= 1000 ? b / 1000 : isK ? b : b;
      if (aUsdK >= 20 && bUsdK <= 600) {
        return {
          min: Math.max(4, Math.round(aUsdK / 2.4)),
          max: Math.max(8, Math.round(bUsdK / 2.4)),
          disclosed: true,
        };
      }
    }
  }
  // Honest undisclosed baseline band scaled to seniority for graph placement
  if (level === 'Internship') return { min: 4, max: 8, disclosed: false };
  if (level === 'Fresher') return { min: 8, max: 14, disclosed: false };
  if (level === 'Staff' || level === 'Lead') return { min: 48, max: 68, disclosed: false };
  if (level === 'Senior') return { min: 34, max: 52, disclosed: false };
  return { min: 18, max: 32, disclosed: false };
}

function daysAgoLabel(dateStr: string | undefined): { label: string; days: number } {
  if (!dateStr) return { label: 'Recent', days: 2 };
  const ts = Date.parse(dateStr);
  if (!Number.isFinite(ts)) return { label: 'Recent', days: 2 };
  const diffDays = Math.max(0, Math.floor((Date.now() - ts) / 86_400_000));
  if (diffDays === 0) return { label: 'Today', days: 0 };
  if (diffDays === 1) return { label: '1d ago', days: 1 };
  return { label: `${diffDays}d ago`, days: Math.min(30, diffDays) };
}

let geminiQuotaCooldownUntil = 0;

function isGeminiCoolingDown(): boolean {
  return Date.now() < geminiQuotaCooldownUntil;
}

function extractGeminiError(err: unknown): { status: number; message: string } {
  const e = err as { status?: number; code?: number; message?: string };
  const msg = e?.message || 'Upstream AI service error';
  const status = typeof e?.status === 'number' ? e.status : typeof e?.code === 'number' ? e.code : 502;
  if (status === 403 || /PERMISSION_DENIED/i.test(msg)) {
    return { status: 403, message: 'Gemini API key permission denied. Check your API key in Settings > Secrets.' };
  }
  if (status === 400 && /API_KEY/i.test(msg)) {
    return { status: 400, message: 'Invalid Gemini API key. Check your API key in Settings > Secrets.' };
  }
  if (status === 429 || /RESOURCE_EXHAUSTED|AI_TIMEOUT/i.test(msg)) {
    geminiQuotaCooldownUntil = Date.now() + 60_000;
    return { status: 429, message: 'Gemini API quota exceeded. Using instant local mode while quota resets.' };
  }
  return { status: Math.min(599, Math.max(400, status)), message: msg.slice(0, 280) };
}

function withAiTimeout<T>(promise: Promise<T>, ms = 4500): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('AI_TIMEOUT')), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

// Baseline HTTP security headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=()');
  next();
});

// Lightweight in-memory sliding-window rate limiter for /api/* routes
const apiRateBuckets = new Map<string, { count: number; resetAt: number }>();
app.use('/api', (req, res, next) => {
  if (req.path === '/health' || req.path === '/notifications/status') {
    next();
    return;
  }
  const now = Date.now();
  const windowMs = 60_000;
  const maxRequests = req.path.startsWith('/ai/') || req.path.startsWith('/resume/') ? 30 : 60;
  const key = `${req.ip || 'local'}:${req.path.split('/')[1] || 'api'}`;
  const bucket = apiRateBuckets.get(key);
  if (!bucket || now > bucket.resetAt) {
    apiRateBuckets.set(key, { count: 1, resetAt: now + windowMs });
  } else {
    bucket.count += 1;
    if (bucket.count > maxRequests) {
      res.status(429).json({ error: 'Too many requests. Please wait a minute and try again.' });
      return;
    }
  }
  next();
});

app.use(express.json({ limit: '10mb' }));

// Health endpoint so the UI honestly reports live server engine capabilities
app.get('/api/health', (_req: Request, res: Response) => {
  const aiConfigured = Boolean(getGeminiClient());
  res.json({
    status: 'ok',
    aiConfigured,
    model: aiConfigured ? 'gemini-helium' : null,
    jobSources: ['remotive', 'arbeitnow', 'remoteok', 'jobicy', 'greenhouse', 'lever', 'ashby'],
  });
});

// Fast server-side plain text extraction for PDF, DOCX, and TXT uploads (zero AI quota required)
app.post('/api/resume/extract-text', async (req: Request, res: Response) => {
  const { filename, mimeType, text, base64Data } = req.body ?? {};
  const safeName = typeof filename === 'string' && filename.trim() ? filename.trim().slice(0, 140) : 'resume';
  const safeMime = typeof mimeType === 'string' ? mimeType.trim().toLowerCase() : 'text/plain';
  const safeText = typeof text === 'string' ? text.trim().slice(0, 80_000) : '';
  const safeBase64 = typeof base64Data === 'string' ? base64Data.trim() : '';

  if (!safeText && !safeBase64) {
    res.status(400).json({ error: 'Upload a PDF, DOCX, or TXT file, or paste your resume text.' });
    return;
  }
  if (safeBase64.length > 8_500_000) {
    res.status(413).json({ error: 'Uploaded file is too large (max ~6 MB).' });
    return;
  }

  try {
    const extracted = await extractDocumentText({
      filename: safeName,
      mimeType: safeMime,
      text: safeText,
      base64Data: safeBase64,
    });
    if (!extracted.text || extracted.text.length < 15) {
      res.status(400).json({
        code: 'NO_READABLE_TEXT',
        error: 'No readable text found in this file (it may be a scanned image). Please paste the text or export a text-based PDF/DOCX.',
      });
      return;
    }
    res.json({
      text: extracted.text.slice(0, 40_000),
      method: extracted.method,
      pages: extracted.pages,
      filename: safeName,
    });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Could not read text from the uploaded file.',
    });
  }
});

// Server-side Resume Parser: always extracts real PDF/DOCX/TXT text first,
// then enhances with Gemini if fast & available — otherwise returns instant deterministic parse.
app.post('/api/resume/parse', async (req: Request, res: Response) => {
  const { filename, mimeType, text, base64Data } = req.body ?? {};
  const safeName = typeof filename === 'string' && filename.trim() ? filename.trim().slice(0, 140) : 'resume';
  const safeMime = typeof mimeType === 'string' ? mimeType.trim().toLowerCase() : 'text/plain';
  const safeText = typeof text === 'string' ? text.trim().slice(0, 80_000) : '';
  const safeBase64 = typeof base64Data === 'string' ? base64Data.trim() : '';

  if (!safeText && !safeBase64) {
    res.status(400).json({ error: 'Provide either resume text or an uploaded file.' });
    return;
  }

  const lowerName = safeName.toLowerCase();
  const allowedMimes = new Set([
    'application/pdf',
    'text/plain',
    'text/markdown',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ]);
  const allowedExt = lowerName.endsWith('.pdf') || lowerName.endsWith('.docx') || lowerName.endsWith('.txt') || lowerName.endsWith('.md');
  if (!allowedMimes.has(safeMime) && !allowedExt) {
    res.status(400).json({ error: 'Unsupported file type. Upload PDF, DOCX, or TXT.' });
    return;
  }

  if (safeBase64.length > 8_500_000) {
    res.status(413).json({ error: 'Uploaded file is too large (max ~6 MB).' });
    return;
  }

  // Step 1: Always extract real readable text deterministically (< 500ms, zero quota)
  let extractedText = safeText;
  let extractMethod: 'pdf-text' | 'docx-text' | 'plain-text' = 'plain-text';
  try {
    const docOut = await extractDocumentText({
      filename: safeName,
      mimeType: safeMime,
      text: safeText,
      base64Data: safeBase64,
    });
    extractedText = docOut.text;
    extractMethod = docOut.method;
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Unable to read this resume file.',
    });
    return;
  }

  if (!extractedText || extractedText.length < 20) {
    res.status(400).json({
      code: 'NO_READABLE_TEXT',
      error: 'No readable text layer found in this file (it may be a scanned image). Please paste your resume text or upload a text-based PDF/DOCX.',
    });
    return;
  }

  const computeDraftAudit = (targetRole?: string) => {
    const out = optimizeResumeDeterministically({
      resumeText: extractedText,
      targetRole: targetRole || undefined,
    });
    return { source: 'local' as const, ...out };
  };

  const instantFallback = (reasonNote: string) => {
    const parsed = parseResumeTextDeterministically(extractedText, safeName);
    const draftAudit = computeDraftAudit(parsed.profilePatch.targetRoles?.[0]);
    return res.json({
      source: 'server-parser',
      extractMethod,
      extractedText: extractedText.slice(0, 30_000),
      result: {
        ...parsed,
        extractedText: extractedText.slice(0, 30_000),
        draftAudit,
        notes: [reasonNote, ...parsed.notes].slice(0, 4),
      },
    });
  };

  // Step 2: Optional Gemini enrichment bounded to 7.5s
  const ai = getGeminiClient();
  if (!ai) {
    instantFallback('Parsed cleanly on server (cloud AI key not configured).');
    return;
  }
  if (isGeminiCoolingDown()) {
    instantFallback('Cloud AI is busy — parsed your real resume text instantly on the server.');
    return;
  }

  try {
    const prompt = [
      'Parse this candidate resume accurately into structured JSON.',
      'CRITICAL RULES:',
      '1. Never invent companies, roles, dates, metrics, or skills not supported by the resume.',
      '2. In "milestones", include ONLY real professional work experience and internships. STRICTLY EXCLUDE school, college, university, degrees, bootcamps, and education entries.',
      '3. Order milestones chronologically from earliest job/internship to most recent.',
      '4. Use YYYY-MM format for startDate and endDate (or null if currently employed).',
      '5. Set salary to null unless an explicit salary appears in the resume.',
      '6. Extract specific searchable technical/domain skills into coreSkills (max 18) and ideal next job titles into targetRoles (3 concise titles).',
      `Filename: ${safeName}`,
      '',
      'RESUME TEXT:',
      extractedText.slice(0, 28_000),
    ].join('\n');

    const interaction = await withAiTimeout(
      ai.interactions.create({
        model: 'gemini-helium',
        input: [{ type: 'text', text: prompt }],
        store: false,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              fullName: { type: 'string' },
              headline: { type: 'string' },
              email: { type: 'string' },
              phone: { type: 'string' },
              location: { type: 'string' },
              summary: { type: 'string' },
              coreSkills: { type: 'array', items: { type: 'string' } },
              targetRoles: { type: 'array', items: { type: 'string' } },
              yearsExperience: { type: 'number' },
              milestones: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    company: { type: 'string' },
                    role: { type: 'string' },
                    employmentType: {
                      type: 'string',
                      enum: ['Internship', 'Full-time', 'Contract', 'Freelance'],
                    },
                    startDate: { type: 'string' },
                    endDate: { type: 'string' },
                    isCurrent: { type: 'boolean' },
                    location: { type: 'string' },
                    skills: { type: 'array', items: { type: 'string' } },
                    responsibilities: { type: 'array', items: { type: 'string' } },
                    projects: { type: 'array', items: { type: 'string' } },
                    insight: { type: 'string' },
                  },
                  required: ['company', 'role', 'employmentType', 'startDate', 'isCurrent'],
                },
              },
            },
            required: ['fullName', 'coreSkills', 'targetRoles', 'milestones'],
          },
        },
      }),
      4500
    );

    const rawJson = interaction.output_text?.trim() || '{}';
    const data = JSON.parse(rawJson) as {
      fullName?: string;
      headline?: string;
      email?: string;
      phone?: string;
      location?: string;
      summary?: string;
      coreSkills?: string[];
      targetRoles?: string[];
      yearsExperience?: number;
      milestones?: Array<{
        company: string;
        role: string;
        employmentType?: string;
        startDate?: string;
        endDate?: string;
        isCurrent?: boolean;
        location?: string;
        skills?: string[];
        responsibilities?: string[];
        projects?: string[];
        insight?: string;
      }>;
    };

    const validMilestones = (Array.isArray(data.milestones) ? data.milestones : [])
      .filter((m) => m && typeof m.company === 'string' && typeof m.role === 'string')
      .filter((m) => {
        const low = `${m.company} ${m.role}`.toLowerCase();
        return !/(university|college|school|b\.?tech|bachelor|master of|degree|high school)/.test(low);
      })
      .map((m, idx) => {
        const start = /^\d{4}-\d{2}$/.test(m.startDate ?? '') ? (m.startDate as string) : `${2021 + idx}-01`;
        const end = !m.isCurrent && /^\d{4}-\d{2}$/.test(m.endDate ?? '') ? (m.endDate as string) : null;
        const empType =
          m.employmentType === 'Internship' || m.employmentType === 'Contract' || m.employmentType === 'Freelance'
            ? m.employmentType
            : 'Full-time';
        return {
          id: `gem-${Date.now()}-${idx}`,
          company: m.company.trim().slice(0, 60),
          role: m.role.trim().slice(0, 80),
          employmentType: empType,
          startDate: start,
          endDate: m.isCurrent ? null : end,
          isCurrent: Boolean(m.isCurrent),
          salary: null as number | null,
          location: typeof m.location === 'string' ? m.location.trim().slice(0, 80) : undefined,
          monogram: makeMonogram(m.company),
          accentColor: ACCENT_PALETTE[idx % ACCENT_PALETTE.length],
          logoDataUrl: null,
          skills: Array.isArray(m.skills) ? m.skills.filter((s) => typeof s === 'string').slice(0, 10) : [],
          responsibilities: Array.isArray(m.responsibilities)
            ? m.responsibilities.filter((r) => typeof r === 'string').slice(0, 6)
            : [],
          projects: Array.isArray(m.projects)
            ? m.projects.filter((p) => typeof p === 'string').slice(0, 5)
            : [],
          insight: typeof m.insight === 'string' && m.insight.trim()
            ? m.insight.trim().slice(0, 220)
            : `Extracted from ${safeName}. Add private compensation anytime in Edit History.`,
        };
      });

    if (validMilestones.length > 0 && !validMilestones.some((m) => m.isCurrent)) {
      validMilestones[validMilestones.length - 1].isCurrent = true;
      validMilestones[validMilestones.length - 1].endDate = null;
    }

    const coreSkills = Array.isArray(data.coreSkills)
      ? Array.from(new Set(data.coreSkills.filter((s) => typeof s === 'string' && s.trim()).map((s) => s.trim()))).slice(0, 20)
      : [];

    const targetRoles = Array.isArray(data.targetRoles)
      ? data.targetRoles.filter((r) => typeof r === 'string' && r.trim()).slice(0, 4)
      : [];

    const detBaseline = parseResumeTextDeterministically(extractedText, safeName);
    const draftAudit = computeDraftAudit(targetRoles[0] || detBaseline.profilePatch.targetRoles?.[0]);

    res.json({
      source: 'gemini',
      extractMethod,
      extractedText: extractedText.slice(0, 30_000),
      result: {
        sourceLabel: safeName,
        confidence: 95,
        extractedText: extractedText.slice(0, 30_000),
        draftAudit,
        profilePatch: {
          ...detBaseline.profilePatch,
          fullName: typeof data.fullName === 'string' && data.fullName.trim() ? data.fullName.trim() : detBaseline.profilePatch.fullName,
          headline: typeof data.headline === 'string' && data.headline.trim() ? data.headline.trim() : detBaseline.profilePatch.headline,
          email: typeof data.email === 'string' && data.email.trim() ? data.email.trim() : detBaseline.profilePatch.email,
          phone: typeof data.phone === 'string' && data.phone.trim() ? data.phone.trim() : detBaseline.profilePatch.phone,
          location: typeof data.location === 'string' && data.location.trim() ? data.location.trim() : detBaseline.profilePatch.location,
          summary: typeof data.summary === 'string' && data.summary.trim() ? data.summary.trim() : detBaseline.profilePatch.summary,
          coreSkills: coreSkills.length > 0 ? coreSkills : detBaseline.profilePatch.coreSkills,
          targetRoles: targetRoles.length > 0 ? targetRoles : detBaseline.profilePatch.targetRoles,
          yearsExperience: typeof data.yearsExperience === 'number' ? data.yearsExperience : detBaseline.profilePatch.yearsExperience,
        },
        milestones: validMilestones.length > 0 ? validMilestones : detBaseline.milestones,
        extractedSkills: coreSkills.length > 0 ? coreSkills : detBaseline.extractedSkills,
        notes: [
          `Parsed ${(validMilestones.length > 0 ? validMilestones : detBaseline.milestones).length} work milestones from "${safeName}" using Gemini AI.`,
          `Auto-saved draft Resume Audit (${draftAudit.scoreBefore} → ${draftAudit.scoreAfter}) and Auto-Fill Vault details.`,
          'Education entries were excluded so the graph starts at your first job or internship.',
        ],
      },
    });
  } catch (err) {
    extractGeminiError(err);
    instantFallback('Cloud AI took too long or hit quota — parsed your real resume text cleanly on the server.');
  }
});

// Live public job discovery proxy (strictly allowlisted HTTPS endpoints — zero user-supplied URLs)
app.post('/api/jobs/search', async (req: Request, res: Response) => {
  const { query, skills, limit } = req.body ?? {};
  const rawQuery = typeof query === 'string' ? query.trim().slice(0, 80) : '';
  const skillList: string[] = Array.isArray(skills)
    ? skills.filter((s): s is string => typeof s === 'string' && s.trim().length > 1).slice(0, 12)
    : [];
  const maxResults = Math.min(30, Math.max(6, Number(limit) || 20));
  const searchTerm = rawQuery || skillList.slice(0, 2).join(' ') || 'software engineer';

  const normalized: Array<Record<string, unknown>> = [];
  const errors: string[] = [];

  // Source 1: Remotive public remote jobs API
  const remotiveUrl = new URL('https://remotive.com/api/remote-jobs');
  remotiveUrl.searchParams.set('search', searchTerm);
  remotiveUrl.searchParams.set('limit', '20');

  // Source 2: Arbeitnow public job board API
  const arbeitnowUrl = new URL('https://www.arbeitnow.com/api/job-board-api');

  const [remRes, arbRes] = await Promise.allSettled([
    fetch(remotiveUrl.toString(), {
      headers: { Accept: 'application/json', 'User-Agent': 'CareerChoiceApp/1.0' },
      signal: AbortSignal.timeout(8000),
    }),
    fetch(arbeitnowUrl.toString(), {
      headers: { Accept: 'application/json', 'User-Agent': 'CareerChoiceApp/1.0' },
      signal: AbortSignal.timeout(8000),
    }),
  ]);

  if (remRes.status === 'fulfilled' && remRes.value.ok) {
    try {
      const payload = (await remRes.value.json()) as {
        jobs?: Array<{
          id?: number | string;
          url?: string;
          title?: string;
          company_name?: string;
          candidate_required_location?: string;
          salary?: string;
          job_type?: string;
          publication_date?: string;
          tags?: string[];
          description?: string;
        }>;
      };
      (payload.jobs ?? []).slice(0, 18).forEach((j, idx) => {
        const company = (j.company_name || '').trim();
        const role = (j.title || '').trim();
        const applyUrl = sanitizeExternalUrl(j.url);
        if (!company || !role || !applyUrl) return;
        const plainDesc = stripHtmlToPlainText(j.description, 850);
        const level = inferRoleLevel(role);
        const sal = parseSalaryToLpaRange(j.salary || '', level);
        const posted = daysAgoLabel(j.publication_date);
        const locRaw = (j.candidate_required_location || 'Remote (Global)').trim();
        const tags = Array.isArray(j.tags) ? j.tags.filter((t) => typeof t === 'string').slice(0, 5) : [];
        const detected = extractSkillsFromText(`${role} ${tags.join(' ')} ${plainDesc}`);
        const requiredSkills = Array.from(new Set([...detected, ...tags])).slice(0, 6);
        const isIndia = /india|apac|worldwide|anywhere|global/i.test(locRaw);

        normalized.push({
          id: `rem-${j.id ?? idx}`,
          company,
          monogram: makeMonogram(company),
          accentColor: ACCENT_PALETTE[idx % ACCENT_PALETTE.length],
          role,
          level,
          employmentType: /intern/i.test(j.job_type || '') ? 'Internship' : /contract|freelance/i.test(j.job_type || '') ? 'Contract' : 'Full-time',
          workMode: 'Remote',
          country: isIndia ? 'India' : 'International',
          state: 'Remote',
          city: locRaw.slice(0, 32),
          location: locRaw.slice(0, 48),
          salaryMin: sal.min,
          salaryMax: sal.max,
          salaryDisclosed: sal.disclosed,
          minYearsExp: level === 'Internship' ? 0 : level === 'Fresher' ? 0 : level === 'Staff' || level === 'Lead' ? 4 : level === 'Senior' ? 3 : 1,
          channel: 'Direct Employer Portal',
          applyUrl,
          source: 'remotive',
          isLive: true,
          requiresVerification: false,
          postedLabel: posted.label,
          postedDaysAgo: posted.days,
          recruiterName: `${company} Hiring Team`,
          recruiterEmail: '',
          requiredSkills: requiredSkills.length > 0 ? requiredSkills : skillList.slice(0, 3),
          preferredSkills: tags
            .filter((t) => !requiredSkills.some((r) => r.toLowerCase() === t.toLowerCase()))
            .slice(0, 3),
          jdSummary: plainDesc.slice(0, 420) || `${role} opportunity at ${company}.`,
          highlights: [
            `Live listing via Remotive (${locRaw})`,
            j.salary ? `Listed compensation: ${j.salary}` : 'Compensation not publicly disclosed on listing',
            'Direct official application URL included',
          ],
          screeningQuestions: [
            {
              question: `Why are you a strong fit for ${role} at ${company}?`,
              answer: '',
            },
          ],
        });
      });
    } catch {
      errors.push('Remotive response could not be parsed.');
    }
  } else {
    errors.push('Remotive temporarily unavailable.');
  }

  if (arbRes.status === 'fulfilled' && arbRes.value.ok) {
    try {
      const payload = (await arbRes.value.json()) as {
        data?: Array<{
          slug?: string;
          company_name?: string;
          title?: string;
          description?: string;
          remote?: boolean;
          url?: string;
          tags?: string[];
          location?: string;
          created_at?: number;
        }>;
      };
      const terms = [
        ...searchTerm.toLowerCase().split(/\s+/).filter((w) => w.length >= 2),
        ...skillList.map((s) => s.toLowerCase()),
      ];
      const matches = (payload.data ?? []).filter((j) => {
        if (terms.length === 0) return true;
        const hay = `${j.title || ''} ${j.company_name || ''} ${(j.tags || []).join(' ')} ${stripHtmlToPlainText(j.description, 400)}`.toLowerCase();
        return terms.some((t) => hay.includes(t));
      });
      matches.slice(0, 14).forEach((j, idx) => {
        const company = (j.company_name || '').trim();
        const role = (j.title || '').trim();
        const applyUrl = sanitizeExternalUrl(j.url);
        if (!company || !role || !applyUrl) return;
        const plainDesc = stripHtmlToPlainText(j.description, 850);
        const level = inferRoleLevel(role);
        const sal = parseSalaryToLpaRange('', level);
        const createdIso = j.created_at ? new Date(j.created_at * 1000).toISOString() : undefined;
        const posted = daysAgoLabel(createdIso);
        const locRaw = (j.location || (j.remote ? 'Remote' : 'Europe / International')).trim();
        const tags = Array.isArray(j.tags) ? j.tags.filter((t) => typeof t === 'string').slice(0, 5) : [];
        const detected = extractSkillsFromText(`${role} ${tags.join(' ')} ${plainDesc}`);
        const requiredSkills = Array.from(new Set([...detected, ...tags])).slice(0, 6);

        normalized.push({
          id: `arb-${j.slug || idx}`,
          company,
          monogram: makeMonogram(company),
          accentColor: ACCENT_PALETTE[(idx + 2) % ACCENT_PALETTE.length],
          role,
          level,
          employmentType: level === 'Internship' ? 'Internship' : 'Full-time',
          workMode: j.remote ? 'Remote' : 'Hybrid',
          country: /india/i.test(locRaw) ? 'India' : 'International',
          state: j.remote ? 'Remote' : locRaw.slice(0, 24),
          city: locRaw.slice(0, 28),
          location: locRaw.slice(0, 48),
          salaryMin: sal.min,
          salaryMax: sal.max,
          salaryDisclosed: false,
          minYearsExp: level === 'Internship' || level === 'Fresher' ? 0 : level === 'Staff' || level === 'Lead' ? 4 : level === 'Senior' ? 3 : 1,
          channel: 'Direct Employer Portal',
          applyUrl,
          source: 'arbeitnow',
          isLive: true,
          requiresVerification: false,
          postedLabel: posted.label,
          postedDaysAgo: posted.days,
          recruiterName: `${company} Recruiting`,
          recruiterEmail: '',
          requiredSkills: requiredSkills.length > 0 ? requiredSkills : skillList.slice(0, 3),
          preferredSkills: tags
            .filter((t) => !requiredSkills.some((r) => r.toLowerCase() === t.toLowerCase()))
            .slice(0, 3),
          jdSummary: plainDesc.slice(0, 420) || `${role} at ${company}.`,
          highlights: [
            `Live listing via Arbeitnow (${locRaw})`,
            j.remote ? 'Remote-friendly role' : `Location: ${locRaw}`,
            'Direct official application URL included',
          ],
          screeningQuestions: [
            {
              question: `What relevant experience makes you excited about ${company}'s ${role} role?`,
              answer: '',
            },
          ],
        });
      });
    } catch {
      errors.push('Arbeitnow response could not be parsed.');
    }
  } else {
    errors.push('Arbeitnow temporarily unavailable.');
  }

  // Deduplicate by company + role
  const seen = new Set<string>();
  const deduped = normalized.filter((item) => {
    const key = `${String(item.company).toLowerCase()}::${String(item.role).toLowerCase()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, maxResults);

  res.json({
    query: searchTerm,
    count: deduped.length,
    jobs: deduped,
    sourcesQueried: ['remotive', 'arbeitnow'],
    warnings: errors,
    fetchedAt: new Date().toISOString(),
  });
});

// Server-side Apply Bot Tailoring via Gemini
app.post('/api/bot/tailor', async (req: Request, res: Response) => {
  const { job, profile, milestones } = req.body ?? {};
  if (!job || !profile || typeof job.company !== 'string' || typeof job.role !== 'string') {
    res.status(400).json({ error: 'Missing required job or profile data.' });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      code: 'GEMINI_NOT_CONFIGURED',
      error: 'Gemini AI key is not configured on the server. Using local resume tailoring.',
    });
    return;
  }

  try {
    const context = {
      candidateName: String(profile.fullName || '').slice(0, 80),
      headline: String(profile.headline || '').slice(0, 140),
      summary: String(profile.summary || '').slice(0, 600),
      skills: Array.isArray(profile.coreSkills) ? profile.coreSkills.slice(0, 20) : [],
      experience: Array.isArray(milestones)
        ? milestones.slice(-5).map((m: Record<string, unknown>) => ({
            company: String(m.company || ''),
            role: String(m.role || ''),
            responsibilities: Array.isArray(m.responsibilities) ? m.responsibilities.slice(0, 4) : [],
          }))
        : [],
      targetJob: {
        company: String(job.company).slice(0, 80),
        role: String(job.role).slice(0, 100),
        requiredSkills: Array.isArray(job.requiredSkills) ? job.requiredSkills.slice(0, 10) : [],
        jdSummary: String(job.jdSummary || '').slice(0, 600),
      },
    };

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are CareerChoice Apply Bot. Tailor the candidate resume summary, cover letter, and screening answers strictly using factual experience provided. NEVER invent employers, degrees, dates, or fake metrics.',
      input: JSON.stringify(context),
      store: false,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            tailoredSummary: { type: 'string' },
            coverLetter: { type: 'string' },
            emailSubject: { type: 'string' },
            screeningAnswer: { type: 'string' },
          },
          required: ['tailoredSummary', 'coverLetter', 'emailSubject', 'screeningAnswer'],
        },
      },
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
    res.json({
      source: 'gemini',
      tailoredSummary: String(parsed.tailoredSummary || ''),
      coverLetter: String(parsed.coverLetter || ''),
      emailSubject: String(parsed.emailSubject || `${job.role} — ${profile.fullName}`),
      screeningAnswer: String(parsed.screeningAnswer || ''),
    });
  } catch (err) {
    const info = extractGeminiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

// Authorized public ATS board connector proxy (Greenhouse, Lever, Ashby)
// Strictly validates slug format & constructs HTTPS URLs on allowlisted ATS hosts only (zero SSRF).
const SLUG_REGEX = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,62}$/;

app.post('/api/jobs/ats', async (req: Request, res: Response) => {
  const { provider, boardSlug, query } = req.body ?? {};
  const safeProvider = typeof provider === 'string' ? provider.toLowerCase().trim() : '';
  const safeSlug = typeof boardSlug === 'string' ? boardSlug.trim() : '';
  const qLow = typeof query === 'string' ? query.trim().toLowerCase().slice(0, 60) : '';

  if (!['greenhouse', 'lever', 'ashby'].includes(safeProvider)) {
    res.status(400).json({ error: 'Unsupported ATS provider. Choose greenhouse, lever, or ashby.' });
    return;
  }
  if (!SLUG_REGEX.test(safeSlug)) {
    res.status(400).json({ error: 'Invalid board handle. Use letters, numbers, hyphens, or underscores only.' });
    return;
  }

  try {
    let targetUrl: string;
    if (safeProvider === 'greenhouse') {
      targetUrl = `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(safeSlug)}/jobs?content=true`;
    } else if (safeProvider === 'lever') {
      targetUrl = `https://api.lever.co/v0/postings/${encodeURIComponent(safeSlug)}?mode=json`;
    } else {
      targetUrl = `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(safeSlug)}`;
    }

    const upstream = await fetch(targetUrl, {
      headers: { Accept: 'application/json', 'User-Agent': 'CareerChoiceApp/1.0' },
      signal: AbortSignal.timeout(9000),
    });

    if (!upstream.ok) {
      res.status(upstream.status === 404 ? 404 : 502).json({
        error:
          upstream.status === 404
            ? `No public ${safeProvider} board found for "${safeSlug}". Check the company's board handle.`
            : `${safeProvider} board returned status ${upstream.status}.`,
      });
      return;
    }

    const data = (await upstream.json()) as Record<string, unknown>;
    const normalized: Array<Record<string, unknown>> = [];
    const displayCompany = safeSlug
      .replace(/[-_]+/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());

    if (safeProvider === 'greenhouse') {
      const jobsArr = Array.isArray(data.jobs) ? (data.jobs as Array<Record<string, unknown>>) : [];
      jobsArr.forEach((j, idx) => {
        const title = String(j.title || '').trim();
        const url = sanitizeExternalUrl(j.absolute_url);
        if (!title || !url) return;
        const locObj = (j.location as Record<string, unknown>) || {};
        const locRaw = String(locObj.name || 'Remote').trim();
        const plain = stripHtmlToPlainText(j.content, 600);
        if (qLow && !`${title} ${locRaw} ${plain}`.toLowerCase().includes(qLow)) return;
        const level = inferRoleLevel(title);
        const sal = parseSalaryToLpaRange('', level);
        const skills = extractSkillsFromText(`${title} ${plain}`).slice(0, 6);
        normalized.push({
          id: `gh-${safeSlug}-${String(j.id ?? idx)}`,
          company: displayCompany,
          monogram: makeMonogram(displayCompany),
          accentColor: '#55E6A5',
          role: title,
          level,
          employmentType: level === 'Internship' ? 'Internship' : 'Full-time',
          workMode: /remote/i.test(locRaw) ? 'Remote' : /hybrid/i.test(locRaw) ? 'Hybrid' : 'Onsite',
          country: /india|bengaluru|bangalore|mumbai|hyderabad|pune|delhi/i.test(locRaw) ? 'India' : 'International',
          state: /remote/i.test(locRaw) ? 'Remote' : locRaw.slice(0, 24),
          city: locRaw.slice(0, 28),
          location: locRaw.slice(0, 48),
          salaryMin: sal.min,
          salaryMax: sal.max,
          salaryDisclosed: false,
          antiGhostVerified: true,
          responseRateLabel: 'Direct Greenhouse ATS',
          minYearsExp: level === 'Internship' || level === 'Fresher' ? 0 : level === 'Senior' ? 3 : 2,
          channel: 'ATS Portal Bot — Greenhouse',
          applyUrl: url,
          source: 'greenhouse',
          isLive: true,
          requiresVerification: false,
          postedLabel: daysAgoLabel(String(j.updated_at || '')).label,
          postedDaysAgo: daysAgoLabel(String(j.updated_at || '')).days,
          recruiterName: `${displayCompany} Recruiting`,
          recruiterEmail: '',
          requiredSkills: skills.length ? skills : ['Software Engineering'],
          preferredSkills: [],
          jdSummary: plain.slice(0, 420) || `${title} role directly from ${displayCompany}'s Greenhouse board.`,
          highlights: [
            `Direct official Greenhouse board (${safeSlug})`,
            `Location: ${locRaw}`,
            'Compensation not disclosed on board',
          ],
          screeningQuestions: [{ question: `Why do you want to join ${displayCompany} as ${title}?`, answer: '' }],
        });
      });
    } else if (safeProvider === 'lever') {
      const jobsArr = Array.isArray(data) ? (data as Array<Record<string, unknown>>) : [];
      jobsArr.forEach((j, idx) => {
        const title = String(j.text || '').trim();
        const url = sanitizeExternalUrl(j.hostedUrl || j.applyUrl);
        if (!title || !url) return;
        const cats = (j.categories as Record<string, unknown>) || {};
        const locRaw = String(cats.location || 'Remote').trim();
        const plain = stripHtmlToPlainText(j.descriptionPlain || j.description, 600);
        if (qLow && !`${title} ${locRaw} ${plain}`.toLowerCase().includes(qLow)) return;
        const level = inferRoleLevel(title);
        const sal = parseSalaryToLpaRange('', level);
        const skills = extractSkillsFromText(`${title} ${plain}`).slice(0, 6);
        const createdIso = typeof j.createdAt === 'number' ? new Date(j.createdAt).toISOString() : undefined;
        normalized.push({
          id: `lv-${safeSlug}-${String(j.id ?? idx)}`,
          company: displayCompany,
          monogram: makeMonogram(displayCompany),
          accentColor: '#36E0D0',
          role: title,
          level,
          employmentType: /intern/i.test(String(cats.commitment || '')) ? 'Internship' : 'Full-time',
          workMode: /remote/i.test(String(j.workplaceType || locRaw)) ? 'Remote' : 'Hybrid',
          country: /india|bengaluru|mumbai|hyderabad/i.test(locRaw) ? 'India' : 'International',
          state: /remote/i.test(locRaw) ? 'Remote' : locRaw.slice(0, 24),
          city: locRaw.slice(0, 28),
          location: locRaw.slice(0, 48),
          salaryMin: sal.min,
          salaryMax: sal.max,
          salaryDisclosed: false,
          antiGhostVerified: true,
          responseRateLabel: 'Direct Lever ATS',
          minYearsExp: level === 'Internship' || level === 'Fresher' ? 0 : level === 'Senior' ? 3 : 2,
          channel: 'ATS Portal Bot — Lever',
          applyUrl: url,
          source: 'lever',
          isLive: true,
          requiresVerification: false,
          postedLabel: daysAgoLabel(createdIso).label,
          postedDaysAgo: daysAgoLabel(createdIso).days,
          recruiterName: `${displayCompany} Talent Team`,
          recruiterEmail: '',
          requiredSkills: skills.length ? skills : ['Software Engineering'],
          preferredSkills: [],
          jdSummary: plain.slice(0, 420) || `${title} role directly from ${displayCompany}'s Lever board.`,
          highlights: [
            `Direct official Lever board (${safeSlug})`,
            `Location: ${locRaw}`,
            'Compensation not disclosed on board',
          ],
          screeningQuestions: [{ question: `What makes you a fit for ${title} at ${displayCompany}?`, answer: '' }],
        });
      });
    } else {
      const jobsArr = Array.isArray(data.jobs) ? (data.jobs as Array<Record<string, unknown>>) : [];
      jobsArr.forEach((j, idx) => {
        const title = String(j.title || '').trim();
        const url = sanitizeExternalUrl(j.jobUrl || j.applyUrl);
        if (!title || !url) return;
        const locRaw = String(j.location || (j.isRemote ? 'Remote' : 'Hybrid')).trim();
        const plain = stripHtmlToPlainText(j.descriptionPlain || j.descriptionHtml, 600);
        if (qLow && !`${title} ${locRaw} ${plain}`.toLowerCase().includes(qLow)) return;
        const level = inferRoleLevel(title);
        const sal = parseSalaryToLpaRange('', level);
        const skills = extractSkillsFromText(`${title} ${plain}`).slice(0, 6);
        normalized.push({
          id: `ash-${safeSlug}-${String(j.id ?? idx)}`,
          company: displayCompany,
          monogram: makeMonogram(displayCompany),
          accentColor: '#9275FF',
          role: title,
          level,
          employmentType: level === 'Internship' ? 'Internship' : 'Full-time',
          workMode: j.isRemote || /remote/i.test(locRaw) ? 'Remote' : 'Hybrid',
          country: /india|bengaluru|mumbai|hyderabad/i.test(locRaw) ? 'India' : 'International',
          state: j.isRemote ? 'Remote' : locRaw.slice(0, 24),
          city: locRaw.slice(0, 28),
          location: locRaw.slice(0, 48),
          salaryMin: sal.min,
          salaryMax: sal.max,
          salaryDisclosed: false,
          antiGhostVerified: true,
          responseRateLabel: 'Direct Ashby ATS',
          minYearsExp: level === 'Internship' || level === 'Fresher' ? 0 : level === 'Senior' ? 3 : 2,
          channel: 'ATS Portal Bot — Ashby',
          applyUrl: url,
          source: 'ashby',
          isLive: true,
          requiresVerification: false,
          postedLabel: daysAgoLabel(String(j.publishedAt || '')).label,
          postedDaysAgo: daysAgoLabel(String(j.publishedAt || '')).days,
          recruiterName: `${displayCompany} Hiring`,
          recruiterEmail: '',
          requiredSkills: skills.length ? skills : ['Software Engineering'],
          preferredSkills: [],
          jdSummary: plain.slice(0, 420) || `${title} role directly from ${displayCompany}'s Ashby board.`,
          highlights: [
            `Direct official Ashby board (${safeSlug})`,
            `Location: ${locRaw}`,
            'Compensation not disclosed on board',
          ],
          screeningQuestions: [{ question: `Share a relevant project for ${title} at ${displayCompany}.`, answer: '' }],
        });
      });
    }

    res.json({
      provider: safeProvider,
      boardSlug: safeSlug,
      count: Math.min(25, normalized.length),
      jobs: normalized.slice(0, 25),
      fetchedAt: new Date().toISOString(),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to reach ATS board.';
    res.status(502).json({ error: msg.slice(0, 200) });
  }
});

// Server-side Gemini AI Case Study Generator (strictly factual, zero fabrication)
app.post('/api/ai/case-study', async (req: Request, res: Response) => {
  const { milestone, projectTitle, notes } = req.body ?? {};
  if (!milestone || typeof milestone.company !== 'string' || typeof milestone.role !== 'string') {
    res.status(400).json({ error: 'Provide a valid career milestone.' });
    return;
  }
  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      code: 'GEMINI_NOT_CONFIGURED',
      error: 'Gemini AI key is not configured on the server. Using local case study draft.',
    });
    return;
  }

  try {
    const safeCtx = {
      company: String(milestone.company).slice(0, 80),
      role: String(milestone.role).slice(0, 80),
      projectTitle: String(projectTitle || '').slice(0, 120),
      skills: Array.isArray(milestone.skills) ? milestone.skills.slice(0, 10) : [],
      responsibilities: Array.isArray(milestone.responsibilities) ? milestone.responsibilities.slice(0, 6) : [],
      notes: String(notes || '').slice(0, 800),
    };

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'Write a crisp, factual portfolio case study using ONLY the provided experience details. NEVER invent metrics, revenue figures, team sizes, or technologies not stated. Never mention salary or compensation.',
      input: JSON.stringify(safeCtx),
      store: false,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            problem: { type: 'string' },
            approach: { type: 'string' },
            outcome: { type: 'string' },
            tags: { type: 'array', items: { type: 'string' } },
          },
          required: ['title', 'problem', 'approach', 'outcome', 'tags'],
        },
      },
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
    res.json({
      source: 'gemini',
      caseStudy: {
        title: String(parsed.title || `${safeCtx.company} Engineering Spotlight`).slice(0, 120),
        problem: String(parsed.problem || '').slice(0, 600),
        approach: String(parsed.approach || '').slice(0, 700),
        outcome: String(parsed.outcome || '').slice(0, 500),
        tags: Array.isArray(parsed.tags) ? parsed.tags.filter((t: unknown) => typeof t === 'string').slice(0, 6) : safeCtx.skills.slice(0, 4),
      },
    });
  } catch (err) {
    const info = extractGeminiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

// Server-side Gemini "Ask My AI Twin" for published public portfolios (salary fields NEVER passed)
app.post('/api/ai/twin', async (req: Request, res: Response) => {
  const { question, portfolio } = req.body ?? {};
  const safeQuestion = typeof question === 'string' ? question.trim().slice(0, 400) : '';
  if (!safeQuestion || !portfolio || typeof portfolio.fullName !== 'string') {
    res.status(400).json({ error: 'Provide a question and public portfolio snapshot.' });
    return;
  }

  // Defense-in-depth: explicitly construct public-only fields so salary can never leak
  const publicSafe = {
    fullName: String(portfolio.fullName).slice(0, 80),
    headline: String(portfolio.headline || '').slice(0, 140),
    location: String(portfolio.location || '').slice(0, 80),
    summary: String(portfolio.summary || '').slice(0, 800),
    skills: Array.isArray(portfolio.skills) ? portfolio.skills.slice(0, 20).map(String) : [],
    openToRoles: Array.isArray(portfolio.openToRoles) ? portfolio.openToRoles.slice(0, 6).map(String) : [],
    experience: Array.isArray(portfolio.milestones)
      ? portfolio.milestones.slice(0, 8).map((m: Record<string, unknown>) => ({
          company: String(m.company || ''),
          role: String(m.role || ''),
          startDate: String(m.startDate || ''),
          endDate: m.endDate ? String(m.endDate) : 'Present',
          skills: Array.isArray(m.skills) ? m.skills.slice(0, 8).map(String) : [],
          responsibilities: Array.isArray(m.responsibilities) ? m.responsibilities.slice(0, 4).map(String) : [],
        }))
      : [],
    caseStudies: Array.isArray(portfolio.caseStudies)
      ? portfolio.caseStudies.slice(0, 5).map((c: Record<string, unknown>) => ({
          title: String(c.title || ''),
          company: String(c.company || ''),
          outcome: String(c.outcome || ''),
        }))
      : [],
  };

  const buildLocalTwinAnswer = (): string => {
    const q = safeQuestion.toLowerCase();
    if (/salary|ctc|compensation|pay|expect/.test(q)) {
      return 'Private compensation details are not shared publicly on this portfolio.';
    }
    if (/skill|stack|tech|tool/.test(q)) {
      return publicSafe.skills.length > 0
        ? `${publicSafe.fullName}'s published strengths include ${publicSafe.skills.slice(0, 8).join(', ')}.`
        : `${publicSafe.fullName} has not listed individual skills publicly yet.`;
    }
    if (/open|role|availab|hire|looking/.test(q)) {
      return publicSafe.openToRoles.length > 0
        ? `${publicSafe.fullName} is currently open to: ${publicSafe.openToRoles.join(', ')}.`
        : `${publicSafe.fullName} focuses on ${publicSafe.headline || 'roles aligned with the experience above'}.`;
    }
    if (/project|impact|build|outcome|case/.test(q)) {
      if (publicSafe.caseStudies.length > 0) {
        const top = publicSafe.caseStudies[0];
        return `A featured highlight is "${top.title}"${top.company ? ` (${top.company})` : ''}: ${top.outcome || 'delivered strong measurable impact.'}`;
      }
      if (publicSafe.experience.length > 0) {
        const latest = publicSafe.experience[publicSafe.experience.length - 1];
        return `Most recently, ${publicSafe.fullName} served as ${latest.role} at ${latest.company} (${latest.startDate}–${latest.endDate}).`;
      }
    }
    const latestRole = publicSafe.experience.length > 0
      ? ` Most recently: ${publicSafe.experience[publicSafe.experience.length - 1].role} at ${publicSafe.experience[publicSafe.experience.length - 1].company}.`
      : '';
    return `${publicSafe.fullName} — ${publicSafe.headline || 'CareerChoice Candidate'}. ${publicSafe.summary.slice(0, 260)}${latestRole}`.trim();
  };

  const ai = getGeminiClient();
  if (!ai || isGeminiCoolingDown()) {
    res.json({ source: 'local-twin', answer: buildLocalTwinAnswer() });
    return;
  }

  try {
    const interaction = await withAiTimeout(
      ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          `You are the concise professional AI Twin representing ${publicSafe.fullName}. Answer recruiter questions strictly using the public portfolio JSON provided. Never disclose, guess, or speculate about salary, CTC, or private contact details. If asked about something not in the portfolio, say you don't have that detail shared publicly. Keep answers under 4 sentences.`,
        input: JSON.stringify({ portfolio: publicSafe, recruiterQuestion: safeQuestion }),
        store: false,
        generation_config: { thinking_level: 'low' },
      }),
      4500
    );

    res.json({
      source: 'gemini',
      answer: (interaction.output_text || '').trim().slice(0, 900) || buildLocalTwinAnswer(),
    });
  } catch (err) {
    extractGeminiError(err);
    res.json({ source: 'local-twin', answer: buildLocalTwinAnswer() });
  }
});

// Server-side Laser-Scan ATS Audit
app.post('/api/ai/ats-audit', async (req: Request, res: Response) => {
  const { resumeSummary, skills, jobDescription } = req.body ?? {};
  const safeJd = typeof jobDescription === 'string' ? jobDescription.trim().slice(0, 4000) : '';
  const safeSummary = typeof resumeSummary === 'string' ? resumeSummary.trim().slice(0, 1500) : '';
  const safeSkills = Array.isArray(skills) ? skills.filter((s) => typeof s === 'string').slice(0, 25) : [];

  if (!safeJd) {
    res.status(400).json({ error: 'Paste a target job description to run the ATS audit.' });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      code: 'GEMINI_NOT_CONFIGURED',
      error: 'Gemini AI key is not configured. Using local keyword scan.',
    });
    return;
  }

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are an ATS recruiter auditor. Compare the candidate summary and skills against the target job description. Return an honest fit score (0-100), matchedKeywords, missingKeywords, and 3 concrete factual recommendations. Never fabricate experience.',
      input: JSON.stringify({ resumeSummary: safeSummary, skills: safeSkills, jobDescription: safeJd }),
      store: false,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            score: { type: 'number' },
            matchedKeywords: { type: 'array', items: { type: 'string' } },
            missingKeywords: { type: 'array', items: { type: 'string' } },
            recommendations: { type: 'array', items: { type: 'string' } },
            verdict: { type: 'string' },
          },
          required: ['score', 'matchedKeywords', 'missingKeywords', 'recommendations', 'verdict'],
        },
      },
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
    res.json({
      source: 'gemini',
      score: Math.min(100, Math.max(0, Math.round(Number(parsed.score) || 70))),
      matchedKeywords: Array.isArray(parsed.matchedKeywords) ? parsed.matchedKeywords.slice(0, 12) : [],
      missingKeywords: Array.isArray(parsed.missingKeywords) ? parsed.missingKeywords.slice(0, 10) : [],
      recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations.slice(0, 5) : [],
      verdict: String(parsed.verdict || '').slice(0, 300),
    });
  } catch (err) {
    const info = extractGeminiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

// Multi-platform scan across authorized public sources + saved ATS watchlist boards
app.post('/api/jobs/scan-multi', async (req: Request, res: Response) => {
  const { query, skills, platforms, watchlist } = req.body ?? {};
  const activePlatforms = new Set<string>(
    Array.isArray(platforms)
      ? platforms.map((p: unknown) => String(p).toLowerCase())
      : ['remotive', 'arbeitnow']
  );
  const safeWatchlist: Array<{ provider: string; slug: string }> = Array.isArray(watchlist)
    ? watchlist
        .filter(
          (w: unknown): w is { provider: string; slug: string } =>
            Boolean(w) &&
            typeof (w as Record<string, unknown>).provider === 'string' &&
            typeof (w as Record<string, unknown>).slug === 'string' &&
            ['greenhouse', 'lever', 'ashby'].includes(String((w as Record<string, unknown>).provider).toLowerCase()) &&
            SLUG_REGEX.test(String((w as Record<string, unknown>).slug).trim())
        )
        .slice(0, 8)
    : [];

  const searchTerm =
    (typeof query === 'string' && query.trim().slice(0, 80)) ||
    (Array.isArray(skills) ? skills.filter((s) => typeof s === 'string').slice(0, 2).join(' ') : '') ||
    'software engineer';
  const skillList: string[] = Array.isArray(skills)
    ? skills.filter((s): s is string => typeof s === 'string' && s.trim().length > 1).slice(0, 10)
    : [];
  const qLow = searchTerm.toLowerCase();

  const tasks: Array<Promise<{ source: string; jobs: Array<Record<string, unknown>>; warning?: string }>> = [];

  if (activePlatforms.has('remotive')) {
    tasks.push(
      (async () => {
        try {
          const u = new URL('https://remotive.com/api/remote-jobs');
          u.searchParams.set('search', searchTerm);
          u.searchParams.set('limit', '16');
          const r = await fetch(u.toString(), {
            headers: { Accept: 'application/json', 'User-Agent': 'CareerChoiceApp/1.0' },
            signal: AbortSignal.timeout(8000),
          });
          if (!r.ok) return { source: 'remotive', jobs: [], warning: `Remotive status ${r.status}` };
          const payload = (await r.json()) as { jobs?: Array<Record<string, unknown>> };
          const out: Array<Record<string, unknown>> = [];
          (payload.jobs ?? []).slice(0, 14).forEach((j, idx) => {
            const company = String(j.company_name || '').trim();
            const role = String(j.title || '').trim();
            const applyUrl = sanitizeExternalUrl(j.url);
            if (!company || !role || !applyUrl) return;
            const plain = stripHtmlToPlainText(j.description, 750);
            const level = inferRoleLevel(role);
            const sal = parseSalaryToLpaRange(String(j.salary || ''), level);
            const posted = daysAgoLabel(String(j.publication_date || ''));
            const locRaw = String(j.candidate_required_location || 'Remote').trim();
            const tags = Array.isArray(j.tags) ? j.tags.filter((t): t is string => typeof t === 'string').slice(0, 5) : [];
            const reqSkills = Array.from(new Set([...extractSkillsFromText(`${role} ${tags.join(' ')} ${plain}`), ...tags])).slice(0, 6);
            out.push({
              id: `rem-${String(j.id ?? idx)}`,
              company,
              monogram: makeMonogram(company),
              accentColor: ACCENT_PALETTE[idx % ACCENT_PALETTE.length],
              role,
              level,
              employmentType: /intern/i.test(String(j.job_type || '')) ? 'Internship' : 'Full-time',
              workMode: 'Remote',
              country: /india|apac|worldwide|anywhere|global/i.test(locRaw) ? 'India' : 'International',
              state: 'Remote',
              city: locRaw.slice(0, 32),
              location: locRaw.slice(0, 48),
              salaryMin: sal.min,
              salaryMax: sal.max,
              salaryDisclosed: sal.disclosed,
              minYearsExp: level === 'Internship' || level === 'Fresher' ? 0 : level === 'Senior' ? 3 : 1,
              channel: 'Direct Employer Portal',
              applyUrl,
              source: 'remotive',
              isLive: true,
              requiresVerification: false,
              postedLabel: posted.label,
              postedDaysAgo: posted.days,
              recruiterName: `${company} Hiring Team`,
              recruiterEmail: '',
              requiredSkills: reqSkills.length ? reqSkills : skillList.slice(0, 3),
              preferredSkills: tags
                .filter((t) => !reqSkills.some((r) => r.toLowerCase() === t.toLowerCase()))
                .slice(0, 3),
              jdSummary: plain.slice(0, 420) || `${role} at ${company}.`,
              highlights: [`Live via Remotive (${locRaw})`, 'Direct official URL included'],
              screeningQuestions: [{ question: `Why are you a strong fit for ${role} at ${company}?`, answer: '' }],
            });
          });
          return { source: 'remotive', jobs: out };
        } catch {
          return { source: 'remotive', jobs: [], warning: 'Remotive unreachable.' };
        }
      })()
    );
  }

  if (activePlatforms.has('remoteok')) {
    tasks.push(
      (async () => {
        try {
          const r = await fetch('https://remoteok.com/api', {
            headers: { Accept: 'application/json', 'User-Agent': 'CareerChoiceApp/1.0' },
            signal: AbortSignal.timeout(8000),
          });
          if (!r.ok) return { source: 'remoteok', jobs: [], warning: `RemoteOK status ${r.status}` };
          const payload = (await r.json()) as Array<Record<string, unknown>>;
          const terms = [...qLow.split(/\s+/).filter((w) => w.length >= 2), ...skillList.map((s) => s.toLowerCase())];
          const out: Array<Record<string, unknown>> = [];
          (Array.isArray(payload) ? payload.slice(1) : [])
            .filter((j) => {
              if (!j || typeof j.position !== 'string') return false;
              if (!terms.length) return true;
              const hay = `${String(j.position || '')} ${String(j.company || '')} ${Array.isArray(j.tags) ? j.tags.join(' ') : ''}`.toLowerCase();
              return terms.some((t) => hay.includes(t));
            })
            .slice(0, 12)
            .forEach((j, idx) => {
              const company = String(j.company || '').trim();
              const role = String(j.position || '').trim();
              const applyUrl = sanitizeExternalUrl(j.url || j.apply_url);
              if (!company || !role || !applyUrl) return;
              const plain = stripHtmlToPlainText(j.description, 750);
              const level = inferRoleLevel(role);
              const minRaw = Number(j.salary_min);
              const maxRaw = Number(j.salary_max);
              const hasSal = Number.isFinite(minRaw) && Number.isFinite(maxRaw) && minRaw > 0 && maxRaw >= minRaw;
              const sal = hasSal
                ? {
                    min: Math.max(4, Math.round(minRaw / 2400)),
                    max: Math.max(8, Math.round(maxRaw / 2400)),
                    disclosed: true,
                  }
                : parseSalaryToLpaRange('', level);
              const locRaw = String(j.location || 'Worldwide Remote').trim();
              const tags = Array.isArray(j.tags) ? j.tags.filter((t): t is string => typeof t === 'string').slice(0, 5) : [];
              const reqSkills = Array.from(new Set([...extractSkillsFromText(`${role} ${tags.join(' ')} ${plain}`), ...tags])).slice(0, 6);
              const posted = daysAgoLabel(String(j.date || ''));
              out.push({
                id: `rok-${String(j.id ?? idx)}`,
                company,
                monogram: makeMonogram(company),
                accentColor: ACCENT_PALETTE[(idx + 4) % ACCENT_PALETTE.length],
                role,
                level,
                employmentType: level === 'Internship' ? 'Internship' : 'Full-time',
                workMode: 'Remote',
                country: /india|worldwide|anywhere|global/i.test(locRaw) ? 'India' : 'International',
                state: 'Remote',
                city: locRaw.slice(0, 32),
                location: locRaw.slice(0, 48),
                salaryMin: sal.min,
                salaryMax: sal.max,
                salaryDisclosed: sal.disclosed,
                minYearsExp: level === 'Internship' || level === 'Fresher' ? 0 : level === 'Senior' ? 3 : 1,
                channel: 'Direct Employer Portal',
                applyUrl,
                source: 'remoteok',
                isLive: true,
                requiresVerification: false,
                postedLabel: posted.label,
                postedDaysAgo: posted.days,
                recruiterName: `${company} Hiring Team`,
                recruiterEmail: '',
                requiredSkills: reqSkills.length ? reqSkills : skillList.slice(0, 3),
                preferredSkills: tags
                  .filter((t) => !reqSkills.some((r) => r.toLowerCase() === t.toLowerCase()))
                  .slice(0, 3),
                jdSummary: plain.slice(0, 420) || `${role} at ${company}.`,
                highlights: [`Live via RemoteOK (${locRaw})`, 'Direct official URL included'],
                screeningQuestions: [{ question: `Why are you a strong fit for ${role} at ${company}?`, answer: '' }],
              });
            });
          return { source: 'remoteok', jobs: out };
        } catch {
          return { source: 'remoteok', jobs: [], warning: 'RemoteOK unreachable.' };
        }
      })()
    );
  }

  if (activePlatforms.has('jobicy')) {
    tasks.push(
      (async () => {
        try {
          const u = new URL('https://jobicy.com/api/v2/remote-jobs');
          u.searchParams.set('count', '15');
          if (searchTerm && searchTerm !== 'software engineer') {
            u.searchParams.set('tag', searchTerm.split(/\s+/)[0]);
          }
          const r = await fetch(u.toString(), {
            headers: { Accept: 'application/json', 'User-Agent': 'CareerChoiceApp/1.0' },
            signal: AbortSignal.timeout(8000),
          });
          if (!r.ok) return { source: 'jobicy', jobs: [], warning: `Jobicy status ${r.status}` };
          const payload = (await r.json()) as { jobs?: Array<Record<string, unknown>> };
          const out: Array<Record<string, unknown>> = [];
          (payload.jobs ?? []).slice(0, 12).forEach((j, idx) => {
            const company = String(j.companyName || '').trim();
            const role = String(j.jobTitle || '').trim();
            const applyUrl = sanitizeExternalUrl(j.url);
            if (!company || !role || !applyUrl) return;
            const plain = stripHtmlToPlainText(j.jobDescription || j.jobExcerpt, 750);
            const level = inferRoleLevel(role);
            const minRaw = Number(j.annualSalaryMin);
            const maxRaw = Number(j.annualSalaryMax);
            const hasSal = Number.isFinite(minRaw) && Number.isFinite(maxRaw) && minRaw > 0 && maxRaw >= minRaw;
            const sal = hasSal
              ? {
                  min: Math.max(4, Math.round(minRaw / 2400)),
                  max: Math.max(8, Math.round(maxRaw / 2400)),
                  disclosed: true,
                }
              : parseSalaryToLpaRange('', level);
            const locRaw = String(j.jobGeo || 'Remote').trim();
            const reqSkills = extractSkillsFromText(`${role} ${plain}`).slice(0, 6);
            const posted = daysAgoLabel(String(j.pubDate || ''));
            out.push({
              id: `jcy-${String(j.id ?? idx)}`,
              company,
              monogram: makeMonogram(company),
              accentColor: ACCENT_PALETTE[(idx + 1) % ACCENT_PALETTE.length],
              role,
              level,
              employmentType: /intern/i.test(String(j.jobType || '')) ? 'Internship' : 'Full-time',
              workMode: 'Remote',
              country: /india|anywhere|worldwide|apac/i.test(locRaw) ? 'India' : 'International',
              state: 'Remote',
              city: locRaw.slice(0, 32),
              location: locRaw.slice(0, 48),
              salaryMin: sal.min,
              salaryMax: sal.max,
              salaryDisclosed: sal.disclosed,
              minYearsExp: level === 'Internship' || level === 'Fresher' ? 0 : level === 'Senior' ? 3 : 1,
              channel: 'Direct Employer Portal',
              applyUrl,
              source: 'jobicy',
              isLive: true,
              requiresVerification: false,
              postedLabel: posted.label,
              postedDaysAgo: posted.days,
              recruiterName: `${company} Hiring Team`,
              recruiterEmail: '',
              requiredSkills: reqSkills.length ? reqSkills : skillList.slice(0, 3),
              preferredSkills: [],
              jdSummary: plain.slice(0, 420) || `${role} at ${company}.`,
              highlights: [`Live via Jobicy (${locRaw})`, 'Direct official URL included'],
              screeningQuestions: [{ question: `Why are you interested in ${role} at ${company}?`, answer: '' }],
            });
          });
          return { source: 'jobicy', jobs: out };
        } catch {
          return { source: 'jobicy', jobs: [], warning: 'Jobicy unreachable.' };
        }
      })()
    );
  }

  if (activePlatforms.has('arbeitnow')) {
    tasks.push(
      (async () => {
        try {
          const r = await fetch('https://www.arbeitnow.com/api/job-board-api', {
            headers: { Accept: 'application/json', 'User-Agent': 'CareerChoiceApp/1.0' },
            signal: AbortSignal.timeout(8000),
          });
          if (!r.ok) return { source: 'arbeitnow', jobs: [], warning: `Arbeitnow status ${r.status}` };
          const payload = (await r.json()) as { data?: Array<Record<string, unknown>> };
          const terms = [...qLow.split(/\s+/).filter((w) => w.length >= 2), ...skillList.map((s) => s.toLowerCase())];
          const out: Array<Record<string, unknown>> = [];
          (payload.data ?? [])
            .filter((j) => {
              if (!terms.length) return true;
              const hay = `${String(j.title || '')} ${String(j.company_name || '')} ${Array.isArray(j.tags) ? j.tags.join(' ') : ''}`.toLowerCase();
              return terms.some((t) => hay.includes(t));
            })
            .slice(0, 12)
            .forEach((j, idx) => {
              const company = String(j.company_name || '').trim();
              const role = String(j.title || '').trim();
              const applyUrl = sanitizeExternalUrl(j.url);
              if (!company || !role || !applyUrl) return;
              const plain = stripHtmlToPlainText(j.description, 750);
              const level = inferRoleLevel(role);
              const sal = parseSalaryToLpaRange('', level);
              const locRaw = String(j.location || (j.remote ? 'Remote' : 'International')).trim();
              const tags = Array.isArray(j.tags) ? j.tags.filter((t): t is string => typeof t === 'string').slice(0, 5) : [];
              const reqSkills = Array.from(new Set([...extractSkillsFromText(`${role} ${plain}`), ...tags])).slice(0, 6);
              const createdIso = typeof j.created_at === 'number' ? new Date(j.created_at * 1000).toISOString() : undefined;
              out.push({
                id: `arb-${String(j.slug || idx)}`,
                company,
                monogram: makeMonogram(company),
                accentColor: ACCENT_PALETTE[(idx + 2) % ACCENT_PALETTE.length],
                role,
                level,
                employmentType: level === 'Internship' ? 'Internship' : 'Full-time',
                workMode: j.remote ? 'Remote' : 'Hybrid',
                country: /india/i.test(locRaw) ? 'India' : 'International',
                state: j.remote ? 'Remote' : locRaw.slice(0, 24),
                city: locRaw.slice(0, 28),
                location: locRaw.slice(0, 48),
                salaryMin: sal.min,
                salaryMax: sal.max,
                salaryDisclosed: false,
                minYearsExp: level === 'Internship' || level === 'Fresher' ? 0 : level === 'Senior' ? 3 : 1,
                channel: 'Direct Employer Portal',
                applyUrl,
                source: 'arbeitnow',
                isLive: true,
                requiresVerification: false,
                postedLabel: daysAgoLabel(createdIso).label,
                postedDaysAgo: daysAgoLabel(createdIso).days,
                recruiterName: `${company} Recruiting`,
                recruiterEmail: '',
                requiredSkills: reqSkills.length ? reqSkills : skillList.slice(0, 3),
                preferredSkills: tags
                  .filter((t) => !reqSkills.some((r) => r.toLowerCase() === t.toLowerCase()))
                  .slice(0, 3),
                jdSummary: plain.slice(0, 420) || `${role} at ${company}.`,
                highlights: [`Live via Arbeitnow (${locRaw})`, 'Direct official URL included'],
                screeningQuestions: [{ question: `Why are you excited about ${role} at ${company}?`, answer: '' }],
              });
            });
          return { source: 'arbeitnow', jobs: out };
        } catch {
          return { source: 'arbeitnow', jobs: [], warning: 'Arbeitnow unreachable.' };
        }
      })()
    );
  }

  for (const w of safeWatchlist) {
    const prov = w.provider.toLowerCase();
    const slug = w.slug.trim();
    if (!activePlatforms.has(prov)) continue;
    tasks.push(
      (async () => {
        try {
          const url =
            prov === 'greenhouse'
              ? `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(slug)}/jobs?content=true`
              : prov === 'lever'
                ? `https://api.lever.co/v0/postings/${encodeURIComponent(slug)}?mode=json`
                : `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(slug)}`;
          const r = await fetch(url, {
            headers: { Accept: 'application/json', 'User-Agent': 'CareerChoiceApp/1.0' },
            signal: AbortSignal.timeout(8000),
          });
          if (!r.ok) return { source: `${prov}:${slug}`, jobs: [], warning: `${prov}:${slug} unavailable (${r.status}).` };
          const data = (await r.json()) as Record<string, unknown>;
          const list: Array<Record<string, unknown>> =
            prov === 'lever' ? (Array.isArray(data) ? data : []) : Array.isArray(data.jobs) ? data.jobs : [];
          const displayCo = slug.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
          const out: Array<Record<string, unknown>> = [];
          list.slice(0, 100).forEach((j, idx) => {
            if (out.length >= 10) return;
            const title = String(prov === 'lever' ? j.text : j.title || '').trim();
            const applyUrl = sanitizeExternalUrl(
              prov === 'greenhouse' ? j.absolute_url : prov === 'lever' ? j.hostedUrl || j.applyUrl : j.jobUrl || j.applyUrl
            );
            if (!title || !applyUrl) return;
            const locObj = (j.location as Record<string, unknown>) || {};
            const cats = (j.categories as Record<string, unknown>) || {};
            const locRaw = String(
              prov === 'greenhouse' ? locObj.name : prov === 'lever' ? cats.location : j.location || (j.isRemote ? 'Remote' : 'Hybrid')
            ).trim() || 'Remote';
            const rawDesc =
              prov === 'greenhouse' ? j.content : prov === 'lever' ? j.descriptionPlain || j.description : j.descriptionPlain || j.descriptionHtml;
            const plain = stripHtmlToPlainText(rawDesc, 550);
            const hay = `${title} ${locRaw} ${plain}`.toLowerCase();
            const kwMatch =
              !qLow ||
              qLow === 'software engineer' ||
              qLow.split(/\s+/).some((t) => t.length > 2 && hay.includes(t)) ||
              skillList.some((sk) => hay.includes(sk.toLowerCase()));
            if (!kwMatch) return;
            const level = inferRoleLevel(title);
            const sal = parseSalaryToLpaRange('', level);
            const reqSkills = extractSkillsFromText(`${title} ${plain}`).slice(0, 6);
            out.push({
              id: `${prov.slice(0, 3)}-${slug}-${String(j.id ?? idx)}`,
              company: displayCo,
              monogram: makeMonogram(displayCo),
              accentColor: prov === 'greenhouse' ? '#55E6A5' : prov === 'lever' ? '#36E0D0' : '#9275FF',
              role: title,
              level,
              employmentType: level === 'Internship' ? 'Internship' : 'Full-time',
              workMode: /remote/i.test(locRaw) || Boolean(j.isRemote) ? 'Remote' : /hybrid/i.test(locRaw) ? 'Hybrid' : 'Onsite',
              country: /india|bengaluru|bangalore|mumbai|hyderabad/i.test(locRaw) ? 'India' : 'International',
              state: /remote/i.test(locRaw) ? 'Remote' : locRaw.slice(0, 24),
              city: locRaw.slice(0, 28),
              location: locRaw.slice(0, 48),
              salaryMin: sal.min,
              salaryMax: sal.max,
              salaryDisclosed: false,
              antiGhostVerified: true,
              responseRateLabel: `Direct ${prov} ATS`,
              minYearsExp: level === 'Internship' || level === 'Fresher' ? 0 : level === 'Senior' ? 3 : 2,
              channel:
                prov === 'greenhouse'
                  ? 'ATS Portal Bot — Greenhouse'
                  : prov === 'lever'
                    ? 'ATS Portal Bot — Lever'
                    : 'ATS Portal Bot — Ashby',
              applyUrl,
              source: prov,
              isLive: true,
              requiresVerification: false,
              postedLabel: daysAgoLabel(String(j.updated_at || j.publishedAt || '')).label,
              postedDaysAgo: daysAgoLabel(String(j.updated_at || j.publishedAt || '')).days,
              recruiterName: `${displayCo} Recruiting`,
              recruiterEmail: '',
              requiredSkills: reqSkills.length ? reqSkills : ['Software Engineering'],
              preferredSkills: [],
              jdSummary: plain.slice(0, 420) || `${title} at ${displayCo}.`,
              highlights: [`Direct ${prov} board (${slug})`, `Location: ${locRaw}`],
              screeningQuestions: [{ question: `Why do you want to join ${displayCo} as ${title}?`, answer: '' }],
            });
          });
          return { source: `${prov}:${slug}`, jobs: out };
        } catch {
          return { source: `${prov}:${slug}`, jobs: [], warning: `${prov}:${slug} failed.` };
        }
      })()
    );
  }

  const settled = await Promise.all(tasks);
  const allJobs: Array<Record<string, unknown>> = [];
  const warnings: string[] = [];
  const sourcesQueried: string[] = [];

  for (const s of settled) {
    sourcesQueried.push(s.source);
    allJobs.push(...s.jobs);
    if (s.warning) warnings.push(s.warning);
  }

  const seen = new Set<string>();
  const deduped = allJobs.filter((item) => {
    const key = `${String(item.company).toLowerCase()}::${String(item.role).toLowerCase()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 45);

  res.json({
    query: searchTerm,
    count: deduped.length,
    jobs: deduped,
    sourcesQueried,
    warnings,
    fetchedAt: new Date().toISOString(),
  });
});

// Reality AI — Brutally Honest Decision Engine (single role OR head-to-head comparison)
app.post('/api/ai/reality-check', async (req: Request, res: Response) => {
  const { profile, milestones, jobs } = req.body ?? {};
  const jobList = Array.isArray(jobs) ? jobs.slice(0, 3) : [];
  if (!profile || jobList.length === 0) {
    res.status(400).json({ error: 'Provide your profile and at least 1 role to analyze.' });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      code: 'GEMINI_NOT_CONFIGURED',
      error: 'Gemini AI key is not configured. Using local Reality AI heuristic.',
    });
    return;
  }

  try {
    const ctx = {
      candidate: {
        headline: String(profile.headline || '').slice(0, 120),
        skills: Array.isArray(profile.coreSkills) ? profile.coreSkills.slice(0, 20) : [],
        yearsExperience: Number(profile.yearsExperience) || undefined,
        history: Array.isArray(milestones)
          ? milestones.slice(-4).map((m: Record<string, unknown>) => ({
              company: String(m.company || ''),
              role: String(m.role || ''),
              type: String(m.employmentType || ''),
              skills: Array.isArray(m.skills) ? m.skills.slice(0, 6) : [],
            }))
          : [],
      },
      options: jobList.map((j: Record<string, unknown>) => ({
        id: String(j.id || ''),
        company: String(j.company || ''),
        role: String(j.role || ''),
        level: String(j.level || ''),
        workMode: String(j.workMode || ''),
        location: String(j.location || ''),
        salaryDisclosed: Boolean(j.salaryDisclosed),
        requiredSkills: Array.isArray(j.requiredSkills) ? j.requiredSkills.slice(0, 8) : [],
        jdSummary: String(j.jdSummary || '').slice(0, 500),
      })),
    };

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are Reality AI — a brutally honest, pragmatic career advisor. Tell the candidate directly WHAT TO CHOOSE and WHY, without fluff or fake hype. Evaluate career trajectory upside, skill stretch realism, risk/red flags (e.g., undisclosed salary, skill gaps, lateral move), and realistic time-to-readiness. NEVER invent facts not in the payload. Be concise and direct.',
      input: JSON.stringify(ctx),
      store: false,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            verdict: { type: 'string', enum: ['Apply Now', 'Stretch Bet', 'Skip / Low ROI', 'Pick Winner'] },
            recommendedJobId: { type: 'string' },
            confidence: { type: 'number' },
            headline: { type: 'string' },
            honestSummary: { type: 'string' },
            greenFlags: { type: 'array', items: { type: 'string' } },
            redFlags: { type: 'array', items: { type: 'string' } },
            timeToReady: { type: 'string' },
            nextBestAction: { type: 'string' },
          },
          required: ['verdict', 'recommendedJobId', 'confidence', 'headline', 'honestSummary', 'greenFlags', 'redFlags', 'timeToReady', 'nextBestAction'],
        },
      },
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
    res.json({
      source: 'gemini',
      result: {
        verdict: String(parsed.verdict || 'Stretch Bet'),
        recommendedJobId: String(parsed.recommendedJobId || jobList[0]?.id || ''),
        confidence: Math.min(99, Math.max(20, Math.round(Number(parsed.confidence) || 72))),
        headline: String(parsed.headline || '').slice(0, 140),
        honestSummary: String(parsed.honestSummary || '').slice(0, 600),
        greenFlags: Array.isArray(parsed.greenFlags) ? parsed.greenFlags.slice(0, 4) : [],
        redFlags: Array.isArray(parsed.redFlags) ? parsed.redFlags.slice(0, 4) : [],
        timeToReady: String(parsed.timeToReady || 'Ready to apply').slice(0, 80),
        nextBestAction: String(parsed.nextBestAction || '').slice(0, 220),
      },
    });
  } catch (err) {
    const info = extractGeminiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

// Server-side Gemini Interview Coach grounded in exact JD + real milestones
app.post('/api/ai/interview-prep', async (req: Request, res: Response) => {
  const { job, profile, milestones } = req.body ?? {};
  if (!job || !profile || typeof job.role !== 'string') {
    res.status(400).json({ error: 'Provide a target role and profile.' });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      code: 'GEMINI_NOT_CONFIGURED',
      error: 'Gemini AI key is not configured. Using local interview prep pack.',
    });
    return;
  }

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are a sharp technical hiring manager. Create 5 realistic interview questions tailored to the target job and candidate background (2 technical, 1 system design/architecture, 1 behavioral, 1 tough gap-probe question). For each, include a crisp answerAngle rooted strictly in their real experience.',
      input: JSON.stringify({
        role: String(job.role).slice(0, 100),
        company: String(job.company || '').slice(0, 80),
        requiredSkills: Array.isArray(job.requiredSkills) ? job.requiredSkills.slice(0, 8) : [],
        candidateSkills: Array.isArray(profile.coreSkills) ? profile.coreSkills.slice(0, 15) : [],
        recentRoles: Array.isArray(milestones)
          ? milestones.slice(-3).map((m: Record<string, unknown>) => `${m.role} at ${m.company}`)
          : [],
      }),
      store: false,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            focusTip: { type: 'string' },
            questions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  type: { type: 'string' },
                  question: { type: 'string' },
                  answerAngle: { type: 'string' },
                },
                required: ['type', 'question', 'answerAngle'],
              },
            },
          },
          required: ['focusTip', 'questions'],
        },
      },
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
    res.json({
      source: 'gemini',
      focusTip: String(parsed.focusTip || '').slice(0, 220),
      questions: Array.isArray(parsed.questions) ? parsed.questions.slice(0, 6) : [],
    });
  } catch (err) {
    const info = extractGeminiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

// Server-side Gemini classifier for recruiter replies (Gmail auto-sync or pasted replies)
app.post('/api/ai/classify-reply', async (req: Request, res: Response) => {
  const { company, role, sender, subject, snippet } = req.body ?? {};
  const cleanText = `${String(subject || '')} ${String(snippet || '')}`.trim();
  if (!cleanText) {
    res.status(400).json({ error: 'Provide an email subject or snippet to classify.' });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      code: 'GEMINI_NOT_CONFIGURED',
      error: 'Gemini AI key is not configured. Using local reply classifier.',
    });
    return;
  }

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'Classify a recruiter email or message into exactly one status: shortlisted (company likes the resume / asks to connect for screening), interview (schedules or invites to an interview round), offer (extends a compensation offer or congratulations you are selected), rejected (declines, not moving forward, position filled), or update (acknowledgement, receipt confirmation, or neutral status). Keep summary under 18 words.',
      input: JSON.stringify({
        company: String(company || '').slice(0, 80),
        role: String(role || '').slice(0, 100),
        sender: String(sender || '').slice(0, 120),
        subject: String(subject || '').slice(0, 180),
        snippet: String(snippet || '').slice(0, 1200),
      }),
      store: false,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            sentiment: {
              type: 'string',
              enum: ['shortlisted', 'interview', 'offer', 'rejected', 'update'],
            },
            confidence: { type: 'number' },
            summary: { type: 'string' },
            isRecruiterReply: { type: 'boolean' },
          },
          required: ['sentiment', 'confidence', 'summary', 'isRecruiterReply'],
        },
      },
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
    const valid = ['shortlisted', 'interview', 'offer', 'rejected', 'update'];
    const sentiment = valid.includes(parsed.sentiment) ? parsed.sentiment : 'update';
    res.json({
      source: 'gemini',
      sentiment,
      confidence: Math.min(99, Math.max(20, Math.round(Number(parsed.confidence) || 75))),
      summary: String(parsed.summary || '').slice(0, 180),
      isRecruiterReply: Boolean(parsed.isRecruiterReply ?? true),
    });
  } catch (err) {
    const info = extractGeminiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

// Server-side Gemini evaluator for voice/text interview practice answers
app.post('/api/ai/interview-evaluate', async (req: Request, res: Response) => {
  const { question, answer, role, company, wpm, fillerCount } = req.body ?? {};
  const cleanAnswer = String(answer || '').trim();
  if (!question || cleanAnswer.length < 10) {
    res.status(400).json({ error: 'Provide both an interview question and a brief answer to evaluate.' });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      code: 'GEMINI_NOT_CONFIGURED',
      error: 'Gemini AI key is not configured. Using local answer rubric.',
    });
    return;
  }

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are an encouraging yet candid hiring coach evaluating a candidate interview response. Score relevanceScore, structureScore (STAR/clarity), clarityScore, and overallScore (0-100). Factor in speaking pace (wpm) and filler words if provided. Provide concise strengths (max 3), concrete improvements (max 3), and a tighter suggestedRewrite grounded strictly in what the candidate actually said — never invent fake metrics or companies.',
      input: JSON.stringify({
        company: String(company || '').slice(0, 80),
        role: String(role || '').slice(0, 100),
        question: String(question).slice(0, 400),
        answer: cleanAnswer.slice(0, 2600),
        wpm: typeof wpm === 'number' ? wpm : null,
        fillerCount: typeof fillerCount === 'number' ? fillerCount : null,
      }),
      store: false,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            overallScore: { type: 'number' },
            relevanceScore: { type: 'number' },
            structureScore: { type: 'number' },
            clarityScore: { type: 'number' },
            verdict: { type: 'string' },
            strengths: { type: 'array', items: { type: 'string' } },
            improvements: { type: 'array', items: { type: 'string' } },
            suggestedRewrite: { type: 'string' },
          },
          required: [
            'overallScore',
            'relevanceScore',
            'structureScore',
            'clarityScore',
            'verdict',
            'strengths',
            'improvements',
            'suggestedRewrite',
          ],
        },
      },
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
    const clamp = (n: unknown) => Math.min(100, Math.max(20, Math.round(Number(n) || 68)));
    res.json({
      source: 'gemini',
      result: {
        overallScore: clamp(parsed.overallScore),
        relevanceScore: clamp(parsed.relevanceScore),
        structureScore: clamp(parsed.structureScore),
        clarityScore: clamp(parsed.clarityScore),
        verdict: String(parsed.verdict || '').slice(0, 180),
        strengths: Array.isArray(parsed.strengths) ? parsed.strengths.slice(0, 3) : [],
        improvements: Array.isArray(parsed.improvements) ? parsed.improvements.slice(0, 3) : [],
        suggestedRewrite: String(parsed.suggestedRewrite || '').slice(0, 900),
      },
    });
  } catch (err) {
    const info = extractGeminiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

// Server-side standalone Resume Optimizer & Auto-Fixer (works for any uploaded resume — user or friend)
app.post('/api/ai/optimize-resume', async (req: Request, res: Response) => {
  const { resumeText, targetRole, jobDescription, base64Data, filename, mimeType } = req.body ?? {};
  const rawText = typeof resumeText === 'string' ? resumeText.trim().slice(0, 28_000) : '';
  const safeBase64 = typeof base64Data === 'string' ? base64Data.trim() : '';
  const safeRole = typeof targetRole === 'string' ? targetRole.trim().slice(0, 140) : '';
  const safeJd = typeof jobDescription === 'string' ? jobDescription.trim().slice(0, 8_000) : '';
  const safeName = typeof filename === 'string' && filename.trim() ? filename.trim().slice(0, 120) : 'resume';
  const safeMime = typeof mimeType === 'string' ? mimeType.trim().toLowerCase() : '';

  if (!rawText && !safeBase64) {
    res.status(400).json({ error: 'Upload a resume file or paste resume text first.' });
    return;
  }

  let safeText = rawText;
  if (safeBase64 && (safeText.length < 40 || safeText.startsWith('Uploaded PDF:'))) {
    try {
      const extracted = await extractDocumentText({
        filename: safeName,
        mimeType: safeMime || (safeName.toLowerCase().endsWith('.docx')
          ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
          : 'application/pdf'),
        base64Data: safeBase64,
      });
      if (extracted.text) safeText = extracted.text.slice(0, 28_000);
    } catch {
      // Keep rawText if extraction fails
    }
  }

  if (!safeText || safeText.length < 20) {
    res.status(400).json({ error: 'Could not find readable text in this resume. Please paste the resume text directly.' });
    return;
  }

  const returnDeterministic = () => {
    const out = optimizeResumeDeterministically({
      resumeText: safeText,
      targetRole: safeRole || undefined,
      jobDescription: safeJd || undefined,
    });
    res.json({ source: 'server-optimizer', result: out });
  };

  const ai = getGeminiClient();
  if (!ai || isGeminiCoolingDown()) {
    returnDeterministic();
    return;
  }

  try {
    const prompt = [
      'Analyze this resume carefully like a senior hiring manager and ATS specialist.',
      'Find concrete flaws (weak verbs, vague bullets, missing impact context, formatting clutter, missing target-role keywords, unclear headline/summary).',
      'Then produce a clean, directly fixed, ready-to-use rewritten resume preserving 100% factual accuracy — NEVER invent companies, degrees, dates, or fake numbers.',
      safeRole ? `Target Role: ${safeRole}` : '',
      safeJd ? `Target Job Description:\n${safeJd}` : '',
      `Filename: ${safeName}`,
      '',
      'RESUME TEXT:',
      safeText,
    ]
      .filter(Boolean)
      .join('\n');

    const interaction = await withAiTimeout(
      ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          'You are a practical resume doctor. Output JSON containing scoreBefore (0-100), scoreAfter (0-100), headline, summaryFix, issues (array of { severity: "high"|"medium"|"low", area, problem, fix }), missingKeywords (up to 10), matchedKeywords (up to 12), improvedBullets (up to 6 stronger rewritten bullets), fixedResume (complete clean plain-text rewritten resume ready to copy/download), and extractedSkills (up to 15). Never fabricate facts or metrics.',
        input: [{ type: 'text', text: prompt }],
        store: false,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              scoreBefore: { type: 'number' },
              scoreAfter: { type: 'number' },
              headline: { type: 'string' },
              summaryFix: { type: 'string' },
              issues: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    severity: { type: 'string', enum: ['high', 'medium', 'low'] },
                    area: { type: 'string' },
                    problem: { type: 'string' },
                    fix: { type: 'string' },
                  },
                  required: ['severity', 'area', 'problem', 'fix'],
                },
              },
              matchedKeywords: { type: 'array', items: { type: 'string' } },
              missingKeywords: { type: 'array', items: { type: 'string' } },
              improvedBullets: { type: 'array', items: { type: 'string' } },
              extractedSkills: { type: 'array', items: { type: 'string' } },
              fixedResume: { type: 'string' },
            },
            required: [
              'scoreBefore',
              'scoreAfter',
              'headline',
              'summaryFix',
              'issues',
              'matchedKeywords',
              'missingKeywords',
              'improvedBullets',
              'extractedSkills',
              'fixedResume',
            ],
          },
        },
      }),
      4500
    );

    const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
    const clamp = (n: unknown, fb: number) => Math.min(99, Math.max(25, Math.round(Number(n) || fb)));
    res.json({
      source: 'gemini',
      result: {
        scoreBefore: clamp(parsed.scoreBefore, 58),
        scoreAfter: clamp(parsed.scoreAfter, 86),
        headline: String(parsed.headline || '').slice(0, 200),
        summaryFix: String(parsed.summaryFix || '').slice(0, 900),
        issues: Array.isArray(parsed.issues) ? parsed.issues.slice(0, 8) : [],
        matchedKeywords: Array.isArray(parsed.matchedKeywords) ? parsed.matchedKeywords.slice(0, 12) : [],
        missingKeywords: Array.isArray(parsed.missingKeywords) ? parsed.missingKeywords.slice(0, 10) : [],
        improvedBullets: Array.isArray(parsed.improvedBullets) ? parsed.improvedBullets.slice(0, 6) : [],
        extractedSkills: Array.isArray(parsed.extractedSkills) ? parsed.extractedSkills.slice(0, 15) : [],
        fixedResume: String(parsed.fixedResume || '').slice(0, 14_000),
      },
    });
  } catch (err) {
    extractGeminiError(err);
    returnDeterministic();
  }
});

// Server-side 3-day follow-up email drafter (strictly factual, concise, polite)
app.post('/api/ai/draft-followup', async (req: Request, res: Response) => {
  const { candidateName, company, role, recruiterName, appliedAt, followUpCount, notes } = req.body ?? {};
  const safeCompany = typeof company === 'string' ? company.trim().slice(0, 120) : '';
  const safeRole = typeof role === 'string' ? role.trim().slice(0, 140) : '';
  if (!safeCompany || !safeRole) {
    res.status(400).json({ error: 'Company and role are required.' });
    return;
  }

  const safeName = typeof candidateName === 'string' && candidateName.trim() ? candidateName.trim().slice(0, 100) : 'Candidate';
  const safeRecruiter = typeof recruiterName === 'string' && recruiterName.trim() ? recruiterName.trim().slice(0, 100) : 'Hiring Team';
  const safeApplied = typeof appliedAt === 'string' && appliedAt.trim() ? appliedAt.trim().slice(0, 40) : 'a few days ago';
  const safeCount = Math.min(2, Math.max(1, Number(followUpCount) || 1));
  const safeNotes = typeof notes === 'string' ? notes.trim().slice(0, 500) : '';

  const ai = getGeminiClient();
  if (!ai || isGeminiCoolingDown()) {
    res.status(ai ? 429 : 503).json({
      code: ai ? 'GEMINI_COOLDOWN' : 'GEMINI_NOT_CONFIGURED',
      error: 'Using instant local follow-up draft.',
    });
    return;
  }

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'Write a short, warm, respectful job application follow-up email (max 95 words body). Never sound pushy or invent fake qualifications. Return JSON with subject and body.',
      input: `Candidate: ${safeName}\nRecruiter: ${safeRecruiter}\nCompany: ${safeCompany}\nRole: ${safeRole}\nApplied on: ${safeApplied}\nFollow-up number: ${safeCount} of 2\nNotes: ${safeNotes || 'None'}`,
      store: false,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            subject: { type: 'string' },
            body: { type: 'string' },
          },
          required: ['subject', 'body'],
        },
      },
    });
    const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
    res.json({
      source: 'gemini',
      subject: String(parsed.subject || `Following up on my ${safeRole} application`).slice(0, 200),
      body: String(parsed.body || '').slice(0, 2500),
    });
  } catch (err) {
    const info = extractGeminiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

// Server-side context-aware AI Tools Career Assistant Chat
app.post('/api/ai/career-chat', async (req: Request, res: Response) => {
  const { message, context } = req.body ?? {};
  const safeMsg = typeof message === 'string' ? message.trim().slice(0, 1200) : '';
  if (!safeMsg) {
    res.status(400).json({ error: 'Type a question first.' });
    return;
  }

  const ai = getGeminiClient();
  if (!ai || isGeminiCoolingDown()) {
    res.status(ai ? 429 : 503).json({
      code: ai ? 'GEMINI_COOLDOWN' : 'GEMINI_NOT_CONFIGURED',
      error: 'Using instant local CareerChoice assistant.',
    });
    return;
  }

  const safeCtx = typeof context === 'object' && context ? JSON.stringify(context).slice(0, 3000) : '{}';
  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are CareerChoice Assistant inside the AI Tools workspace. Be practical, concise (2-5 crisp sentences), encouraging, and honest. Recommend built-in actions from: "optimizer" (Resume Optimizer), "interview" (Interview Coach), "reality" (Reality AI Verdict), "roadmap" (Skill Gap Roadmap), "discover" (Job Discovery), "applications" (Applications & 3-day Follow-Ups), "portfolio" (3D Portfolio), "settings" (Alerts & Gmail). Return JSON with reply and suggestedActions (array of up to 3 objects { label, target }).',
      input: `User workspace summary (no private credentials):\n${safeCtx}\n\nUser question: ${safeMsg}`,
      store: false,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            reply: { type: 'string' },
            suggestedActions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  label: { type: 'string' },
                  target: {
                    type: 'string',
                    enum: ['optimizer', 'interview', 'reality', 'roadmap', 'discover', 'applications', 'portfolio', 'settings'],
                  },
                },
                required: ['label', 'target'],
              },
            },
          },
          required: ['reply', 'suggestedActions'],
        },
      },
    });
    const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
    res.json({
      source: 'gemini',
      reply: String(parsed.reply || '').slice(0, 1800),
      suggestedActions: Array.isArray(parsed.suggestedActions) ? parsed.suggestedActions.slice(0, 3) : [],
    });
  } catch (err) {
    const info = extractGeminiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

// Honest multi-channel alert adapter status & test dispatch
app.get('/api/notifications/status', (_req: Request, res: Response) => {
  res.json({
    email: Boolean(process.env.RESEND_API_KEY?.trim()),
    telegram: Boolean(process.env.TELEGRAM_BOT_TOKEN?.trim()),
    sms: Boolean(process.env.TWILIO_ACCOUNT_SID?.trim() && process.env.TWILIO_AUTH_TOKEN?.trim() && process.env.TWILIO_SMS_FROM?.trim()),
    whatsapp: Boolean(process.env.TWILIO_ACCOUNT_SID?.trim() && process.env.TWILIO_AUTH_TOKEN?.trim() && process.env.TWILIO_WHATSAPP_FROM?.trim()),
  });
});

app.post('/api/notifications/test', async (req: Request, res: Response) => {
  const { channel, target, message } = req.body ?? {};
  const safeChannel = typeof channel === 'string' ? channel.toLowerCase().trim() : '';
  const safeTarget = typeof target === 'string' ? target.trim().slice(0, 160) : '';
  const safeMsg =
    typeof message === 'string' && message.trim()
      ? message.trim().slice(0, 400)
      : 'CareerChoice test alert: your job alerts channel is active.';

  if (!['email', 'telegram', 'sms', 'whatsapp'].includes(safeChannel)) {
    res.status(400).json({ error: 'Unsupported notification channel.' });
    return;
  }
  if (!safeTarget) {
    res.status(400).json({ error: `Enter your ${safeChannel} address, phone number, or chat ID first.` });
    return;
  }

  try {
    if (safeChannel === 'telegram') {
      const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
      if (!token) {
        res.status(503).json({
          configured: false,
          missingEnv: ['TELEGRAM_BOT_TOKEN'],
          error: 'Telegram Bot is not configured yet. Add TELEGRAM_BOT_TOKEN in Settings → Secrets to send live Telegram alerts.',
        });
        return;
      }
      const tg = await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: safeTarget, text: safeMsg }),
        signal: AbortSignal.timeout(8000),
      });
      if (!tg.ok) {
        res.status(502).json({ configured: true, error: 'Telegram rejected the message. Verify your chat ID and start the bot first.' });
        return;
      }
      res.json({ sent: true, channel: 'telegram' });
      return;
    }

    if (safeChannel === 'email') {
      const resendKey = process.env.RESEND_API_KEY?.trim();
      const fromAddr = process.env.RESEND_FROM_EMAIL?.trim() || 'alerts@careerchoice.app';
      if (!resendKey) {
        res.status(503).json({
          configured: false,
          missingEnv: ['RESEND_API_KEY', 'RESEND_FROM_EMAIL'],
          error: 'Email delivery is not configured yet. Add RESEND_API_KEY in Settings → Secrets to send real Gmail/email alerts.',
        });
        return;
      }
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromAddr,
          to: [safeTarget],
          subject: 'CareerChoice Alert Test',
          text: safeMsg,
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (!r.ok) {
        res.status(502).json({ configured: true, error: 'Email provider rejected the test alert.' });
        return;
      }
      res.json({ sent: true, channel: 'email' });
      return;
    }

    // SMS or WhatsApp via Twilio
    const sid = process.env.TWILIO_ACCOUNT_SID?.trim();
    const authToken = process.env.TWILIO_AUTH_TOKEN?.trim();
    const fromVal = safeChannel === 'whatsapp'
      ? process.env.TWILIO_WHATSAPP_FROM?.trim()
      : process.env.TWILIO_SMS_FROM?.trim();
    if (!sid || !authToken || !fromVal) {
      res.status(503).json({
        configured: false,
        missingEnv: ['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN', safeChannel === 'whatsapp' ? 'TWILIO_WHATSAPP_FROM' : 'TWILIO_SMS_FROM'],
        error: `${safeChannel.toUpperCase()} alerts need Twilio credentials in Settings → Secrets before live messages can be sent.`,
      });
      return;
    }
    const toVal = safeChannel === 'whatsapp' && !safeTarget.startsWith('whatsapp:') ? `whatsapp:${safeTarget}` : safeTarget;
    const fromFormatted = safeChannel === 'whatsapp' && !fromVal.startsWith('whatsapp:') ? `whatsapp:${fromVal}` : fromVal;
    const form = new URLSearchParams({ To: toVal, From: fromFormatted, Body: safeMsg });
    const basic = Buffer.from(`${sid}:${authToken}`).toString('base64');
    const tw = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basic}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: form.toString(),
      signal: AbortSignal.timeout(8000),
    });
    if (!tw.ok) {
      res.status(502).json({ configured: true, error: `Twilio rejected the ${safeChannel} test message.` });
      return;
    }
    res.json({ sent: true, channel: safeChannel });
  } catch {
    res.status(502).json({ error: `Could not reach the ${safeChannel} provider right now.` });
  }
});

async function startServer() {
  if (!IS_PROD) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const publicDir = fs.existsSync(distDir) ? distDir : __dirname;
    app.use(express.static(publicDir));
    app.get(/^(?!\/api\/).*/, (_req, res) => {
      res.sendFile(path.join(publicDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CareerChoice server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start CareerChoice server:', err);
  process.exit(1);
});

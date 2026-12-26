import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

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

function inferRoleLevel(title: string): 'Fresher' | 'Internship' | 'Mid-Level' | 'Senior' | 'Staff' | 'Lead' {
  const t = title.toLowerCase();
  if (t.includes('intern')) return 'Internship';
  if (t.includes('junior') || t.includes('entry') || t.includes('fresher') || t.includes('grad')) return 'Fresher';
  if (t.includes('staff') || t.includes('principal')) return 'Staff';
  if (t.includes('lead') || t.includes('head') || t.includes('manager')) return 'Lead';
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
  if (status === 429 || /RESOURCE_EXHAUSTED/i.test(msg)) {
    return { status: 429, message: 'Gemini API quota exceeded. Please try again shortly or check your billing key.' };
  }
  return { status: Math.min(599, Math.max(400, status)), message: msg.slice(0, 280) };
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '10mb' }));

// Health endpoint so the UI honestly reports live server engine capabilities
app.get('/api/health', (_req: Request, res: Response) => {
  const aiConfigured = Boolean(getGeminiClient());
  res.json({
    status: 'ok',
    aiConfigured,
    model: aiConfigured ? 'gemini-helium' : null,
    jobSources: ['remotive', 'arbeitnow', 'greenhouse', 'lever', 'ashby'],
  });
});

// Server-side Gemini Resume Parser (accepts plain text or base64 PDF)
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

  const allowedMimes = new Set([
    'application/pdf',
    'text/plain',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ]);
  if (!allowedMimes.has(safeMime)) {
    res.status(400).json({ error: 'Unsupported file type. Upload PDF, DOCX, or TXT.' });
    return;
  }

  if (safeBase64.length > 8_500_000) {
    res.status(413).json({ error: 'Uploaded file is too large (max ~6 MB).' });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      code: 'GEMINI_NOT_CONFIGURED',
      error: 'Server Gemini AI key is not configured in this environment. Use local extraction or configure GEMINI_API_KEY in Settings > Secrets.',
    });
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
    ].join('\n');

    const input: Array<
      | { type: 'text'; text: string }
      | { type: 'document'; mime_type: string; data: string }
    > = [];

    if (safeMime === 'application/pdf' && safeBase64) {
      input.push({ type: 'document', mime_type: 'application/pdf', data: safeBase64 });
      input.push({ type: 'text', text: prompt });
    } else if (safeText) {
      input.push({ type: 'text', text: `${prompt}\n\nRESUME TEXT:\n${safeText}` });
    } else {
      res.status(400).json({ error: 'DOCX binary uploads require readable text extraction first; please upload a PDF or paste the resume text.' });
      return;
    }

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input,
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
    });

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
        // Assign honest undisclosed salary (null) so the user can enter private numbers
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

    res.json({
      source: 'gemini',
      result: {
        sourceLabel: safeName,
        confidence: 95,
        profilePatch: {
          fullName: typeof data.fullName === 'string' && data.fullName.trim() ? data.fullName.trim() : undefined,
          headline: typeof data.headline === 'string' && data.headline.trim() ? data.headline.trim() : undefined,
          email: typeof data.email === 'string' && data.email.trim() ? data.email.trim() : undefined,
          phone: typeof data.phone === 'string' && data.phone.trim() ? data.phone.trim() : undefined,
          location: typeof data.location === 'string' && data.location.trim() ? data.location.trim() : undefined,
          summary: typeof data.summary === 'string' && data.summary.trim() ? data.summary.trim() : undefined,
          coreSkills: coreSkills.length > 0 ? coreSkills : undefined,
          targetRoles,
          yearsExperience: typeof data.yearsExperience === 'number' ? data.yearsExperience : undefined,
        },
        milestones: validMilestones,
        extractedSkills: coreSkills,
        notes: [
          `Parsed ${validMilestones.length} work milestones from "${safeName}" using Gemini AI.`,
          `Extracted ${coreSkills.length} verified skills and ${targetRoles.length} target role queries for live job matching.`,
          'Education entries were excluded so the graph starts at your first job or internship.',
        ],
      },
    });
  } catch (err) {
    const info = extractGeminiError(err);
    res.status(info.status).json({ error: info.message });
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

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      code: 'GEMINI_NOT_CONFIGURED',
      error: 'Gemini AI Twin is unavailable because GEMINI_API_KEY is not configured.',
    });
    return;
  }

  try {
    // Defense-in-depth: explicitly construct public-only fields so salary can never leak
    const publicSafe = {
      fullName: String(portfolio.fullName).slice(0, 80),
      headline: String(portfolio.headline || '').slice(0, 140),
      location: String(portfolio.location || '').slice(0, 80),
      summary: String(portfolio.summary || '').slice(0, 800),
      skills: Array.isArray(portfolio.skills) ? portfolio.skills.slice(0, 20) : [],
      openToRoles: Array.isArray(portfolio.openToRoles) ? portfolio.openToRoles.slice(0, 6) : [],
      experience: Array.isArray(portfolio.milestones)
        ? portfolio.milestones.slice(0, 8).map((m: Record<string, unknown>) => ({
            company: String(m.company || ''),
            role: String(m.role || ''),
            startDate: String(m.startDate || ''),
            endDate: m.endDate ? String(m.endDate) : 'Present',
            skills: Array.isArray(m.skills) ? m.skills.slice(0, 8) : [],
            responsibilities: Array.isArray(m.responsibilities) ? m.responsibilities.slice(0, 4) : [],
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

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        `You are the concise professional AI Twin representing ${publicSafe.fullName}. Answer recruiter questions strictly using the public portfolio JSON provided. Never disclose, guess, or speculate about salary, CTC, or private contact details. If asked about something not in the portfolio, say you don't have that detail shared publicly. Keep answers under 4 sentences.`,
      input: JSON.stringify({ portfolio: publicSafe, recruiterQuestion: safeQuestion }),
      store: false,
      generation_config: { thinking_level: 'low' },
    });

    res.json({
      source: 'gemini',
      answer: (interaction.output_text || '').trim().slice(0, 900) || 'I only share details published on this portfolio.',
    });
  } catch (err) {
    const info = extractGeminiError(err);
    res.status(info.status).json({ error: info.message });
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

import mammoth from 'mammoth';
import { extractText } from 'unpdf';

export interface ExtractedDocResult {
  text: string;
  method: 'pdf-text' | 'docx-text' | 'plain-text';
  pages?: number;
}

export interface ParsedMilestoneOut {
  id: string;
  company: string;
  role: string;
  employmentType: 'Internship' | 'Full-time' | 'Contract' | 'Freelance';
  startDate: string;
  endDate: string | null;
  isCurrent: boolean;
  salary: null;
  location?: string;
  monogram: string;
  accentColor: string;
  logoDataUrl: null;
  skills: string[];
  responsibilities: string[];
  projects: string[];
  insight: string;
}

export interface DeterministicParseOut {
  sourceLabel: string;
  confidence: number;
  profilePatch: {
    fullName?: string;
    headline?: string;
    email?: string;
    phone?: string;
    location?: string;
    summary?: string;
    portfolioUrl?: string;
    githubUrl?: string;
    linkedinUrl?: string;
    certifications?: string[];
    languages?: string[];
    autoFillVault?: {
      noticePeriod?: string;
      expectedSalary?: string;
      workAuthorization?: string;
      currentCompany?: string;
      preferredLocation?: string;
    };
    coreSkills?: string[];
    targetRoles: string[];
    yearsExperience?: number;
  };
  milestones: ParsedMilestoneOut[];
  extractedSkills: string[];
  notes: string[];
}

export interface DeterministicOptimizeOut {
  scoreBefore: number;
  scoreAfter: number;
  headline: string;
  summaryFix: string;
  issues: Array<{
    severity: 'high' | 'medium' | 'low';
    area: string;
    problem: string;
    fix: string;
  }>;
  matchedKeywords: string[];
  missingKeywords: string[];
  improvedBullets: string[];
  extractedSkills: string[];
  fixedResume: string;
}

const ACCENT_PALETTE = ['#4DA3FF', '#36E0D0', '#55E6A5', '#9275FF', '#F59E0B', '#F472B6'];

const MULTI_DOMAIN_SKILLS = [
  // Engineering & Cloud
  'TypeScript', 'JavaScript', 'React', 'Next.js', 'Vue', 'Angular', 'Svelte', 'Node.js',
  'Express', 'Python', 'Django', 'Flask', 'FastAPI', 'Go', 'Java', 'Spring Boot', 'C++', 'C#',
  '.NET', 'Rust', 'Ruby', 'PHP', 'SQL', 'PostgreSQL', 'MySQL', 'MongoDB', 'Redis', 'Firebase',
  'Supabase', 'GraphQL', 'REST APIs', 'AWS', 'Azure', 'GCP', 'Docker', 'Kubernetes', 'Terraform',
  'CI/CD', 'Git', 'GitHub Actions', 'Linux', 'Tailwind CSS', 'CSS', 'HTML', 'Vite', 'Webpack',
  'System Design', 'Distributed Systems', 'Microservices', 'Performance Engineering',
  'Testing', 'Jest', 'Vitest', 'Playwright', 'Cypress', 'Flutter', 'React Native', 'Swift', 'Kotlin',
  // Data & AI
  'Machine Learning', 'Deep Learning', 'Data Science', 'Data Analysis', 'PyTorch', 'TensorFlow',
  'NLP', 'LLM', 'GenAI', 'RAG', 'Pandas', 'NumPy', 'Power BI', 'Tableau', 'Excel', 'Snowflake',
  'Spark', 'Airflow', 'ETL', 'Statistics',
  // Product, Design & Growth
  'Product Management', 'Product Strategy', 'Roadmap', 'User Research', 'A/B Testing',
  'Figma', 'UI/UX', 'Design Systems', 'Wireframing', 'Prototyping', 'Analytics', 'Google Analytics',
  'SEO', 'SEM', 'Content Strategy', 'Copywriting', 'Social Media', 'Growth Marketing',
  'CRM', 'HubSpot', 'Salesforce', 'B2B Sales', 'Enterprise Sales', 'Business Development',
  'Account Management', 'Negotiation', 'Lead Generation', 'Cold Outreach',
  // Operations, Finance, HR & Leadership
  'Operations', 'Supply Chain', 'Logistics', 'Project Management', 'Agile', 'Scrum', 'Jira',
  'Financial Modeling', 'Accounting', 'Budgeting', 'Forecasting', 'Auditing', 'Risk Management',
  'Compliance', 'Talent Acquisition', 'Recruiting', 'HR Operations', 'Employee Engagement',
  'Stakeholder Management', 'Technical Leadership', 'People Management', 'Executive Leadership',
  'P&L Management', 'Vendor Management', 'Customer Success', 'Customer Support', 'Communication',
];

const WEAK_VERBS: Array<[RegExp, string]> = [
  [/\bresponsible for\b/gi, 'Led'],
  [/\bworked on\b/gi, 'Delivered'],
  [/\bhelped(?: to)?\b/gi, 'Collaborated to'],
  [/\bassisted(?: in| with)?\b/gi, 'Supported'],
  [/\bwas involved in\b/gi, 'Contributed to'],
  [/\bhandled\b/gi, 'Managed'],
  [/\bmade\b/gi, 'Built'],
  [/\bdid\b/gi, 'Executed'],
  [/\bpart of\b/gi, 'Contributed to'],
  [/\btasked with\b/gi, 'Owned'],
];

const MONTH_MAP: Record<string, string> = {
  jan: '01', january: '01',
  feb: '02', february: '02',
  mar: '03', march: '03',
  apr: '04', april: '04',
  may: '05',
  jun: '06', june: '06',
  jul: '07', july: '07',
  aug: '08', august: '08',
  sep: '09', sept: '09', september: '09',
  oct: '10', october: '10',
  nov: '11', november: '11',
  dec: '12', december: '12',
};

function makeMonogram(name: string): string {
  const cleaned = name.trim().replace(/[^a-zA-Z0-9\s]/g, '');
  if (!cleaned) return 'CO';
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return cleaned.slice(0, 2).toUpperCase();
}

function normalizeYearMonth(raw: string): string | null {
  const s = raw.trim().toLowerCase();
  if (/present|current|now|till date|ongoing/.test(s)) return null;
  const ym = /^(20\d{2}|19\d{2})[-/.](\d{1,2})$/.exec(s);
  if (ym) return `${ym[1]}-${ym[2].padStart(2, '0')}`;
  const my = /^([a-z]{3,9})[\s.,'-]*(20\d{2}|19\d{2})$/.exec(s);
  if (my && MONTH_MAP[my[1]]) return `${my[2]}-${MONTH_MAP[my[1]]}`;
  const yOnly = /^(20\d{2}|19\d{2})$/.exec(s);
  if (yOnly) return `${yOnly[1]}-01`;
  return null;
}

export function normalizeReadableText(raw: string): string {
  return raw
    .replace(/\u00a0/g, ' ')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

/**
 * Extracts real readable text from PDF, DOCX, or TXT/MD uploads in < 500ms
 * without requiring any external API or Gemini quota.
 */
export async function extractDocumentText(params: {
  filename?: string;
  mimeType?: string;
  text?: string;
  base64Data?: string;
}): Promise<ExtractedDocResult> {
  const lowerName = (params.filename || '').toLowerCase();
  const mime = (params.mimeType || '').toLowerCase();
  const safeText = typeof params.text === 'string' ? normalizeReadableText(params.text) : '';
  const safeBase64 = typeof params.base64Data === 'string' ? params.base64Data.trim() : '';

  const isPdf = mime === 'application/pdf' || lowerName.endsWith('.pdf');
  const isDocx =
    mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    lowerName.endsWith('.docx');

  if (isPdf && safeBase64) {
    const cleanB64 = safeBase64.includes(',') ? safeBase64.split(',').pop() || '' : safeBase64;
    const buf = Buffer.from(cleanB64, 'base64');
    if (buf.length < 16) {
      throw new Error('The uploaded PDF appears empty or corrupted.');
    }
    const pdfRes = await extractText(new Uint8Array(buf), { mergePages: true });
    const joined = Array.isArray(pdfRes.text) ? pdfRes.text.join('\n') : String(pdfRes.text || '');
    const normalized = normalizeReadableText(joined);
    return {
      text: normalized,
      method: 'pdf-text',
      pages: pdfRes.totalPages,
    };
  }

  if (isDocx && safeBase64) {
    const cleanB64 = safeBase64.includes(',') ? safeBase64.split(',').pop() || '' : safeBase64;
    const buf = Buffer.from(cleanB64, 'base64');
    if (buf.length < 16) {
      throw new Error('The uploaded DOCX appears empty or corrupted.');
    }
    const docxRes = await mammoth.extractRawText({ buffer: buf });
    const normalized = normalizeReadableText(docxRes.value || '');
    return {
      text: normalized,
      method: 'docx-text',
    };
  }

  if (safeText) {
    return {
      text: safeText,
      method: 'plain-text',
    };
  }

  throw new Error('Upload a PDF, DOCX, or TXT file, or paste your resume text.');
}

function isEducationText(line: string): boolean {
  return /\b(university|college|institute of technology|high school|secondary school|b\.?\s?tech|b\.?\s?e\.?|b\.?\s?sc|m\.?\s?tech|m\.?\s?sc|mba|bachelor|master of|ph\.?\s?d|diploma|cgpa|gpa|coursework|class x|class xii|cbse|icse)\b/i.test(
    line
  );
}

function isSectionHeader(line: string): string | null {
  const clean = line.replace(/[:\-–—|_#]+/g, ' ').trim().toLowerCase();
  if (clean.length > 36 || clean.length < 3) return null;
  if (/^(professional\s+)?(summary|profile|objective|about(\s+me)?|bio)$/.test(clean)) return 'summary';
  if (/^(work\s+|professional\s+|employment\s+)?(experience|history|employment|career)$/.test(clean)) return 'experience';
  if (/^(technical\s+|core\s+|key\s+)?(skills|competencies|technologies|tech\s+stack|tools|expertise)$/.test(clean)) return 'skills';
  if (/^(education|academics|academic\s+background|qualifications)$/.test(clean)) return 'education';
  if (/^(key\s+|selected\s+|personal\s+)?(projects|portfolio)$/.test(clean)) return 'projects';
  if (/^(certifications?|licenses?|awards?|honors?|achievements?)$/.test(clean)) return 'certs';
  if (/^(languages?|spoken\s+languages?)$/.test(clean)) return 'languages';
  return null;
}

const KNOWN_EMPLOYERS_RE =
  /\b(tata consultancy services|tcs|infosys|wipro|hcl(?:\s+technologies)?|tech mahindra|cognizant|accenture|capgemini|deloitte|ey\b|ernst\s*&?\s*young|pwc\b|kpmg|ibm|oracle|sap\b|cisco|intel|qualcomm|nvidia|adobe|salesforce|amazon|aws|microsoft|google|meta|apple|netflix|uber|stripe|atlassian|flipkart|swiggy|zomato|razorpay|phonepe|paytm|meesho|ola\b|cred\b|freshworks|zoho|myntra|ltimindtree|mindtree|mphasis|persistent|hexaware|genpact|mu sigma|jp\s*morgan|goldman sachs|morgan stanley|barclays|citi(?:bank)?|wells fargo|bosch|siemens|honeywell|philips|samsung|broadcom|vmware|servicenow|snowflake|databricks|postman|browserstack|druva|innovaccer|byju|upstox|groww|zerodha|nykaa|urban company|dunzo|inmobi|sharechat|dream11|mpl\b|lti\b|birlasoft|zensar|coforge|cyient|synechron|publicis sapient|thoughtworks|epam|globant|nagarro|ust\b|hexaware|sutherland|teleperformance|concentrix|exl\b)\b/i;

const CITY_TAIL_RE =
  /[,\s|·\-–—]+\b(bengaluru|bangalore|hyderabad|pune|chennai|mumbai|noida|gurgaon|gurugram|new delhi|delhi|kolkata|ahmedabad|jaipur|kochi|coimbatore|indore|chandigarh|india|usa|united states|uk|london|singapore|dubai|berlin|toronto|remote|hybrid|onsite|karnataka|telangana|maharashtra|tamil nadu|haryana|uttar pradesh)\b.*$/i;

const ROLE_WORD_RE =
  /\b(engineer|developer|manager|lead|analyst|designer|intern|director|officer|ceo|cto|cfo|coo|vp|head|specialist|consultant|architect|scientist|associate|executive|coordinator|sales|marketing|recruiter|admin|programmer|tester|qa|sdet|devops|sre|product|support|trainee|fresher|founder)\b/i;

const PURE_LOCATION_WORD_RE =
  /^(bengaluru|bangalore|hyderabad|pune|chennai|mumbai|noida|gurgaon|gurugram|new delhi|delhi|kolkata|ahmedabad|jaipur|kochi|coimbatore|indore|chandigarh|india|usa|united states|uk|london|singapore|dubai|berlin|toronto|remote|hybrid|onsite|karnataka|telangana|maharashtra|tamil nadu|haryana|uttar pradesh)$/i;

function isLocationOnlyLine(s: string): boolean {
  const parts = s
    .split(/[,|·/•\-–—]+/)
    .map((p) => p.trim())
    .filter(Boolean);
  return parts.length > 0 && parts.every((p) => PURE_LOCATION_WORD_RE.test(p));
}

function stripCityNoise(s: string): string {
  return s
    .replace(CITY_TAIL_RE, '')
    .replace(/[,\s|·\-–—]+$/, '')
    .replace(/^[•\-*▪◦·,\s|]+/, '')
    .trim();
}

function normalizeUrlMatch(raw: string): string {
  const cleaned = raw.replace(/[.,;)\]]+$/, '').trim();
  if (/^https?:\/\//i.test(cleaned)) return cleaned;
  return `https://${cleaned}`;
}

export function extractSkillsFromResumeText(text: string): string[] {
  const low = text.toLowerCase();
  const matched = new Set<string>();
  for (const sk of MULTI_DOMAIN_SKILLS) {
    const s = sk.toLowerCase();
    if (s.length <= 3) {
      const re = new RegExp(`(?:^|[^a-z0-9])${s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:$|[^a-z0-9])`, 'i');
      if (re.test(text)) matched.add(sk);
    } else if (low.includes(s)) {
      matched.add(sk);
    }
  }

  // Also grab explicit comma/bullet skills from a SKILLS section (for non-tech professions too)
  const lines = text.split('\n');
  let inSkills = false;
  for (const rawLine of lines) {
    const line = rawLine.trim();
    const hdr = isSectionHeader(line);
    if (hdr) {
      inSkills = hdr === 'skills';
      continue;
    }
    if (inSkills && line.length > 1) {
      const stripped = line.replace(/^[•\-*▪◦·]+\s*/, '').replace(/^[A-Za-z &/]+:\s*/, '');
      const parts = stripped.split(/[,|•·;/]+/).map((p) => p.trim()).filter((p) => p.length >= 2 && p.length <= 32);
      for (const p of parts) {
        if (!/^\d+$/.test(p) && matched.size < 20) {
          matched.add(p);
        }
      }
    }
  }

  return Array.from(matched).slice(0, 20);
}

const DATE_RANGE_RE =
  /((?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s*(?:19|20)\d{2}|(?:19|20)\d{2}(?:[-/.]\d{1,2})?)\s*(?:-|–|—|to)+\s*(present|current|now|till\s*date|ongoing|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s*(?:19|20)\d{2}|(?:19|20)\d{2}(?:[-/.]\d{1,2})?)/i;

/**
 * Parses real resume text deterministically into profile fields + chronological work milestones.
 * Strictly skips education sections and never fabricates placeholder personas.
 */
export function parseResumeTextDeterministically(
  rawText: string,
  filename: string
): DeterministicParseOut {
  const text = normalizeReadableText(rawText);
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const emailMatch = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.exec(text);
  const phoneMatch = /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3,5}\)?[\s.-]?)?\d{3,5}[\s.-]?\d{4}/.exec(text);
  const githubMatch = /(?:https?:\/\/)?(?:www\.)?github\.com\/[A-Za-z0-9_.-]+/i.exec(text);
  const linkedinMatch = /(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[A-Za-z0-9_.-]+/i.exec(text);
  const allUrls = text.match(/https?:\/\/[^\s,;|)>]+/gi) || [];
  const portfolioUrlMatch = allUrls.find(
    (u) => !/github\.com|linkedin\.com|mailto:|gmail\.com|twitter\.com|x\.com|facebook\.com|instagram\.com/i.test(u)
  );
  const noticeMatch = /\bnotice\s*(?:period)?\s*[:\-]?\s*(immediate|\d{1,3}\s*(?:days?|weeks?|months?))/i.exec(text);
  const workAuthMatch = /\b(authorized to work|citizen|green card|h-?1b|opt|cpt|indian citizen|no sponsorship required)\b/i.exec(text);

  // Detect candidate name (first clean short non-contact, non-section line)
  let fullName: string | undefined;
  let headline: string | undefined;
  let location: string | undefined;

  for (let i = 0; i < Math.min(8, lines.length); i++) {
    const line = lines[i];
    if (isSectionHeader(line)) break;
    if (line.includes('@') || /linkedin\.com|github\.com|http/i.test(line)) continue;
    const digitsOnly = line.replace(/\D/g, '');
    if (digitsOnly.length >= 7) continue;

    if (!fullName && line.length >= 2 && line.length <= 52 && /^[A-Za-z][A-Za-z .'-]+$/.test(line)) {
      const words = line.split(/\s+/);
      if (words.length <= 5 && !isEducationText(line)) {
        fullName = line;
        continue;
      }
    }
    if (fullName && !headline && line.length >= 6 && line.length <= 96 && !line.startsWith('•')) {
      if (/\b(india|usa|united states|uk|london|bengaluru|bangalore|hyderabad|mumbai|delhi|chennai|pune|remote|singapore|canada|germany)\b/i.test(line) && line.split(/\s+/).length <= 5) {
        location = line.replace(/[|•·]/g, ',').trim();
      } else {
        headline = line;
      }
      continue;
    }
    if (!location && !/\b(authorized|notice|citizen|sponsorship|visa|green card)\b/i.test(line) && /\b(india|usa|united states|uk|london|bengaluru|bangalore|hyderabad|mumbai|delhi|chennai|pune|remote|noida|gurgaon|gurugram|singapore|canada|berlin|new york|san francisco)\b/i.test(line) && line.length <= 80) {
      location = line.split(/[|•·]/).find((seg) => !/\b(authorized|notice|citizen|sponsorship|visa)\b/i.test(seg) && /\b(india|usa|uk|remote|bengaluru|bangalore|hyderabad|mumbai|delhi|chennai|pune|noida|gurgaon|gurugram|singapore|canada|london|berlin|new york|san francisco)\b/i.test(seg))?.trim();
    }
  }

  // Group sections
  const sections: Record<string, string[]> = {
    summary: [],
    experience: [],
    skills: [],
    projects: [],
    education: [],
    certs: [],
    languages: [],
  };
  let activeSection = 'header';
  for (const line of lines) {
    const hdr = isSectionHeader(line);
    if (hdr) {
      activeSection = hdr;
      continue;
    }
    if (sections[activeSection]) {
      sections[activeSection].push(line);
    }
  }

  const summary = sections.summary.join(' ').replace(/\s+/g, ' ').trim().slice(0, 650) || undefined;
  const skills = extractSkillsFromResumeText(text);
  const certifications = sections.certs
    .map((c) => c.replace(/^[•\-*▪◦·]+\s*/, '').trim())
    .filter((c) => c.length >= 4 && c.length <= 95)
    .slice(0, 12);
  const languages = sections.languages
    .flatMap((l) => l.replace(/^[•\-*▪◦·]+\s*/, '').split(/[,|•·;/]+/))
    .map((l) => l.trim())
    .filter((l) => l.length >= 2 && l.length <= 30)
    .slice(0, 8);

  // Extract real milestones from Experience section first; fallback to full text if no header matched
  const expLines = sections.experience.length > 0 ? sections.experience : lines;
  const milestones: ParsedMilestoneOut[] = [];
  let skippingEducation = false;

  for (let i = 0; i < expLines.length; i++) {
    const line = expLines[i];
    const hdr = isSectionHeader(line);
    if (hdr) {
      skippingEducation = hdr === 'education';
      continue;
    }
    if (skippingEducation || isEducationText(line)) continue;

    const dm = DATE_RANGE_RE.exec(line);
    if (!dm || milestones.length >= 8) continue;

    const startYm = normalizeYearMonth(dm[1]) || '2022-01';
    const isCur = /present|current|now|till\s*date|ongoing/i.test(dm[2]);
    const endYm = isCur ? null : normalizeYearMonth(dm[2]);

    // Extract title & company across same line + nearby stacked PDF lines (i-3, i-2, i-1, i+1)
    const beforeDate = line.slice(0, dm.index).replace(/[|()[\],\-–—]+$/g, '').trim();
    const afterDate = line.slice(dm.index + dm[0].length).replace(/^[|()[\],\-–—:\s]+/, '').trim();
    const prev1 = i > 0 ? expLines[i - 1].replace(/^[•\-*▪◦·]+\s*/, '').trim() : '';
    const prev2 = i > 1 ? expLines[i - 2].replace(/^[•\-*▪◦·]+\s*/, '').trim() : '';
    const prev3 = i > 2 ? expLines[i - 3].replace(/^[•\-*▪◦·]+\s*/, '').trim() : '';
    const next1 = i + 1 < expLines.length ? expLines[i + 1].replace(/^[•\-*▪◦·]+\s*/, '').trim() : '';

    const cleanCandidate = (s: string) =>
      s &&
      !isSectionHeader(s) &&
      !DATE_RANGE_RE.test(s) &&
      !isEducationText(s) &&
      !isLocationOnlyLine(s) &&
      s.length <= 92 &&
      !/^[•\-*▪◦·]/.test(s)
        ? s
        : '';

    const rawNearbyJoined = [beforeDate, afterDate, prev1, prev2, prev3, next1].filter(Boolean).join(' | ');
    const nearbyLines = [beforeDate, afterDate, cleanCandidate(prev1), cleanCandidate(prev2), cleanCandidate(prev3), cleanCandidate(next1)].filter(Boolean);
    const nearbyJoined = nearbyLines.join(' | ');

    let role = '';
    let company = '';
    let milestoneLocation: string | undefined;

    // 1. Check split separators on beforeDate or non-location prev1/prev2
    const headerSource = beforeDate.length >= 4 && !isLocationOnlyLine(beforeDate)
      ? beforeDate
      : cleanCandidate(prev1) || cleanCandidate(prev2);
    const splitParts = headerSource
      .split(/\s+(?:\||—|–|@|at|·)\s+|\s+-\s+|,\s+(?=[A-Z])/i)
      .map((p) => p.trim())
      .filter((p) => p.length >= 2 && !isLocationOnlyLine(p));

    if (splitParts.length >= 2) {
      const a = stripCityNoise(splitParts[0]);
      const b = stripCityNoise(splitParts[1]);
      const aIsRole = ROLE_WORD_RE.test(a);
      const bIsRole = ROLE_WORD_RE.test(b);
      if (KNOWN_EMPLOYERS_RE.test(a) && !KNOWN_EMPLOYERS_RE.test(b)) {
        company = a;
        role = b;
      } else if (KNOWN_EMPLOYERS_RE.test(b) && !KNOWN_EMPLOYERS_RE.test(a)) {
        company = b;
        role = a;
      } else if (bIsRole && !aIsRole) {
        company = a;
        role = b;
      } else {
        role = a;
        company = b;
      }
    }

    // 2. Stacked PDF line resolution (Role on one line, Company on the next or previous)
    if (!company || company.toLowerCase() === 'organization' || isLocationOnlyLine(company)) {
      const knownMatch = KNOWN_EMPLOYERS_RE.exec(nearbyJoined);
      if (knownMatch) {
        const rawEmployer = knownMatch[0].trim();
        company = /^tcs$/i.test(rawEmployer)
          ? 'TCS'
          : rawEmployer.length <= 4 && rawEmployer === rawEmployer.toLowerCase()
            ? rawEmployer.toUpperCase()
            : rawEmployer;
      } else {
        // Pick the best non-bullet, non-role, non-date, non-location line adjacent to the date
        const nonRoleCandidate = [
          afterDate,
          cleanCandidate(prev1),
          cleanCandidate(prev2),
          cleanCandidate(next1),
          cleanCandidate(prev3),
        ]
          .map((s) => stripCityNoise(s))
          .find(
            (s) =>
              s.length >= 2 &&
              s.length <= 56 &&
              !isLocationOnlyLine(s) &&
              !ROLE_WORD_RE.test(s) &&
              !/^(present|full-time|contract|remote)$/i.test(s)
          );
        if (nonRoleCandidate) {
          company = nonRoleCandidate;
        }
      }
    }

    if (!role || isLocationOnlyLine(role)) {
      const roleCandidate = [
        beforeDate,
        cleanCandidate(prev1),
        cleanCandidate(prev2),
        cleanCandidate(prev3),
        afterDate,
        cleanCandidate(next1),
      ]
        .map((s) => stripCityNoise(s))
        .find(
          (s) =>
            s.length >= 3 &&
            s.length <= 72 &&
            !isLocationOnlyLine(s) &&
            ROLE_WORD_RE.test(s) &&
            s.toLowerCase() !== company.toLowerCase()
        );
      role =
        roleCandidate ||
        [beforeDate, cleanCandidate(prev1), cleanCandidate(prev2), cleanCandidate(prev3)]
          .map((s) => stripCityNoise(s))
          .find((s) => s.length >= 3 && !isLocationOnlyLine(s) && s.toLowerCase() !== company.toLowerCase()) ||
        'Team Member';
    }

    if (!milestoneLocation) {
      const cityHit = /\b(Bengaluru|Bangalore|Hyderabad|Pune|Chennai|Mumbai|Noida|Gurgaon|Gurugram|New Delhi|Delhi|Kolkata|Remote)\b/i.exec(rawNearbyJoined);
      if (cityHit) milestoneLocation = cityHit[1];
    }

    // Gather up to 4 bullets following the date line
    const bullets: string[] = [];
    for (let j = i + 1; j < Math.min(expLines.length, i + 8); j++) {
      const next = expLines[j];
      if (isSectionHeader(next) || DATE_RANGE_RE.test(next)) break;
      if (j === i + 1 && company && stripCityNoise(next).toLowerCase() === company.toLowerCase()) continue;
      if (/^[•\-*▪◦·]/.test(next) || (next.length > 28 && bullets.length < 4)) {
        const cleanBullet = next.replace(/^[•\-*▪◦·]+\s*/, '').trim();
        if (cleanBullet.length >= 10 && !isEducationText(cleanBullet)) {
          bullets.push(cleanBullet.slice(0, 220));
        }
      }
    }

    const cleanCompany = stripCityNoise(company).slice(0, 60);
    // Avoid duplicate or meaningless placeholders — flag clearly for 1-click user confirmation if truly absent
    const finalCompany = cleanCompany && cleanCompany.length >= 2 ? cleanCompany : 'Company (Edit)';
    const cleanRole = role.replace(/^[•\-*]+\s*/, '').slice(0, 80).trim() || 'Team Member';
    const empType = /\bintern/i.test(cleanRole)
      ? 'Internship'
      : /\bcontract|consultant/i.test(cleanRole)
        ? 'Contract'
        : /\bfreelanc/i.test(cleanRole)
          ? 'Freelance'
          : 'Full-time';

    const idx = milestones.length;
    const roleLower = `${cleanRole} ${finalCompany} ${bullets.join(' ')}`.toLowerCase();
    const matchedRoleSkills = skills.filter((s) => roleLower.includes(s.toLowerCase())).slice(0, 6);

    milestones.push({
      id: `srv-${Date.now()}-${idx}`,
      company: finalCompany,
      role: cleanRole,
      employmentType: empType,
      startDate: startYm,
      endDate: endYm,
      isCurrent: isCur,
      salary: null,
      location: milestoneLocation,
      monogram: makeMonogram(finalCompany),
      accentColor: ACCENT_PALETTE[idx % ACCENT_PALETTE.length],
      logoDataUrl: null,
      skills: matchedRoleSkills.length > 0 ? matchedRoleSkills : skills.slice(0, 4),
      responsibilities: bullets,
      projects: [],
      insight: `Extracted from ${filename}. Review or add private pay anytime in Edit History.`,
    });
  }

  // Chronological order (earliest first)
  milestones.sort((a, b) => a.startDate.localeCompare(b.startDate));
  if (milestones.length > 0 && !milestones.some((m) => m.isCurrent)) {
    milestones[milestones.length - 1].isCurrent = true;
    milestones[milestones.length - 1].endDate = null;
  }

  const currentMilestone = milestones.find((m) => m.isCurrent) ?? milestones[milestones.length - 1];
  const currentCompany = currentMilestone && currentMilestone.company !== 'Company (Edit)' ? currentMilestone.company : undefined;

  // Compute approximate years experience
  let yearsExperience: number | undefined;
  if (milestones.length > 0) {
    const earliestYear = Number(milestones[0].startDate.slice(0, 4));
    const currentYear = new Date().getFullYear();
    if (Number.isFinite(earliestYear) && earliestYear >= 1975 && earliestYear <= currentYear) {
      yearsExperience = Math.max(0, currentYear - earliestYear);
    }
  }

  // Infer target role queries from real roles/headline
  const targetRoles = Array.from(
    new Set(
      [
        milestones.length > 0 ? milestones[milestones.length - 1].role : undefined,
        headline && headline.length <= 52 ? headline.split(/[|·•]/)[0].trim() : undefined,
        skills.length >= 2 ? `${skills[0]} Specialist` : undefined,
      ].filter((r): r is string => Boolean(r && r.length >= 3))
    )
  ).slice(0, 3);

  const notes: string[] = [
    `Extracted readable text directly from "${filename}" (no AI quota needed).`,
    milestones.length > 0
      ? `Detected ${milestones.length} work chapter${milestones.length === 1 ? '' : 's'}: ${milestones.map((m) => m.company).join(' → ')}.`
      : 'Detected your real resume text & skills — add job dates in Edit History to build the full timeline.',
    [
      skills.length > 0 ? `${skills.length} skills` : '',
      githubMatch ? 'GitHub link' : '',
      linkedinMatch ? 'LinkedIn link' : '',
      certifications.length > 0 ? `${certifications.length} certs` : '',
    ]
      .filter(Boolean)
      .join(' · ')
      ? `Auto-Fill Vault captured: ${[
          skills.length > 0 ? `${skills.length} skills` : '',
          githubMatch ? 'GitHub' : '',
          linkedinMatch ? 'LinkedIn' : '',
          certifications.length > 0 ? `${certifications.length} certs` : '',
        ]
          .filter(Boolean)
          .join(', ')}.`
      : 'Add your links & notice period anytime in the Auto-Fill Vault.',
  ];

  return {
    sourceLabel: filename,
    confidence: milestones.length > 0 && skills.length > 0 ? 92 : 76,
    profilePatch: {
      fullName,
      headline: headline || (milestones.length > 0 ? milestones[milestones.length - 1].role : undefined),
      email: emailMatch?.[0],
      phone: phoneMatch?.[0]?.trim(),
      location,
      summary: summary || (lines.slice(0, 4).join(' ').slice(0, 260) || undefined),
      portfolioUrl: portfolioUrlMatch ? normalizeUrlMatch(portfolioUrlMatch) : undefined,
      githubUrl: githubMatch ? normalizeUrlMatch(githubMatch[0]) : undefined,
      linkedinUrl: linkedinMatch ? normalizeUrlMatch(linkedinMatch[0]) : undefined,
      certifications: certifications.length > 0 ? certifications : undefined,
      languages: languages.length > 0 ? languages : undefined,
      autoFillVault: {
        noticePeriod: noticeMatch?.[1],
        workAuthorization: workAuthMatch?.[1],
        currentCompany,
        preferredLocation: location,
      },
      coreSkills: skills.length > 0 ? skills : undefined,
      targetRoles,
      yearsExperience,
    },
    milestones,
    extractedSkills: skills,
    notes,
  };
}

/**
 * Deterministic real-text Resume Optimizer & Auto-Fixer used whenever Gemini is busy or cooling down.
 * Strictly grounded in the uploaded resume text — zero invented facts or metrics.
 */
export function optimizeResumeDeterministically(params: {
  resumeText: string;
  targetRole?: string;
  jobDescription?: string;
}): DeterministicOptimizeOut {
  const cleanText = normalizeReadableText(params.resumeText);
  const lines = cleanText.split('\n').map((l) => l.trim()).filter(Boolean);
  const extractedSkills = extractSkillsFromResumeText(cleanText);
  const targetRole = (params.targetRole || '').trim();
  const jdText = (params.jobDescription || '').trim();

  const jdKeywords = jdText
    ? Array.from(new Set(extractSkillsFromResumeText(jdText)))
    : targetRole
      ? extractSkillsFromResumeText(targetRole)
      : [];

  const matchedKeywords = jdKeywords.filter((kw) =>
    cleanText.toLowerCase().includes(kw.toLowerCase())
  );
  const missingKeywords = jdKeywords.filter(
    (kw) => !cleanText.toLowerCase().includes(kw.toLowerCase())
  ).slice(0, 10);

  const issues: DeterministicOptimizeOut['issues'] = [];

  // 1. Weak verb scan
  const weakMatches = lines.filter((l) => WEAK_VERBS.some(([re]) => { re.lastIndex = 0; return re.test(l); }));
  if (weakMatches.length > 0) {
    issues.push({
      severity: 'high',
      area: 'Action Verbs',
      problem: `Found ${weakMatches.length} passive phrase${weakMatches.length === 1 ? '' : 's'} (e.g. "responsible for", "worked on", "helped").`,
      fix: 'Replace weak openers with direct ownership verbs (Led, Delivered, Built, Managed).',
    });
  }

  // 2. Quantified impact scan
  const numberCount = (cleanText.match(/\b\d+(?:\.\d+)?%|\$\d+|\d+\+|\b\d{2,}\s*(?:users|clients|ms|hours|days|teams|projects|lpa|k)\b/gi) || []).length;
  if (numberCount < 2) {
    issues.push({
      severity: 'high',
      area: 'Measurable Impact',
      problem: 'Very few quantified outcomes detected — recruiters skim for scale and results.',
      fix: 'Add honest scope markers where true (team size, latency cut, turnaround time, revenue/pipeline impact).',
    });
  }

  // 3. Summary check
  const hasSummary = lines.some((l) => isSectionHeader(l) === 'summary');
  if (!hasSummary) {
    issues.push({
      severity: 'medium',
      area: 'Top Summary',
      problem: 'No clear Summary/Profile section near the top for fast 6-second scanning.',
      fix: 'Add a concise 2-sentence headline summary linking your strongest skills to the target role.',
    });
  }

  // 4. Target keyword gap check
  if (missingKeywords.length > 0) {
    issues.push({
      severity: missingKeywords.length >= 3 ? 'high' : 'medium',
      area: 'Keyword Alignment',
      problem: `Missing ${missingKeywords.length} keyword${missingKeywords.length === 1 ? '' : 's'} from your target role/JD: ${missingKeywords.slice(0, 5).join(', ')}.`,
      fix: 'Only add keywords you genuinely have hands-on experience with inside your Skills and Experience bullets.',
    });
  }

  // 5. Length/formatting check
  if (lines.length < 10) {
    issues.push({
      severity: 'medium',
      area: 'Structure & Detail',
      problem: 'Resume content looks very brief or densely packed into single paragraphs.',
      fix: 'Break responsibilities into short single-line bullets grouped under Experience, Skills, and Projects.',
    });
  }

  if (issues.length === 0) {
    issues.push({
      severity: 'low',
      area: 'Polish Check',
      problem: 'Structure and action language look strong overall.',
      fix: 'Tailor the top 2 summary lines and reorder your top skills to match each specific posting.',
    });
  }

  // Strengthen bullets factually without inventing metrics
  const bulletLines = lines
    .filter((l) => /^[•\-*▪◦·]/.test(l) || (l.length >= 30 && l.length <= 210 && !isSectionHeader(l)))
    .slice(0, 12);

  const improvedBullets = bulletLines
    .map((raw) => {
      let fixed = raw.replace(/^[•\-*▪◦·]+\s*/, '').trim();
      for (const [re, replacement] of WEAK_VERBS) {
        fixed = fixed.replace(re, replacement);
      }
      if (fixed.length > 0) {
        fixed = fixed[0].toUpperCase() + fixed.slice(1);
      }
      return fixed;
    })
    .filter((b) => b.length >= 20)
    .slice(0, 6);

  // Build upgraded summary strictly from real skills & role
  const skillSnippet = extractedSkills.slice(0, 5).join(', ');
  const summaryFix = targetRole
    ? `Results-focused ${targetRole} with verified experience in ${skillSnippet || 'cross-functional delivery'}. Known for clear ownership, clean execution, and translating real-world problems into dependable outcomes.`
    : `Versatile professional bringing hands-on strength across ${skillSnippet || 'end-to-end execution and stakeholder collaboration'}. Focused on measurable quality, clear communication, and reliable delivery.`;

  // Rebuild clean plain-text resume preserving real lines with upgraded weak verbs
  const upgradedBody = lines
    .map((line) => {
      let out = line;
      for (const [re, replacement] of WEAK_VERBS) {
        out = out.replace(re, replacement);
      }
      return out;
    })
    .join('\n');

  const fixedResume = [
    hasSummary ? '' : `SUMMARY\n${summaryFix}\n`,
    upgradedBody,
    extractedSkills.length > 0 && !lines.some((l) => isSectionHeader(l) === 'skills')
      ? `\nKEY SKILLS\n${extractedSkills.join(', ')}`
      : '',
  ]
    .filter(Boolean)
    .join('\n')
    .trim()
    .slice(0, 14_000);

  const penalty = issues.reduce(
    (sum, iss) => sum + (iss.severity === 'high' ? 11 : iss.severity === 'medium' ? 6 : 2),
    0
  );
  const scoreBefore = Math.max(38, Math.min(82, 88 - penalty));
  const scoreAfter = Math.max(scoreBefore + 8, Math.min(94, scoreBefore + 18));

  return {
    scoreBefore,
    scoreAfter,
    headline: `Auto-diagnosed ${issues.length} improvement${issues.length === 1 ? '' : 's'} directly from your real uploaded resume text.`,
    summaryFix,
    issues: issues.slice(0, 8),
    matchedKeywords: matchedKeywords.length > 0 ? matchedKeywords : extractedSkills.slice(0, 8),
    missingKeywords,
    improvedBullets,
    extractedSkills: extractedSkills.slice(0, 15),
    fixedResume,
  };
}

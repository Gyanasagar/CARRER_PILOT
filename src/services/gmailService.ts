import { GoogleAuthProvider, reauthenticateWithPopup, signInWithPopup } from 'firebase/auth';
import { auth } from '../firebase';

export const GMAIL_READONLY_SCOPE = 'https://www.googleapis.com/auth/gmail.readonly';
export const GMAIL_SEND_SCOPE = 'https://www.googleapis.com/auth/gmail.send';

// Strictly in-memory OAuth access token cache — NEVER written to localStorage or sessionStorage.
let memoryAccessToken: string | null = null;
let memoryTokenExpiresAt = 0;
let memoryConnectedEmail: string | null = null;
let memoryHasSendScope = false;

export interface RawGmailMessage {
  id: string;
  threadId: string;
  from: string;
  subject: string;
  date: string;
  snippet: string;
  internalDate: number;
}

export interface ParsedJobAlertItem {
  id: string;
  platform: 'linkedin' | 'naukri' | 'indeed' | 'glassdoor' | 'wellfound' | 'foundit' | 'instahyre' | 'other';
  company: string;
  role: string;
  location: string;
  applyUrl?: string;
  snippet: string;
  receivedAt: string;
}

export function isGmailConnected(): boolean {
  return Boolean(memoryAccessToken && Date.now() < memoryTokenExpiresAt);
}

export function isGmailSendReady(): boolean {
  return isGmailConnected() && memoryHasSendScope;
}

export function getGmailConnectedEmail(): string | null {
  return isGmailConnected() ? memoryConnectedEmail : null;
}

export function clearGmailToken(): void {
  memoryAccessToken = null;
  memoryTokenExpiresAt = 0;
  memoryConnectedEmail = null;
  memoryHasSendScope = false;
}

function buildGmailProvider(includeSend = true): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  provider.addScope(GMAIL_READONLY_SCOPE);
  if (includeSend) {
    provider.addScope(GMAIL_SEND_SCOPE);
  }
  provider.setCustomParameters({ prompt: 'select_account' });
  return provider;
}

export async function connectGmailReadOnly(): Promise<{
  ok: boolean;
  email?: string;
  canSend?: boolean;
  error?: string;
}> {
  try {
    const provider = buildGmailProvider(true);
    const currentUser = auth.currentUser;
    const result =
      currentUser && currentUser.providerData.some((p) => p.providerId === 'google.com')
        ? await reauthenticateWithPopup(currentUser, provider)
        : await signInWithPopup(auth, provider);

    const credential = GoogleAuthProvider.credentialFromResult(result);
    const accessToken = credential?.accessToken;
    if (!accessToken) {
      return {
        ok: false,
        error: 'Google did not return a Gmail access token. Please allow Gmail permissions and retry.',
      };
    }

    memoryAccessToken = accessToken;
    // Firebase OAuth access tokens typically live 1 hour; refresh conservatively after 50 minutes.
    memoryTokenExpiresAt = Date.now() + 50 * 60 * 1000;
    memoryConnectedEmail = result.user.email || auth.currentUser?.email || null;
    memoryHasSendScope = true;
    return { ok: true, email: memoryConnectedEmail ?? undefined, canSend: true };
  } catch (err: unknown) {
    const code =
      typeof err === 'object' && err && 'code' in err
        ? String((err as { code: unknown }).code)
        : '';
    if (code === 'auth/popup-closed-by-user') {
      return { ok: false, error: 'Gmail connection popup was closed before completing.' };
    }
    if (code === 'auth/popup-blocked') {
      return { ok: false, error: 'Browser blocked the popup. Allow popups and try Connect Gmail again.' };
    }
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to connect Gmail access.',
    };
  }
}

function getHeader(
  headers: Array<{ name?: string; value?: string }> | undefined,
  target: string
): string {
  if (!Array.isArray(headers)) return '';
  const found = headers.find((h) => h.name?.toLowerCase() === target.toLowerCase());
  return String(found?.value || '').trim();
}

function sanitizeHeaderValue(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

function encodeBase64UrlUtf8(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Sends an email via the user's connected Gmail account.
 * CALLERS MUST ALWAYS show an explicit confirmation preview modal before invoking this.
 */
export async function sendGmailMessage(params: {
  to: string;
  subject: string;
  body: string;
  threadId?: string;
}): Promise<{ ok: boolean; messageId?: string; authExpired?: boolean; missingSendScope?: boolean; error?: string }> {
  if (!isGmailConnected() || !memoryAccessToken) {
    return { ok: false, authExpired: true, error: 'Connect Gmail first to send your follow-up email.' };
  }

  const cleanTo = sanitizeHeaderValue(params.to);
  const cleanSubject = sanitizeHeaderValue(params.subject);
  const cleanBody = String(params.body || '').replace(/\r\n/g, '\n').trim();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanTo)) {
    return { ok: false, error: 'Please enter a valid recipient email address.' };
  }
  if (!cleanSubject || !cleanBody) {
    return { ok: false, error: 'Subject and email body are required.' };
  }

  const utf8Subject = `=?UTF-8?B?${btoa(unescape(encodeURIComponent(cleanSubject)))}?=`;
  const mime = [
    `To: ${cleanTo}`,
    `Subject: ${utf8Subject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 8bit',
    '',
    cleanBody,
  ].join('\r\n');

  const payload: { raw: string; threadId?: string } = {
    raw: encodeBase64UrlUtf8(mime),
  };
  if (params.threadId) {
    payload.threadId = params.threadId;
  }

  try {
    const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${memoryAccessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (res.status === 401) {
      clearGmailToken();
      return { ok: false, authExpired: true, error: 'Gmail session expired. Please reconnect Gmail.' };
    }
    if (res.status === 403) {
      memoryHasSendScope = false;
      return {
        ok: false,
        missingSendScope: true,
        error: 'Gmail send permission is needed. Click Reconnect Gmail and allow email sending.',
      };
    }
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return {
        ok: false,
        error: errText.slice(0, 180) || `Gmail could not send (${res.status}).`,
      };
    }

    const data = (await res.json()) as { id?: string };
    return { ok: true, messageId: data.id };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Network error while sending email.',
    };
  }
}

export async function fetchRecentRecruiterEmails(
  companyNames: string[],
  maxMessages = 20
): Promise<{ messages: RawGmailMessage[]; authExpired?: boolean }> {
  if (!isGmailConnected() || !memoryAccessToken) {
    return { messages: [], authExpired: true };
  }

  const cleanCompanies = Array.from(
    new Set(
      companyNames
        .map((c) => c.trim().replace(/[^a-zA-Z0-9\s.&-]/g, ''))
        .filter((c) => c.length >= 2)
    )
  ).slice(0, 14);

  const companyClause =
    cleanCompanies.length > 0
      ? `(${cleanCompanies.map((c) => `"${c}"`).join(' OR ')})`
      : '';
  const keywordClause = '(interview OR application OR offer OR shortlisted OR recruiting OR recruiter OR candidate)';
  const q = companyClause ? `${companyClause} newer_than:60d` : `${keywordClause} newer_than:30d`;

  const listUrl = `https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=${Math.min(25, Math.max(5, maxMessages))}&q=${encodeURIComponent(q)}`;
  const listRes = await fetch(listUrl, {
    headers: { Authorization: `Bearer ${memoryAccessToken}` },
  });

  if (listRes.status === 401 || listRes.status === 403) {
    clearGmailToken();
    return { messages: [], authExpired: true };
  }
  if (!listRes.ok) {
    throw new Error(`Gmail API returned ${listRes.status}. Check Gmail API access and try again.`);
  }

  const listData = (await listRes.json()) as {
    messages?: Array<{ id: string; threadId: string }>;
  };
  const refs = (listData.messages || []).slice(0, maxMessages);
  if (refs.length === 0) return { messages: [] };

  const details = await Promise.all(
    refs.map(async (ref) => {
      try {
        const msgUrl = `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(ref.id)}?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date`;
        const res = await fetch(msgUrl, {
          headers: { Authorization: `Bearer ${memoryAccessToken}` },
        });
        if (!res.ok) return null;
        const data = (await res.json()) as {
          id: string;
          threadId: string;
          snippet?: string;
          internalDate?: string;
          payload?: { headers?: Array<{ name?: string; value?: string }> };
        };
        const headers = data.payload?.headers;
        return {
          id: data.id,
          threadId: data.threadId,
          from: getHeader(headers, 'From'),
          subject: getHeader(headers, 'Subject') || '(No subject)',
          date: getHeader(headers, 'Date'),
          snippet: String(data.snippet || '').trim(),
          internalDate: Number(data.internalDate || 0),
        } satisfies RawGmailMessage;
      } catch {
        return null;
      }
    })
  );

  return {
    messages: details
      .filter((m): m is RawGmailMessage => Boolean(m))
      .sort((a, b) => b.internalDate - a.internalDate),
  };
}

function detectAlertPlatform(from: string, subject: string): ParsedJobAlertItem['platform'] {
  const hay = `${from} ${subject}`.toLowerCase();
  if (hay.includes('linkedin')) return 'linkedin';
  if (hay.includes('naukri')) return 'naukri';
  if (hay.includes('indeed')) return 'indeed';
  if (hay.includes('glassdoor')) return 'glassdoor';
  if (hay.includes('wellfound') || hay.includes('angellist')) return 'wellfound';
  if (hay.includes('foundit') || hay.includes('monster')) return 'foundit';
  if (hay.includes('instahyre')) return 'instahyre';
  return 'other';
}

function extractFirstSafeUrl(text: string): string | undefined {
  const match = text.match(/https?:\/\/[^\s"'<>]+/i);
  if (!match) return undefined;
  try {
    const parsed = new URL(match[0]);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.toString();
  } catch {
    return undefined;
  }
  return undefined;
}

/**
 * Fetches recent job alert digest emails from LinkedIn, Naukri, Indeed, Glassdoor, etc.
 * Allows Discovery to pull in roles from platforms that block direct scraping.
 */
export async function fetchJobAlertEmails(
  maxMessages = 14
): Promise<{ alerts: ParsedJobAlertItem[]; authExpired?: boolean }> {
  if (!isGmailConnected() || !memoryAccessToken) {
    return { alerts: [], authExpired: true };
  }

  const q =
    'from:(linkedin OR naukri OR indeed OR glassdoor OR wellfound OR foundit OR instahyre) ("job alert" OR "jobs for you" OR "recommended" OR "new jobs" OR "hiring" OR "apply now") newer_than:14d';
  const listUrl = `https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=${Math.min(20, maxMessages)}&q=${encodeURIComponent(q)}`;
  const listRes = await fetch(listUrl, {
    headers: { Authorization: `Bearer ${memoryAccessToken}` },
  });

  if (listRes.status === 401 || listRes.status === 403) {
    clearGmailToken();
    return { alerts: [], authExpired: true };
  }
  if (!listRes.ok) {
    throw new Error(`Gmail alert sync failed (${listRes.status}).`);
  }

  const listData = (await listRes.json()) as {
    messages?: Array<{ id: string; threadId: string }>;
  };
  const refs = (listData.messages || []).slice(0, maxMessages);
  if (refs.length === 0) return { alerts: [] };

  const details = await Promise.all(
    refs.map(async (ref): Promise<ParsedJobAlertItem | null> => {
      try {
        const msgUrl = `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(ref.id)}?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date`;
        const res = await fetch(msgUrl, {
          headers: { Authorization: `Bearer ${memoryAccessToken}` },
        });
        if (!res.ok) return null;
        const data = (await res.json()) as {
          id: string;
          snippet?: string;
          internalDate?: string;
          payload?: { headers?: Array<{ name?: string; value?: string }> };
        };
        const headers = data.payload?.headers;
        const from = getHeader(headers, 'From');
        const subject = getHeader(headers, 'Subject') || 'Job Alert';
        const snippet = String(data.snippet || '').trim();
        const platform = detectAlertPlatform(from, subject);

        // Clean subject into candidate role & company if formatted like "Role at Company"
        const cleanSubj = subject
          .replace(/^(your job alert for|new jobs for|job alert:|recommended jobs:|hiring:)\s*/i, '')
          .replace(/[\u201C\u201D"]/g, '')
          .trim();
        const atMatch = cleanSubj.match(/^(.{3,70}?)\s+(?:at|@|-|—)\s+(.{2,45}?)(?:\s*[:|].*)?$/i);
        const role = atMatch ? atMatch[1].trim() : cleanSubj.slice(0, 72) || 'Matched Job Alert';
        const company = atMatch
          ? atMatch[2].trim()
          : platform === 'linkedin'
            ? 'LinkedIn Alert'
            : platform === 'naukri'
              ? 'Naukri Alert'
              : platform === 'indeed'
                ? 'Indeed Alert'
                : 'Email Job Alert';

        const defaultSearchUrl =
          platform === 'linkedin'
            ? `https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(role)}`
            : platform === 'naukri'
              ? `https://www.naukri.com/${role.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-jobs`
              : platform === 'indeed'
                ? `https://www.indeed.com/jobs?q=${encodeURIComponent(role)}`
                : undefined;

        return {
          id: data.id,
          platform,
          company,
          role,
          location: platform === 'naukri' ? 'India' : 'Remote / Check Alert',
          applyUrl: extractFirstSafeUrl(snippet) || defaultSearchUrl,
          snippet: snippet.slice(0, 260),
          receivedAt: data.internalDate
            ? new Date(Number(data.internalDate)).toISOString().slice(0, 10)
            : new Date().toISOString().slice(0, 10),
        };
      } catch {
        return null;
      }
    })
  );

  return {
    alerts: details.filter((a): a is ParsedJobAlertItem => Boolean(a)),
  };
}

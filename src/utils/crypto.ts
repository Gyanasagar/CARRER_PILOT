/**
 * Web Crypto SHA-256 helpers for version-locking application packs
 * and salting local-only sandbox account credentials.
 */

export async function computeSha256Hex(payload: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(payload);
    const buffer = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(buffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Deterministic fallback hash only if Web Crypto is unavailable in an older context
  let h1 = 0xdeadbeef ^ payload.length;
  let h2 = 0x41c6ce57 ^ payload.length;
  for (let i = 0; i < payload.length; i++) {
    const ch = payload.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  return (
    ((h1 >>> 0).toString(16).padStart(8, '0') +
      (h2 >>> 0).toString(16).padStart(8, '0') +
      payload.length.toString(16).padStart(8, '0'))
  ).padEnd(64, '0');
}

export function buildApplicationHashInput(parts: {
  company: string;
  role: string;
  versionNumber: number;
  tailoredSummary: string;
  coverLetter: string;
  emailSubject: string;
  formResponses: Array<{ question: string; answer: string }>;
}): string {
  return JSON.stringify({
    c: parts.company,
    r: parts.role,
    v: parts.versionNumber,
    s: parts.tailoredSummary,
    l: parts.coverLetter,
    sub: parts.emailSubject,
    q: parts.formResponses,
  });
}

export function generateSaltHex(): string {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const arr = new Uint8Array(16);
    crypto.getRandomValues(arr);
    return Array.from(arr)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return Math.random().toString(16).slice(2) + Date.now().toString(16);
}

export function shortenHash(hash?: string | null): string {
  if (!hash) return 'Unlocked';
  return `${hash.slice(0, 8)}…${hash.slice(-6)}`;
}

export function evaluatePasswordStrength(password: string): {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  color: string;
} {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password) && /[^a-zA-Z0-9]/.test(password)) score += 1;
  const labels = ['Too weak', 'Weak', 'Fair', 'Strong', 'Very strong'];
  const colors = ['#EF4444', '#F97316', '#F59E0B', '#36E0D0', '#55E6A5'];
  const idx = Math.min(4, Math.max(0, score)) as 0 | 1 | 2 | 3 | 4;
  return { score: idx, label: labels[idx], color: colors[idx] };
}

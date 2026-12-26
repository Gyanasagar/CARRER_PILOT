import type { ApplicationRecord, CareerMilestone, ResumeProfile } from '../types/career';
import { formatDateRange } from '../data/sampleData';

export function safeExternalUrl(raw?: string | null): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Generates a clean single-column, ATS-compatible resume HTML file tailored for the target role
 * and triggers an immediate browser download (no external server or popup needed).
 */
export function downloadTailoredResumePack(
  app: ApplicationRecord,
  profile: ResumeProfile,
  milestones: CareerMilestone[]
): string {
  const ordered = [...milestones]
    .filter((m) => m.employmentType !== 'Employment Break')
    .reverse();

  const fileSlug = `${(profile.fullName || 'Candidate').replace(/[^a-zA-Z0-9]+/g, '_')}_${app.company.replace(/[^a-zA-Z0-9]+/g, '_')}_ATS_Resume_v${app.versionNumber}.html`;

  const expHtml = ordered
    .map((m) => {
      const bullets = (m.responsibilities || [])
        .filter(Boolean)
        .map((b) => `<li>${escapeHtml(b)}</li>`)
        .join('');
      return `
      <section style="margin-bottom:14px;">
        <div style="display:flex;justify-content:space-between;align-items:baseline;">
          <strong style="font-size:14px;color:#111;">${escapeHtml(m.role)} — ${escapeHtml(m.company)}</strong>
          <span style="font-size:12px;color:#444;">${escapeHtml(formatDateRange(m, true))}</span>
        </div>
        ${m.location ? `<div style="font-size:12px;color:#555;margin-top:2px;">${escapeHtml(m.location)} · ${escapeHtml(m.employmentType)}</div>` : ''}
        ${bullets ? `<ul style="margin:6px 0 0 18px;padding:0;font-size:12.5px;line-height:1.45;color:#222;">${bullets}</ul>` : ''}
      </section>`;
    })
    .join('\n');

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(profile.fullName)} — ${escapeHtml(app.role)} (${escapeHtml(app.company)})</title>
  <style>
    body { font-family: Arial, Helvetica, sans-serif; color: #111; max-width: 780px; margin: 28px auto; padding: 0 24px; line-height: 1.45; }
    h1 { font-size: 24px; margin: 0 0 4px; }
    h2 { font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; margin: 18px 0 10px; color: #1e293b; }
    @media print { body { margin: 0; padding: 12px; } }
  </style>
</head>
<body>
  <header>
    <h1>${escapeHtml(profile.fullName)}</h1>
    <div style="font-size:13px;color:#334155;">${escapeHtml(app.role)} Candidate · ${escapeHtml(profile.location)}</div>
    <div style="font-size:12px;color:#475569;margin-top:4px;">${escapeHtml(profile.email)}${profile.phone ? ` · ${escapeHtml(profile.phone)}` : ''}${profile.portfolioUrl ? ` · ${escapeHtml(profile.portfolioUrl)}` : ''}</div>
  </header>

  <h2>Tailored Summary (${escapeHtml(app.company)} — v${app.versionNumber})</h2>
  <p style="font-size:12.5px;margin:0;color:#1e293b;">${escapeHtml(app.tailoredSummary)}</p>

  <h2>Core Skills</h2>
  <p style="font-size:12.5px;margin:0;color:#1e293b;">${escapeHtml(profile.coreSkills.join(' • '))}</p>

  <h2>Professional Experience</h2>
  ${expHtml || '<p style="font-size:12.5px;color:#475569;">Add roles in Resume Studio to populate experience.</p>'}

  <h2>Cover Letter Draft</h2>
  <p style="font-size:12.5px;white-space:pre-line;margin:0;color:#1e293b;">${escapeHtml(app.coverLetter)}</p>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileSlug;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return fileSlug;
}

export function buildMailtoHref(toEmail: string, subject: string, body: string): string | null {
  const email = toEmail.trim();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  const params = new URLSearchParams({ subject, body });
  return `mailto:${encodeURIComponent(email)}?${params.toString()}`;
}

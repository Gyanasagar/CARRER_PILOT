function escapeIcsText(value: string): string {
  return String(value || '')
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function toIcsUtc(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
  );
}

/**
 * Exports a clean RFC-5545 .ics calendar invite for an interview round.
 * Falls back to tomorrow at 11:00 AM local time if no interview date is set yet.
 */
export function downloadInterviewIcs(params: {
  company: string;
  role: string;
  interviewDate?: string;
  notes?: string;
  portalUrl?: string;
  recruiterEmail?: string;
}): void {
  let start = params.interviewDate ? new Date(params.interviewDate) : new Date(Date.now() + 86_400_000);
  if (Number.isNaN(start.getTime())) {
    start = new Date(Date.now() + 86_400_000);
  }
  if (!params.interviewDate) {
    start.setHours(11, 0, 0, 0);
  }
  const end = new Date(start.getTime() + 45 * 60 * 1000);
  const uid = `careerchoice-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@careerchoice.local`;

  const descriptionParts = [
    `Interview for ${params.role} at ${params.company}.`,
    params.recruiterEmail ? `Recruiter contact: ${params.recruiterEmail}` : '',
    params.portalUrl ? `Role / portal link: ${params.portalUrl}` : '',
    params.notes ? `Notes: ${params.notes}` : '',
    'Prepared with CareerChoice AI.',
  ].filter(Boolean);

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//CareerChoice AI//Interview Scheduler//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${toIcsUtc(new Date())}`,
    `DTSTART:${toIcsUtc(start)}`,
    `DTEND:${toIcsUtc(end)}`,
    `SUMMARY:${escapeIcsText(`Interview: ${params.company} — ${params.role}`)}`,
    `DESCRIPTION:${escapeIcsText(descriptionParts.join('\n'))}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT30M',
    'ACTION:DISPLAY',
    'DESCRIPTION:Interview starts in 30 minutes',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const slug = params.company.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32) || 'company';
  a.href = url;
  a.download = `interview-${slug}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

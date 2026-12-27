import { useMemo, useState } from 'react';
import { Check, ClipboardCopy, Copy, KeyRound, Pencil, Save } from 'lucide-react';
import { useCareerStore } from '../../store/useCareerStore';

export function FormFillKitCard({ compact = false }: { compact?: boolean }) {
  const { profile, milestones, updateProfile, showToast } = useCareerStore();
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);

  const [noticeDraft, setNoticeDraft] = useState(profile.autoFillVault?.noticePeriod || '');
  const [expectedDraft, setExpectedDraft] = useState(profile.autoFillVault?.expectedSalary || '');
  const [workAuthDraft, setWorkAuthDraft] = useState(profile.autoFillVault?.workAuthorization || '');
  const [githubDraft, setGithubDraft] = useState(profile.githubUrl || '');
  const [linkedinDraft, setLinkedinDraft] = useState(profile.linkedinUrl || '');
  const [phoneDraft, setPhoneDraft] = useState(profile.phone || '');

  const currentCompany = useMemo(() => {
    const cur = milestones.find((m) => m.isCurrent) ?? milestones[milestones.length - 1];
    return profile.autoFillVault?.currentCompany || cur?.company || '';
  }, [milestones, profile.autoFillVault?.currentCompany]);

  const fields = useMemo(
    () =>
      [
        { key: 'name', label: 'Full Name', value: profile.fullName },
        { key: 'email', label: 'Email', value: profile.email },
        { key: 'phone', label: 'Phone', value: profile.phone },
        { key: 'linkedin', label: 'LinkedIn', value: profile.linkedinUrl || '' },
        { key: 'github', label: 'GitHub', value: profile.githubUrl || '' },
        { key: 'portfolio', label: 'Portfolio', value: profile.portfolioUrl || '' },
        { key: 'company', label: 'Current Company', value: currentCompany },
        { key: 'exp', label: 'Total Experience', value: profile.yearsExperience ? `${profile.yearsExperience} years` : '' },
        { key: 'notice', label: 'Notice Period', value: profile.autoFillVault?.noticePeriod || '' },
        { key: 'salary', label: 'Expected Salary', value: profile.autoFillVault?.expectedSalary || '' },
        { key: 'location', label: 'Location', value: profile.location || '' },
        { key: 'auth', label: 'Work Authorization', value: profile.autoFillVault?.workAuthorization || '' },
      ].filter((f) => f.value.trim().length > 0),
    [profile, currentCompany]
  );

  const handleCopy = async (key: string, label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      showToast(`Copied ${label}`);
      window.setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      showToast('Copy blocked by browser.');
    }
  };

  const handleCopyIntro = async () => {
    const lines = [
      `Name: ${profile.fullName}`,
      profile.email ? `Email: ${profile.email}` : '',
      profile.phone ? `Phone: ${profile.phone}` : '',
      currentCompany ? `Current Company: ${currentCompany}` : '',
      profile.yearsExperience ? `Total Experience: ${profile.yearsExperience} years` : '',
      profile.autoFillVault?.noticePeriod ? `Notice Period: ${profile.autoFillVault.noticePeriod}` : '',
      profile.autoFillVault?.expectedSalary ? `Expected CTC: ${profile.autoFillVault.expectedSalary}` : '',
      profile.location ? `Location: ${profile.location}` : '',
      profile.linkedinUrl ? `LinkedIn: ${profile.linkedinUrl}` : '',
      profile.githubUrl ? `GitHub: ${profile.githubUrl}` : '',
      profile.portfolioUrl ? `Portfolio: ${profile.portfolioUrl}` : '',
      profile.coreSkills.length > 0 ? `Key Skills: ${profile.coreSkills.slice(0, 10).join(', ')}` : '',
    ].filter(Boolean);
    await handleCopy('intro-all', 'Form-Fill Intro Block', lines.join('\n'));
  };

  const handleSaveVault = () => {
    updateProfile({
      phone: phoneDraft.trim(),
      githubUrl: githubDraft.trim(),
      linkedinUrl: linkedinDraft.trim(),
      autoFillVault: {
        ...profile.autoFillVault,
        noticePeriod: noticeDraft.trim(),
        expectedSalary: expectedDraft.trim(),
        workAuthorization: workAuthDraft.trim(),
        currentCompany,
        preferredLocation: profile.location,
      },
    });
    setEditing(false);
    showToast('Saved Auto-Fill Vault details privately.');
  };

  return (
    <div className={`rounded-2xl border border-white/[0.08] bg-[#0E1422] ${compact ? 'p-3.5' : 'p-5'}`}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-[#36E0D0]" />
          <div>
            <h3 className="font-display text-sm font-bold text-white">Auto-Fill Form Kit</h3>
            {!compact && (
              <p className="text-[11px] text-slate-400">
                Private vault extracted from your resume — one-click copy into any offer or job portal form.
              </p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              if (!editing) {
                setNoticeDraft(profile.autoFillVault?.noticePeriod || '');
                setExpectedDraft(profile.autoFillVault?.expectedSalary || '');
                setWorkAuthDraft(profile.autoFillVault?.workAuthorization || '');
                setGithubDraft(profile.githubUrl || '');
                setLinkedinDraft(profile.linkedinUrl || '');
                setPhoneDraft(profile.phone || '');
              }
              setEditing((v) => !v);
            }}
            className="inline-flex h-7 items-center gap-1 rounded-lg border border-white/12 bg-white/[0.04] px-2.5 text-[11px] font-medium text-slate-200 hover:bg-white/[0.08]"
          >
            <Pencil className="h-3 w-3" />
            <span>{editing ? 'Cancel' : 'Edit Vault'}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleCopyIntro()}
            className="inline-flex h-7 items-center gap-1 rounded-lg bg-[#36E0D0]/15 px-2.5 text-[11px] font-semibold text-[#36E0D0] hover:bg-[#36E0D0]/25"
          >
            {copiedKey === 'intro-all' ? <Check className="h-3 w-3" /> : <ClipboardCopy className="h-3 w-3" />}
            <span>Copy All</span>
          </button>
        </div>
      </div>

      {editing ? (
        <div className="space-y-2.5">
          <div className="grid gap-2 sm:grid-cols-2">
            <input
              value={phoneDraft}
              onChange={(e) => setPhoneDraft(e.target.value)}
              placeholder="Phone (+91 ...)"
              className="h-8 rounded-lg border border-white/10 bg-[#070B14] px-2.5 text-xs text-white focus:border-[#36E0D0] focus:outline-none"
            />
            <input
              value={noticeDraft}
              onChange={(e) => setNoticeDraft(e.target.value)}
              placeholder="Notice period (e.g. Immediate / 30 days)"
              className="h-8 rounded-lg border border-white/10 bg-[#070B14] px-2.5 text-xs text-white focus:border-[#36E0D0] focus:outline-none"
            />
            <input
              value={expectedDraft}
              onChange={(e) => setExpectedDraft(e.target.value)}
              placeholder="Expected CTC (private, e.g. 24 LPA)"
              className="h-8 rounded-lg border border-white/10 bg-[#070B14] px-2.5 text-xs text-white focus:border-[#36E0D0] focus:outline-none"
            />
            <input
              value={workAuthDraft}
              onChange={(e) => setWorkAuthDraft(e.target.value)}
              placeholder="Work auth (e.g. India citizen)"
              className="h-8 rounded-lg border border-white/10 bg-[#070B14] px-2.5 text-xs text-white focus:border-[#36E0D0] focus:outline-none"
            />
            <input
              value={linkedinDraft}
              onChange={(e) => setLinkedinDraft(e.target.value)}
              placeholder="LinkedIn URL"
              className="h-8 rounded-lg border border-white/10 bg-[#070B14] px-2.5 text-xs text-white focus:border-[#36E0D0] focus:outline-none"
            />
            <input
              value={githubDraft}
              onChange={(e) => setGithubDraft(e.target.value)}
              placeholder="GitHub URL"
              className="h-8 rounded-lg border border-white/10 bg-[#070B14] px-2.5 text-xs text-white focus:border-[#36E0D0] focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={handleSaveVault}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#55E6A5] px-3.5 text-xs font-bold text-[#060A14] hover:bg-[#73EBB6]"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Save Vault</span>
          </button>
        </div>
      ) : (
        <div className={`grid gap-2 ${compact ? 'grid-cols-1 sm:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-3'}`}>
          {fields.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => void handleCopy(f.key, f.label, f.value)}
              className="group flex items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-[#070B14]/80 px-3 py-2 text-left transition-colors hover:border-[#36E0D0]/45"
            >
              <div className="min-w-0">
                <p className="text-[10px] font-medium uppercase tracking-wide text-slate-500">{f.label}</p>
                <p className="truncate text-xs font-semibold text-slate-100">{f.value}</p>
              </div>
              {copiedKey === f.key ? (
                <Check className="h-3.5 w-3.5 shrink-0 text-[#55E6A5]" />
              ) : (
                <Copy className="h-3.5 w-3.5 shrink-0 text-slate-500 group-hover:text-[#36E0D0]" />
              )}
            </button>
          ))}
          {fields.length === 0 && (
            <p className="col-span-full py-2 text-xs text-slate-400">
              Upload a resume or click Edit Vault to populate instant form-fill answers.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

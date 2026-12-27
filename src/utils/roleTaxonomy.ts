import type { RoleFunction, RoleLevel } from '../types/career';

export const ROLE_FUNCTIONS: Array<{ id: RoleFunction; label: string }> = [
  { id: 'All', label: 'All Functions' },
  { id: 'Engineering', label: 'Engineering' },
  { id: 'Product', label: 'Product' },
  { id: 'Design', label: 'Design' },
  { id: 'Data & AI', label: 'Data & AI' },
  { id: 'Sales & Growth', label: 'Sales & Growth' },
  { id: 'Marketing', label: 'Marketing' },
  { id: 'Finance', label: 'Finance' },
  { id: 'Operations', label: 'Operations' },
  { id: 'HR & People', label: 'HR & People' },
  { id: 'Legal', label: 'Legal' },
  { id: 'Support', label: 'Support & Success' },
  { id: 'Executive', label: 'Executive / C-Suite' },
];

export const ALL_ROLE_LEVELS: Array<{ id: 'All' | RoleLevel; label: string }> = [
  { id: 'All', label: 'All Levels' },
  { id: 'Internship', label: 'Internship' },
  { id: 'Fresher', label: 'Fresher / Entry' },
  { id: 'Mid-Level', label: 'Mid-Level' },
  { id: 'Senior', label: 'Senior' },
  { id: 'Staff', label: 'Staff / Principal' },
  { id: 'Lead', label: 'Lead / Manager' },
  { id: 'Director', label: 'Director / VP' },
  { id: 'Executive', label: 'CEO / MD / C-Suite' },
];

export function inferRoleFunction(
  roleTitle: string,
  skills: string[] = [],
  summary = ''
): Exclude<RoleFunction, 'All'> {
  const hay = `${roleTitle} ${skills.join(' ')} ${summary}`.toLowerCase();

  if (/\b(ceo|cfo|cto|coo|cmo|chro|chief\s+\w+\s+officer|managing director|\bmd\b|founder|co-founder|president|general manager|board member)\b/.test(hay)) {
    return 'Executive';
  }
  if (/\b(legal|counsel|attorney|lawyer|compliance|paralegal|regulatory)\b/.test(hay)) {
    return 'Legal';
  }
  if (/\b(recruiter|talent|human resources|\bhr\b|people ops|people partner|hrbp|payroll)\b/.test(hay)) {
    return 'HR & People';
  }
  if (/\b(accountant|finance|financial|controller|audit|tax|treasury|fp&a|investment|banking|chartered)\b/.test(hay)) {
    return 'Finance';
  }
  if (/\b(marketing|seo|content|brand|growth marketing|social media|communications|pr manager|copywriter)\b/.test(hay)) {
    return 'Marketing';
  }
  if (/\b(sales|account executive|\bae\b|\bbdr\b|\bsdr\b|business development|partnerships|revenue|commercial)\b/.test(hay)) {
    return 'Sales & Growth';
  }
  if (/\b(customer support|customer success|service desk|helpdesk|support engineer|client service|reception|clerk)\b/.test(hay)) {
    return 'Support';
  }
  if (/\b(operations|supply chain|logistics|procurement|warehouse|facility|office manager|admin|project manager|program manager)\b/.test(hay)) {
    return 'Operations';
  }
  if (/\b(designer|ux|ui\/ux|visual design|graphic|brand design|figma|illustrator|motion design)\b/.test(hay)) {
    return 'Design';
  }
  if (/\b(data scientist|data analyst|machine learning|\bml\b|\bai\b|analytics|bi analyst|llm|pytorch|tensorflow|nlp|data engineer)\b/.test(hay)) {
    return 'Data & AI';
  }
  if (/\b(product manager|product owner|head of product|product lead|scrum master)\b/.test(hay)) {
    return 'Product';
  }
  return 'Engineering';
}

export function inferExpandedRoleLevel(roleTitle: string): RoleLevel {
  const t = roleTitle.toLowerCase();
  if (/\b(ceo|chief |cfo|cto|coo|cmo|managing director|president|founder|co-founder|general manager)\b/.test(t)) {
    return 'Executive';
  }
  if (/\b(vp\b|vice president|director|svp|evp|head of )\b/.test(t)) {
    return 'Director';
  }
  if (/\bintern\b/.test(t)) return 'Internship';
  if (/\b(junior|entry|fresher|trainee|graduate|apprentice|assistant|associate|clerk)\b/.test(t)) {
    return 'Fresher';
  }
  if (/\b(staff|principal|architect|distinguished)\b/.test(t)) return 'Staff';
  if (/\b(lead|manager|supervisor|team lead)\b/.test(t)) return 'Lead';
  if (/\b(senior|sr\.|sr )\b/.test(t)) return 'Senior';
  return 'Mid-Level';
}

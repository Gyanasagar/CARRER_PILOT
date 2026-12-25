import type {
  ActivityEvent,
  ApplicationRecord,
  CareerMilestone,
  ComputedMilestoneMetrics,
  CurrencyFormat,
  MatchedJob,
  NotificationSettings,
  PortfolioProject,
  ResumeProfile,
} from '../types/career';

export const STORAGE_KEYS = {
  milestones: 'cc_v3_milestones',
  profile: 'cc_v3_profile',
  applications: 'cc_v3_applications',
  savedJobs: 'cc_v3_saved_jobs',
  skippedJobs: 'cc_v3_skipped_jobs',
  tailoredMap: 'cc_v3_tailored_resumes',
  activity: 'cc_v3_activity',
  portfolio: 'cc_v3_portfolio',
  notifications: 'cc_v3_notifications',
  weights: 'cc_v3_match_weights',
  settings: 'cc_v3_settings',
  isSampleData: 'cc_v3_is_sample',
} as const;

export const DEFAULT_PROFILE: ResumeProfile = {
  fullName: 'Aarav Kulkarni',
  headline: 'Senior Software Engineer · Frontend Architecture & Distributed Systems',
  email: 'aarav.kulkarni@example.com',
  phone: '+91 98450 11223',
  location: 'Bengaluru, India',
  summary:
    'Product-focused Senior Software Engineer with 4+ years scaling high-density web platforms, TypeScript design systems, and low-latency visualization engines at Microsoft and Google. Proven track record cutting p95 rendering latency and mentoring engineers across distributed teams.',
  portfolioUrl: 'https://aaravk.dev',
  coreSkills: [
    'TypeScript',
    'React',
    'Node.js',
    'Distributed Systems',
    'Performance Engineering',
    'System Design',
    'Go',
    'Cloud Computing',
    'Azure',
    'GraphQL',
    'Tailwind CSS',
    'Technical Leadership',
  ],
};

// Strictly begins at first professional internship (never school/college)
export const DEFAULT_MILESTONES: CareerMilestone[] = [
  {
    id: 'startline-tech-labs',
    company: 'StartLine Tech Labs',
    role: 'Software Engineering Intern',
    employmentType: 'Internship',
    startDate: '2023-01',
    endDate: '2023-06',
    isCurrent: false,
    salary: 3.6,
    location: 'Bengaluru, India',
    monogram: 'SL',
    accentColor: '#36E0D0',
    logoDataUrl: null,
    skills: ['JavaScript', 'HTML/CSS', 'React', 'Git', 'REST APIs'],
    responsibilities: [
      'Shipped reusable UI components for customer onboarding flows.',
      'Resolved responsive layout defects and reduced bundle warnings by 30%.',
      'Collaborated in daily stand-ups, code reviews, and sprint demos.',
    ],
    projects: [
      'Interactive applicant onboarding checklist.',
      'Internal QA bug triage dashboard.',
    ],
    insight:
      'First industry chapter converted classroom fundamentals into production shipping habits, code review rigor, and team velocity.',
  },
  {
    id: 'apex-digital',
    company: 'Apex Digital',
    role: 'Junior Software Developer',
    employmentType: 'Full-time',
    startDate: '2023-07',
    endDate: '2024-12',
    isCurrent: false,
    salary: 11.5,
    location: 'Hyderabad, India',
    monogram: 'AD',
    accentColor: '#4DA3FF',
    logoDataUrl: null,
    skills: ['React', 'TypeScript', 'Node.js', 'PostgreSQL', 'Tailwind CSS'],
    responsibilities: [
      'Delivered end-to-end client portal features spanning React UI and Node.js APIs.',
      'Standardized the shared component system with product design partners.',
      'Expanded integration test coverage, cutting release regressions across 4 apps.',
    ],
    projects: [
      'Client analytics portal with scheduled PDF reporting.',
      'Role-based workflow engine for partner approvals.',
      'Shared UI component kit powering four production web apps.',
    ],
    insight:
      'Transitioning from intern to full-time owner unlocked a +219% compensation jump through reliable end-to-end delivery.',
  },
  {
    id: 'microsoft',
    company: 'Microsoft',
    role: 'Software Engineer',
    employmentType: 'Full-time',
    startDate: '2025-01',
    endDate: '2026-01',
    isCurrent: false,
    salary: 28,
    location: 'Bengaluru, India',
    monogram: 'MS',
    accentColor: '#55E6A5',
    logoDataUrl: null,
    skills: ['React', 'TypeScript', 'Node.js', 'Cloud Computing', 'Azure', 'System Design'],
    responsibilities: [
      'Architected high-density enterprise dashboards serving global engineering orgs.',
      'Led frontend performance profiling and state-management simplification.',
      'Mentored two incoming interns on testing, accessibility, and API contracts.',
    ],
    projects: [
      'Enterprise cloud observability dashboard.',
      'Multi-region web platform deployed on Azure.',
      'Interaction latency & bundle optimization program.',
    ],
    insight:
      'Hyperscale ownership sharpened architectural decision-making and delivered a +143% package leap (₹11.5 LPA → ₹28 LPA).',
  },
  {
    id: 'google',
    company: 'Google',
    role: 'Senior Software Engineer',
    employmentType: 'Full-time',
    startDate: '2026-02',
    endDate: null,
    isCurrent: true,
    salary: 48,
    location: 'Bengaluru, India',
    monogram: 'GO',
    accentColor: '#9275FF',
    logoDataUrl: null,
    skills: [
      'Distributed Systems',
      'TypeScript',
      'Go',
      'Performance Engineering',
      'Technical Leadership',
    ],
    responsibilities: [
      'Technical lead for real-time visualization and developer workflow surfaces.',
      'Partnered with staff engineers to define p95 latency and reliability SLOs.',
      'Guided quarterly roadmap planning, RFC design reviews, and peer coaching.',
    ],
    projects: [
      'Low-latency real-time telemetry workspace.',
      'Cross-product rendering pipeline reducing p95 frame time by 42%.',
      'Automated accessibility verification pipeline.',
    ],
    insight:
      'Senior leadership shifts leverage from individual output to architecture standards, clarity, and multiplying team velocity.',
  },
];

// Illustrative preview job catalog (clearly marked as preview sample data; authorized provider connectors remain unconfigured)
export const SAMPLE_MATCHED_JOBS: MatchedJob[] = [
  {
    id: 'job-stripe-staff-ui',
    company: 'Stripe',
    monogram: 'ST',
    accentColor: '#9275FF',
    role: 'Staff Frontend Engineer, Dashboard',
    level: 'Staff',
    employmentType: 'Full-time',
    workMode: 'Remote',
    country: 'India',
    state: 'Remote',
    city: 'Remote',
    location: 'Remote (India / APAC)',
    salaryMin: 60,
    salaryMax: 72,
    minYearsExp: 4,
    channel: 'ATS Portal Bot — Greenhouse',
    requiresVerification: true,
    verificationReason: 'Email OTP',
    postedLabel: '4h ago',
    postedDaysAgo: 0,
    recruiterName: 'Meera Nair',
    recruiterEmail: 'meera.nair@stripe-careers.example',
    requiredSkills: ['TypeScript', 'React', 'Performance Engineering', 'System Design', 'Technical Leadership'],
    preferredSkills: ['Distributed Systems', 'GraphQL', 'Accessibility'],
    jdSummary:
      'Own the architecture and frame-rate budgets of Stripe’s flagship financial dashboard used by millions of businesses globally. Partner closely with staff backend and product design leads.',
    highlights: [
      'Direct ownership of high-density charting & financial table rendering',
      'Remote-first APAC team with quarterly engineering offsites',
      'Meaningful equity refresh + annual learning stipend',
    ],
    screeningQuestions: [
      {
        question: 'Describe a complex frontend performance bottleneck you resolved.',
        answer:
          'At Google, I re-architected our real-time telemetry rendering pipeline with memoized geometry batching and frame-budget scheduling, cutting p95 interaction latency by 42%.',
      },
      {
        question: 'What is your notice period and preferred start window?',
        answer: '30 days (negotiable to 21 days for a strong team fit).',
      },
    ],
  },
  {
    id: 'job-datadog-senior-viz',
    company: 'Datadog',
    monogram: 'DD',
    accentColor: '#36E0D0',
    role: 'Senior Engineer, Time-Series UI',
    level: 'Senior',
    employmentType: 'Full-time',
    workMode: 'Hybrid',
    country: 'India',
    state: 'Karnataka',
    city: 'Bengaluru',
    location: 'Bengaluru, India',
    salaryMin: 56,
    salaryMax: 66,
    minYearsExp: 3,
    channel: 'Direct Recruiter Email',
    requiresVerification: false,
    postedLabel: '6h ago',
    postedDaysAgo: 0,
    recruiterName: 'Daniel Brooks',
    recruiterEmail: 'dbrooks@datadog-talent.example',
    requiredSkills: ['TypeScript', 'React', 'Performance Engineering', 'Distributed Systems', 'Go'],
    preferredSkills: ['SVG/Canvas Visualization', 'Cloud Computing', 'Kubernetes'],
    jdSummary:
      'Build real-time observability graphs and low-latency query explorers ingesting trillions of daily telemetry points.',
    highlights: [
      'High-impact visualization charter directly aligned to your Google work',
      'Flexible hybrid schedule (2 days/week in Bengaluru office)',
      'Fast-track 3-round engineering loop',
    ],
    screeningQuestions: [
      {
        question: 'Have you built high-frequency interactive SVG or Canvas charts?',
        answer:
          'Yes — built monotone-spline real-time SVG charts with rAF camera interpolation, hover crosshairs, and zero-jank zoom for enterprise telemetry workflows.',
      },
    ],
  },
  {
    id: 'job-linear-staff-product',
    company: 'Linear',
    monogram: 'LN',
    accentColor: '#4DA3FF',
    role: 'Staff Product Engineer',
    level: 'Staff',
    employmentType: 'Full-time',
    workMode: 'Remote',
    country: 'International',
    state: 'Remote',
    city: 'Global Async',
    location: 'Remote (Global Async)',
    salaryMin: 58,
    salaryMax: 70,
    minYearsExp: 4,
    channel: 'Direct Recruiter Email',
    requiresVerification: false,
    postedLabel: '1d ago',
    postedDaysAgo: 1,
    recruiterName: 'Sofia Lindqvist',
    recruiterEmail: 'sofia@linear-hiring.example',
    requiredSkills: ['TypeScript', 'React', 'Performance Engineering', 'System Design'],
    preferredSkills: ['Local-first Sync', 'Node.js', 'IndexedDB'],
    jdSummary:
      'Craft ultra-responsive local-first software with sub-50ms interaction budgets, keyboard-first flows, and uncompromising visual precision.',
    highlights: [
      'Small autonomous senior team shipping directly to founders',
      'Top-of-band remote compensation with full async autonomy',
      'Deep focus on craft, motion physics, and speed',
    ],
    screeningQuestions: [
      {
        question: 'Share a product craft detail you obsess over in UI engineering.',
        answer:
          'Compositor-only 60fps easing, instant keyboard affordances, and optimistic local-first state sync so users never wait on spinners.',
      },
    ],
  },
  {
    id: 'job-vercel-lead-dx',
    company: 'Vercel',
    monogram: 'VC',
    accentColor: '#55E6A5',
    role: 'Lead Frontend Engineer, DX',
    level: 'Lead',
    employmentType: 'Full-time',
    workMode: 'Remote',
    country: 'International',
    state: 'Remote',
    city: 'Global',
    location: 'Remote (Global)',
    salaryMin: 54,
    salaryMax: 65,
    minYearsExp: 4,
    channel: 'ATS Portal Bot — Lever',
    requiresVerification: true,
    verificationReason: 'CAPTCHA Check',
    postedLabel: '1d ago',
    postedDaysAgo: 1,
    recruiterName: 'Chris Park',
    recruiterEmail: 'cpark@vercel-careers.example',
    requiredSkills: ['TypeScript', 'React', 'Node.js', 'Cloud Computing', 'Technical Leadership'],
    preferredSkills: ['Next.js', 'Edge Compute', 'Tailwind CSS'],
    jdSummary:
      'Lead developer-experience observability and deployment dashboard surfaces powering modern web teams worldwide.',
    highlights: [
      'Direct collaboration with open-source tooling authors',
      'Strong overlap with your React, TypeScript & Azure cloud background',
      'Equity-heavy leadership package',
    ],
    screeningQuestions: [
      {
        question: 'How do you balance shipping velocity with platform reliability?',
        answer:
          'By codifying shared design-system primitives, strict type contracts, and automated p95 regression gates in CI.',
      },
    ],
  },
  {
    id: 'job-atlassian-principal-fe',
    company: 'Atlassian',
    monogram: 'AT',
    accentColor: '#4DA3FF',
    role: 'Senior / Lead Platform Engineer',
    level: 'Lead',
    employmentType: 'Full-time',
    workMode: 'Hybrid',
    country: 'India',
    state: 'Karnataka',
    city: 'Bengaluru',
    location: 'Bengaluru, India',
    salaryMin: 52,
    salaryMax: 62,
    minYearsExp: 4,
    channel: 'ATS Portal Bot — Workday',
    requiresVerification: true,
    verificationReason: 'Email OTP',
    postedLabel: '2d ago',
    postedDaysAgo: 2,
    recruiterName: 'Rohan Deshmukh',
    recruiterEmail: 'rohan.d@atlassian-talent.example',
    requiredSkills: ['React', 'TypeScript', 'System Design', 'GraphQL', 'Technical Leadership'],
    preferredSkills: ['Micro-frontends', 'Azure', 'CI/CD'],
    jdSummary:
      'Drive frontend platform standards, shared state graphs, and reliability metrics across Jira and Confluence cloud suites.',
    highlights: [
      'Team Anywhere policy with optional Bengaluru hub',
      'Clear progression track toward Principal Engineer',
      'Comprehensive healthcare and wellness benefits',
    ],
    screeningQuestions: [
      {
        question: 'Have you mentored engineers through architectural RFCs?',
        answer:
          'Yes, mentored interns at Microsoft and led quarterly RFC design reviews at Google for real-time workflow surfaces.',
      },
    ],
  },
  {
    id: 'job-notion-senior-editor',
    company: 'Notion',
    monogram: 'NT',
    accentColor: '#9275FF',
    role: 'Senior Product Engineer, Workspace',
    level: 'Senior',
    employmentType: 'Full-time',
    workMode: 'Hybrid',
    country: 'India',
    state: 'Telangana',
    city: 'Hyderabad',
    location: 'Hyderabad, India',
    salaryMin: 50,
    salaryMax: 60,
    minYearsExp: 3,
    channel: 'Direct Recruiter Email',
    requiresVerification: false,
    postedLabel: '2d ago',
    postedDaysAgo: 2,
    recruiterName: 'Hannah Sato',
    recruiterEmail: 'hannah@notion-recruiting.example',
    requiredSkills: ['TypeScript', 'React', 'Node.js', 'Performance Engineering'],
    preferredSkills: ['CRDT / Sync Engines', 'PostgreSQL', 'Accessibility'],
    jdSummary:
      'Reimagine collaborative databases, timeline views, and snappy cross-device workspace experiences.',
    highlights: [
      'Ownership over interactive timeline and database layouts',
      'Strong design-engineering partnership culture',
      'Annual home-office & learning allowance',
    ],
    screeningQuestions: [
      {
        question: 'Are you open to hybrid work in Hyderabad?',
        answer: 'Open to discussing hybrid flexibility alongside relocation support.',
      },
    ],
  },
  {
    id: 'job-figma-senior-systems',
    company: 'Figma',
    monogram: 'FG',
    accentColor: '#36E0D0',
    role: 'Senior Systems Engineer, Web',
    level: 'Senior',
    employmentType: 'Full-time',
    workMode: 'Onsite',
    country: 'India',
    state: 'Karnataka',
    city: 'Bengaluru',
    location: 'Bengaluru, India',
    salaryMin: 55,
    salaryMax: 64,
    minYearsExp: 4,
    channel: 'ATS Portal Bot — Greenhouse',
    requiresVerification: false,
    postedLabel: '5d ago',
    postedDaysAgo: 5,
    recruiterName: 'Priya Menon',
    recruiterEmail: 'pmenon@figma-jobs.example',
    requiredSkills: ['TypeScript', 'Performance Engineering', 'System Design', 'Distributed Systems'],
    preferredSkills: ['WebGL', 'Rust/WASM', 'React'],
    jdSummary:
      'Push browser rendering performance and collaborative UI systems to desktop-native responsiveness for designers and developers.',
    highlights: [
      'New flagship India engineering hub with founding-team visibility',
      'Deep systems + UI performance engineering scope',
      'Highly competitive equity package',
    ],
    screeningQuestions: [
      {
        question: 'What browser profiling tools do you rely on daily?',
        answer: 'Chrome DevTools Performance traces, React Profiler, memory heap snapshots, and compositor layer diagnostics.',
      },
    ],
  },
  {
    id: 'job-airbnb-mid-platform',
    company: 'Airbnb',
    monogram: 'AB',
    accentColor: '#F472B6',
    role: 'Software Engineer, Design Systems',
    level: 'Mid-Level',
    employmentType: 'Full-time',
    workMode: 'Remote',
    country: 'India',
    state: 'Remote',
    city: 'Remote',
    location: 'Remote (India)',
    salaryMin: 40,
    salaryMax: 49,
    minYearsExp: 2,
    channel: 'ATS Portal Bot — Lever',
    requiresVerification: false,
    postedLabel: '6d ago',
    postedDaysAgo: 6,
    recruiterName: 'Karan Verma',
    recruiterEmail: 'kverma@airbnb-careers.example',
    requiredSkills: ['React', 'TypeScript', 'Tailwind CSS', 'Accessibility'],
    preferredSkills: ['Design Tokens', 'Storybook', 'Node.js'],
    jdSummary:
      'Build accessible, high-consistency interface foundations across Airbnb host and guest web journeys.',
    highlights: [
      'Live-and-Work-Anywhere annual travel credit',
      'Rapid interview turnaround for experienced React engineers',
      'Strong design-system craftsmanship focus',
    ],
    screeningQuestions: [
      {
        question: 'Share an example of a shared component library you built.',
        answer:
          'At Apex Digital, built and maintained a shared UI kit used across four production applications.',
      },
    ],
  },
];

export const DEFAULT_APPLICATIONS: ApplicationRecord[] = [
  {
    id: 'app-stripe-pending',
    jobId: 'job-stripe-staff-ui',
    company: 'Stripe',
    monogram: 'ST',
    accentColor: '#9275FF',
    role: 'Staff Frontend Engineer, Dashboard',
    level: 'Staff',
    workMode: 'Remote',
    location: 'Remote (India / APAC)',
    salaryMin: 60,
    salaryMax: 72,
    matchScore: 94,
    channel: 'ATS Portal Bot — Greenhouse',
    approvalStatus: 'Pending review',
    stage: 'Applied',
    versionNumber: 1,
    approvedVersion: null,
    appliedAt: null,
    updatedAt: '2026-12-25',
    expiresInDays: 3,
    resumeVersion: 'Aarav_Stripe_v1',
    tailoredSummary:
      'Staff-ready frontend architect targeting Stripe’s financial dashboard charter with 4+ years building high-density real-time telemetry interfaces, TypeScript design systems, and p95 latency optimizations.',
    coverLetter:
      'Dear Stripe Dashboard Hiring Team,\n\nI’ve admired how Stripe turns intricate financial workflows into calm, instantaneous interfaces. At Google I currently lead real-time visualization surfaces—cutting p95 frame time by 42%—following enterprise cloud dashboard work at Microsoft.\n\nI would love to bring this blend of performance engineering and architectural clarity to the Dashboard team.\n\nBest regards,\nAarav Kulkarni',
    formResponses: [
      {
        question: 'Describe a complex frontend performance bottleneck you resolved.',
        answer:
          'At Google, I re-architected our real-time telemetry rendering pipeline with memoized geometry batching and frame-budget scheduling, cutting p95 interaction latency by 42%.',
      },
      {
        question: 'Notice period / earliest start?',
        answer: '30 days (negotiable to 21 days).',
      },
    ],
    emailSubject: 'Staff Frontend Engineer, Dashboard — Aarav Kulkarni',
    emailBody:
      'Hi Meera,\n\nExcited to share my tailored application for the Staff Frontend Engineer role on Stripe’s Dashboard team.\n\nBest,\nAarav Kulkarni',
    syncedToGraph: false,
  },
  {
    id: 'app-linear-approved',
    jobId: 'job-linear-staff-product',
    company: 'Linear',
    monogram: 'LN',
    accentColor: '#4DA3FF',
    role: 'Staff Product Engineer',
    level: 'Staff',
    workMode: 'Remote',
    location: 'Remote (Global Async)',
    salaryMin: 58,
    salaryMax: 70,
    matchScore: 91,
    channel: 'Direct Recruiter Email',
    approvalStatus: 'Approved',
    stage: 'Applied',
    versionNumber: 1,
    approvedVersion: 1,
    appliedAt: null,
    updatedAt: '2026-12-24',
    expiresInDays: 5,
    resumeVersion: 'Aarav_Linear_v1',
    tailoredSummary:
      'Product-obsessed TypeScript & React engineer focused on sub-50ms interaction budgets, keyboard-first workflows, and refined motion systems.',
    coverLetter:
      'Hi Sofia,\n\nLinear’s bar for speed and precision directly mirrors the engineering culture I build toward. My recent work pairs local-first state design with compositor-only 60fps interactions.\n\nLooking forward to connecting.\n\nBest,\nAarav Kulkarni',
    formResponses: [
      {
        question: 'Share a product craft detail you obsess over in UI engineering.',
        answer: 'Compositor-only 60fps easing, instant keyboard affordances, and optimistic local-first state sync.',
      },
    ],
    emailSubject: 'Staff Product Engineer — Aarav Kulkarni (ex-Microsoft, Google)',
    emailBody:
      'Hi Sofia,\n\nSharing my approved application package for Linear’s Staff Product Engineer role. Happy to send a brief demo walkthrough anytime.\n\nBest,\nAarav Kulkarni',
    syncedToGraph: false,
  },
  {
    id: 'app-seed-datadog',
    jobId: 'job-datadog-senior-viz',
    company: 'Datadog',
    monogram: 'DD',
    accentColor: '#36E0D0',
    role: 'Senior Engineer, Time-Series UI',
    level: 'Senior',
    workMode: 'Hybrid',
    location: 'Bengaluru, India',
    salaryMin: 56,
    salaryMax: 66,
    matchScore: 93,
    channel: 'Direct Recruiter Email',
    approvalStatus: 'Applied',
    stage: 'Interview',
    versionNumber: 2,
    approvedVersion: 2,
    appliedAt: '2026-12-18',
    updatedAt: '2026-12-23',
    resumeVersion: 'Aarav_Datadog_v2',
    tailoredSummary:
      'Senior visualization engineer with proven experience shipping real-time telemetry workspaces, SVG/Canvas charting engines, and Go-backed observability APIs.',
    coverLetter:
      'Hi Daniel,\n\nExcited about Datadog’s Time-Series UI expansion in Bengaluru. My work at Google centers on low-latency telemetry graphs and p95 frame-budget SLOs.\n\nBest,\nAarav Kulkarni',
    formResponses: [
      {
        question: 'Have you built high-frequency interactive SVG or Canvas charts?',
        answer: 'Yes — monotone-spline real-time SVG charts with rAF camera interpolation and live hover crosshairs.',
      },
    ],
    emailSubject: 'Senior Engineer, Time-Series UI — Aarav Kulkarni (ex-Microsoft, Google)',
    emailBody:
      'Hi Daniel,\n\nAttached is my role-tailored ATS resume for the Time-Series UI group in Bengaluru. Happy to connect this week.\n\nBest,\nAarav Kulkarni',
    syncedToGraph: false,
  },
  {
    id: 'app-vercel-discovered',
    jobId: 'job-vercel-lead-dx',
    company: 'Vercel',
    monogram: 'VC',
    accentColor: '#55E6A5',
    role: 'Lead Frontend Engineer, DX',
    level: 'Lead',
    workMode: 'Remote',
    location: 'Remote (Global)',
    salaryMin: 54,
    salaryMax: 65,
    matchScore: 88,
    channel: 'ATS Portal Bot — Lever',
    approvalStatus: 'Discovered',
    stage: 'Applied',
    versionNumber: 1,
    approvedVersion: null,
    appliedAt: null,
    updatedAt: '2026-12-24',
    expiresInDays: 7,
    resumeVersion: 'Aarav_Vercel_v1',
    tailoredSummary:
      'Frontend leader aligning React, TypeScript, and cloud observability skills to Vercel’s developer experience dashboards.',
    coverLetter:
      'Hi Chris,\n\nExcited to explore the Lead Frontend Engineer, DX opening at Vercel. I’ve led cloud dashboard architectures at Microsoft and real-time developer workflows at Google.\n\nBest,\nAarav',
    formResponses: [
      {
        question: 'How do you balance shipping velocity with platform reliability?',
        answer: 'Shared design-system primitives, strict type contracts, and automated p95 regression gates in CI.',
      },
    ],
    emailSubject: 'Lead Frontend Engineer, DX — Aarav Kulkarni',
    emailBody: 'Hi Chris,\n\nSharing my application for Vercel’s DX team.\n\nBest,\nAarav',
    syncedToGraph: false,
  },
  {
    id: 'app-notion-expired',
    jobId: 'job-notion-senior-editor',
    company: 'Notion',
    monogram: 'NT',
    accentColor: '#9275FF',
    role: 'Senior Product Engineer, Workspace',
    level: 'Senior',
    workMode: 'Hybrid',
    location: 'Hyderabad, India',
    salaryMin: 50,
    salaryMax: 60,
    matchScore: 86,
    channel: 'Direct Recruiter Email',
    approvalStatus: 'Rejected',
    stage: 'Applied',
    versionNumber: 1,
    approvedVersion: null,
    appliedAt: null,
    updatedAt: '2026-12-16',
    resumeVersion: 'Aarav_Notion_v1',
    tailoredSummary: 'Collaborative workspace engineer focused on databases and timeline interactions.',
    coverLetter: 'Hi Hannah,\n\nInterested in Notion’s Workspace engineering charter.\n\nBest,\nAarav',
    formResponses: [],
    emailSubject: 'Senior Product Engineer, Workspace — Aarav Kulkarni',
    emailBody: 'Hi Hannah,\n\nFollowing up on Notion’s Workspace engineering role.\n\nBest,\nAarav',
    syncedToGraph: false,
  },
];

export const DEFAULT_ACTIVITY: ActivityEvent[] = [
  {
    id: 'act-1',
    timestamp: '2 hours ago',
    title: 'Stripe package prepared',
    detail: '94% fit · waiting for your explicit approval before submission',
    category: 'approval',
  },
  {
    id: 'act-2',
    timestamp: 'Yesterday',
    title: 'Linear application approved',
    detail: 'Version v1 locked for Staff Product Engineer',
    category: 'approval',
  },
  {
    id: 'act-3',
    timestamp: '2 days ago',
    title: 'Datadog moved to Interview',
    detail: 'Technical round scheduled with Bengaluru visualization team',
    category: 'discovery',
  },
  {
    id: 'act-4',
    timestamp: 'Dec 18',
    title: 'Sample journey initialized',
    detail: 'Loaded illustrative milestones (StartLine → Apex → Microsoft → Google)',
    category: 'graph',
  },
];

export const DEFAULT_PORTFOLIO_PROJECTS: PortfolioProject[] = [
  {
    id: 'proj-telemetry',
    title: 'Real-Time Telemetry Canvas',
    company: 'Google',
    description:
      'High-frequency SVG & Canvas rendering workspace streaming live SLO metrics with zero dropped frames.',
    impact: 'Cut p95 frame time by 42%',
    tags: ['TypeScript', 'React', 'Performance'],
  },
  {
    id: 'proj-azure-dash',
    title: 'Enterprise Cloud Observability Suite',
    company: 'Microsoft',
    description:
      'Multi-region Azure monitoring dashboard powering global incident response and executive reporting.',
    impact: 'Adopted across 14 engineering orgs',
    tags: ['Azure', 'React', 'System Design'],
  },
  {
    id: 'proj-ui-kit',
    title: 'Apex Shared UI System',
    company: 'Apex Digital',
    description:
      'Accessible component library with automated visual snapshots shared across four production web applications.',
    impact: 'Reduced UI regressions by 38%',
    tags: ['Tailwind CSS', 'TypeScript', 'Storybook'],
  },
];

export const DEFAULT_NOTIFICATIONS: NotificationSettings = {
  schedule: 'daily',
  dailyAlerts: true,
  weeklySummary: true,
  monthlySummary: false,
  expiryAlerts: true,
  channels: {
    inApp: true,
    browserPush: false,
    email: true,
    whatsappConsent: false,
  },
};

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const SHORT_MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export function parseYearMonth(ym: string | null | undefined): { year: number; month: number } | null {
  if (!ym) return null;
  const match = /^(\d{4})-(\d{2})$/.exec(ym.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) return null;
  return { year, month };
}

export function getCurrentYearMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export function formatMonthYear(ym: string | null | undefined, short = false): string {
  const parsed = parseYearMonth(ym);
  if (!parsed) return 'Present';
  return `${(short ? SHORT_MONTHS : MONTH_NAMES)[parsed.month - 1]} ${parsed.year}`;
}

export function formatDateRange(m: CareerMilestone, short = false): string {
  const start = formatMonthYear(m.startDate, short);
  const end = m.isCurrent || !m.endDate ? 'Present' : formatMonthYear(m.endDate, short);
  return `${start} – ${end}`;
}

export function calculateDurationMonths(startDate: string, endDate: string | null, isCurrent: boolean): number {
  const start = parseYearMonth(startDate);
  const end = isCurrent || !endDate ? parseYearMonth(getCurrentYearMonth()) : parseYearMonth(endDate);
  if (!start || !end) return 1;
  return Math.max(1, (end.year - start.year) * 12 + (end.month - start.month) + 1);
}

export function formatDuration(months: number): string {
  if (months < 12) return `${months} ${months === 1 ? 'mo' : 'mos'}`;
  const y = Math.floor(months / 12);
  const r = months % 12;
  return r === 0 ? `${y} ${y === 1 ? 'yr' : 'yrs'}` : `${y} yr${y > 1 ? 's' : ''} ${r} mo${r > 1 ? 's' : ''}`;
}

const INR_TO_USD_FACTOR = 2.4;

export function formatSalary(valueInLpa: number | null, currency: CurrencyFormat = 'INR_LPA', compact = false): string {
  if (valueInLpa === null || Number.isNaN(valueInLpa)) return 'Undisclosed';
  if (currency === 'USD_K') {
    const usdK = Math.round(valueInLpa * INR_TO_USD_FACTOR);
    return compact ? `$${usdK}K` : `$${usdK}K/yr`;
  }
  const rounded = Number.isInteger(valueInLpa) ? valueInLpa.toString() : valueInLpa.toFixed(1).replace(/\.0$/, '');
  return compact ? `₹${rounded}L` : `₹${rounded} LPA`;
}

export function formatSalaryRange(minLpa: number, maxLpa: number, currency: CurrencyFormat = 'INR_LPA', compact = false): string {
  if (currency === 'USD_K') {
    return `$${Math.round(minLpa * INR_TO_USD_FACTOR)}–${Math.round(maxLpa * INR_TO_USD_FACTOR)}K`;
  }
  const fmt = (v: number) => (Number.isInteger(v) ? v : v.toFixed(1));
  return compact ? `₹${fmt(minLpa)}–${fmt(maxLpa)}L` : `₹${fmt(minLpa)}–${fmt(maxLpa)} LPA`;
}

export function computeMilestoneMetrics(milestones: CareerMilestone[]): ComputedMilestoneMetrics[] {
  return milestones.map((m, idx) => {
    const durationMonths = calculateDurationMonths(m.startDate, m.endDate, m.isCurrent);
    let prev: CareerMilestone | null = null;
    for (let j = idx - 1; j >= 0; j--) {
      if (milestones[j].employmentType !== 'Employment Break') {
        prev = milestones[j];
        break;
      }
    }
    const previousSalary = prev?.salary ?? null;
    let growthPercent: number | null = null;
    let absoluteDelta: number | null = null;
    if (
      m.employmentType !== 'Employment Break' &&
      m.salary !== null &&
      previousSalary !== null &&
      previousSalary > 0
    ) {
      absoluteDelta = Number((m.salary - previousSalary).toFixed(2));
      growthPercent = Math.round(((m.salary - previousSalary) / previousSalary) * 100);
    }
    return {
      index: idx,
      durationLabel: formatDuration(durationMonths),
      durationMonths,
      previousSalary,
      previousRole: prev?.role ?? null,
      previousCompany: prev?.company ?? null,
      growthPercent,
      absoluteDelta,
    };
  });
}

export function computeOverallStats(milestones: CareerMilestone[]) {
  const active = milestones.filter((m) => m.employmentType !== 'Employment Break');
  const withSalary = active.filter((m) => typeof m.salary === 'number' && m.salary > 0);
  const startSalary = withSalary[0]?.salary ?? null;
  const currentSalary = withSalary[withSalary.length - 1]?.salary ?? null;
  const totalGrowthPct =
    startSalary !== null && currentSalary !== null && startSalary > 0 && withSalary.length >= 2
      ? Math.round(((currentSalary - startSalary) / startSalary) * 100)
      : null;
  const totalMonths = milestones.reduce(
    (sum, m) => sum + calculateDurationMonths(m.startDate, m.endDate, m.isCurrent),
    0
  );
  const uniqueSkills = new Set<string>();
  milestones.forEach((m) => m.skills.forEach((s) => uniqueSkills.add(s.trim())));
  return {
    companyCount: active.length,
    totalMonths,
    totalDurationLabel: formatDuration(totalMonths),
    startSalary,
    currentSalary,
    totalGrowthPct,
    allSkills: Array.from(uniqueSkills),
  };
}

export function makeMonogram(name: string): string {
  const cleaned = name.trim().replace(/[^a-zA-Z0-9\s]/g, '');
  if (!cleaned) return 'CO';
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return cleaned.slice(0, 2).toUpperCase();
}

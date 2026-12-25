# CareerChoice

> *"Discover the right opportunity. Apply with confidence."*

CareerChoice is a standalone, responsive **Career Command Center Progressive Web App (PWA)** built with React, Vite, TypeScript, and Tailwind CSS. It runs locally out of the box with zero API keys required using `localStorage` persistence and illustrative preview data, while cleanly separating integration adapters for future backend services.

## Five Primary Destinations

1. **Home (`Command Center`)** — Current employment status, compact KPI tiles, interactive stock-market-inspired Career Journey Graph (starting from your first professional role/internship), pending approvals queue, recent discoveries, and recent activity feed.
2. **Discovery (`AI Job Finder`)** — Filterable job catalog supporting role keywords, experience level (including Fresher and Internship), India/International region filters, work mode, compensation range, match % threshold, freshness, and manual search trigger.
3. **Applications (`Approval Center`)** — Explicit 6-state approval workflow (`Discovered`, `Pending review`, `Approved`, `Applied`, `Rejected`, `Expired`). Applications use version-locked approval: editing an `Approved` application automatically revokes its approval and increments the version number. Marking an application as `Offer Accepted` syncs it onto the Career Journey Graph.
4. **My Career** — Consolidated studio containing **Resume Studio**, **Portfolio Builder**, **AI Advisor**, **Interview Prep**, **Job Compare**, **Salary Insights**, and **Analytics**.
5. **Settings & Profile** — Candidate profile, currency preference, configurable match scoring weights, discovery schedule, notification preferences (including browser push permission prompt), honest integration connection statuses, JSON export, sample data reset, and local data deletion.

## Quick Start (Local Preview)

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

### Scripts

- `npm run dev` — Start the Vite dev server on port 3000.
- `npm run build` — Build the production bundle into `dist/`.
- `npm run preview` — Preview the production build locally.
- `npm run lint` — Run TypeScript type checking (`tsc --noEmit`).
- `npm run clean` — Remove `dist/` build artifacts.

## Architecture

```text
public/
  manifest.json, sw.js, icon.svg, pwa-*.png, apple-touch-icon.png
src/
  types/career.ts                  # Strongly typed domain models
  data/sampleData.ts               # Illustrative local preview records & storage keys
  utils/matchScoring.ts            # Weighted eligibility & match scoring
  utils/resumeParser.ts            # Client-side resume parsing helpers
  store/useCareerStore.tsx         # Unified React state + localStorage persistence
  hooks/usePWAInstall.ts           # Install prompt & online status hooks
  components/
    home/HomeDashboardView.tsx
    graph/CareerJourneyGraph.tsx
    discover/JobDiscoveryView.tsx
    applications/ApprovalCenterView.tsx
    career/MyCareerView.tsx
    resume/ResumeStudioView.tsx
    settings/SettingsProfileView.tsx
    preflight/PreFlightApplyDrawer.tsx
    modals/ManageHistoryModal.tsx
    modals/ResumeImportModal.tsx
    shells/DesktopShell.tsx
    shells/MobileShell.tsx
    common/                        # Shared UI primitives & PWA install button
```

## Progressive Web App (PWA)

- Includes `public/manifest.json` (`"display": "standalone"`, theme `#070B14`), app icons (`192x192`, `512x512`, maskable, Apple touch icon), and `public/sw.js` registered in production builds for offline asset caching.

## Preview Mode vs. Production Integrations

In standalone preview mode, **no external accounts or third-party connectors are live**. Data is stored locally in your browser (`localStorage` keys prefixed with `cc_v3_`), and job listings in Discovery are illustrative preview records.

See `.env.example` for placeholder environment variables reserved for wiring real server-side adapters later:
- `GEMINI_API_KEY` — Server-side resume tailoring, parsing, and advisor calls
- `DATABASE_URL` / `GOOGLE_OAUTH_CLIENT_ID` — Persistent cloud database and user authentication
- `GREENHOUSE_API_KEY` / `LEVER_API_KEY` — External ATS job discovery connectors
- `GMAIL_CLIENT_ID` / `WHATSAPP_PROVIDER_TOKEN` — Outreach and notification delivery

Never commit real secrets or API keys into client-side bundles or version control.

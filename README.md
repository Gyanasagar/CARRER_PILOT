# CareerChoice

> *"Discover the right opportunity. Apply with confidence."*

CareerChoice is a standalone, responsive **Career Command Center Progressive Web App (PWA)** built with React, Vite, TypeScript, and Tailwind CSS. It runs locally out of the box with zero API keys required using `localStorage` persistence and illustrative preview data, while cleanly separating integration adapters for future backend services.

## Five Focused Destinations

1. **Home** — Compact Career Command Center showing your live engine status, interactive Career Journey Graph (auto-updated from your uploaded resume), top resume matches, and Apply Bot queue.
2. **Jobs** — Real live job finder backed by `/api/jobs/search` (Remotive & Arbeitnow public job boards), automatically scored against skills extracted from your uploaded resume, with clear `Live` vs `Preview` badges and official apply links.
3. **Apply Bot** — Preview tailored ATS resume summary, cover letter, and screening answers (with optional server-side Gemini AI tailoring via `/api/bot/tailor`). One button locks the exact version, downloads a clean single-column printable ATS resume file ready to upload, logs the application, and provides the direct employer portal link.
4. **Resume** — Upload a PDF/TXT resume, paste raw resume text, or edit skills and work history live (parsed via server-side Gemini `/api/resume/parse` when `GEMINI_API_KEY` is configured, with automatic local extraction fallback when unset).
5. **Settings** — Profile, salary currency, configurable match weights, honest real-time engine health check (`/api/health`), JSON export, sample restore, and local data deletion.

## Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

### Scripts

- `npm run dev` — Start the full-stack Express + Vite server (`tsx server.ts`) on port 3000.
- `npm run build` — Build frontend (`dist/`) and bundle backend (`dist/server.js`).
- `npm start` — Run the production server (`node dist/server.js`).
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

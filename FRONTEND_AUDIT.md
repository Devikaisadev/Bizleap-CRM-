# Frontend Audit — Phase 1

## 1. Existing Architecture Summary
- **Stack:** React 18, TypeScript (`strict` mode via `tsc -b`), Vite 6, Tailwind CSS 3, `lucide-react`.
- **Structure:**
  - `src/App.tsx`: Top-level state, hash routing, toast notifications, and page orchestration.
  - `src/components/`: `Layout.tsx`, `StatusBadge.tsx`, `ConfirmDialog.tsx`, `Toast.tsx`.
  - `src/pages/`: `DashboardPage.tsx`, `LeadsPage.tsx`, `LeadDetailPage.tsx`, `LeadFormPage.tsx`.
  - `src/services/`: `apiClient.ts` (HTTP wrapper), `leadService.ts` (CRUD + business rules + mock fallback).
  - `src/constants/`: `leadStyles.ts` (status color tokens).
  - `src/types/lead.ts` & `src/utils/leadHelpers.ts`: Shared TypeScript contracts and pure formatting/rule helpers.
  - `src/data/mockLeads.ts`: Local development seed dataset (`INITIAL_MOCK_LEADS`).

## 2. Issues Discovered & Resolved
1. **Branding & Mock UI Clutter:**
   - Replaced legacy `BizTask` branding with the official BizLeap logo (`public/bizleap-logo.png`), updated `index.html`, `package.json`, and `src/index.css`.
   - Removed frontend preview/demo banners, badges, and reset-demo controls from `Layout.tsx`, `App.tsx`, `DashboardPage.tsx`, `LeadDetailPage.tsx`, and `LeadFormPage.tsx`.
2. **Component Coupling to Mock Data:**
   - `StatusBadge.tsx` and `DashboardPage.tsx` previously imported `STATUS_STYLE_MAP` directly from `src/data/mockLeads.ts`. Extracted `STATUS_STYLE_MAP` to `src/constants/leadStyles.ts` so UI components have zero direct imports from `src/data/mockLeads.ts`.
   - Made `LeadActivity.isDemo` optional in `src/types/lead.ts` so real backend responses do not need to emit it.
3. **Opted-Out State Consistency Bug:**
   - Previously, `LeadDetailPage` and `LeadFormPage` allowed selecting a different status for an already opted-out lead, while `leadService.updateLead` silently forced the status back to `Opted Out` and `App.tsx` displayed a success toast for the requested status.
   - Fixed by locking status/consent controls in `LeadDetailPage` and `LeadFormPage` when `optedOut` is `true`, and enforcing an explicit error in `leadService.updateLead` unless `optedOut: false` is explicitly passed.
4. **Missing Error, Loading & Retry States:**
   - `LeadsPage.tsx` had no `.catch()` handler on `leadService.getLeads(filters)`, causing failed requests to render the empty state instead of an error state. Added error state + Retry button.
   - `App.tsx` and `DashboardPage.tsx` had no initial loading skeleton or load-failure recovery UI. Added `loadingLeads` and `loadError` with Retry support.
   - Added in-flight loading guards (`actionLoading`, `assignSubmitting`) to prevent duplicate submissions in `LeadDetailPage` and `LeadsPage`.
5. **Routing & Persistence:**
   - Added lightweight hash-based routing (`#/dashboard`, `#/leads`, `#/leads/new`, `#/leads/:id`, `#/leads/:id/edit`) with `hashchange` handling so page refreshes and browser Back/Forward navigation preserve the active view.
6. **HTTP Client Hardening (`apiClient.ts`):**
   - Added 15-second request timeout via `AbortController`, network error normalization into `ApiError`, and `204 No Content` response handling.
7. **Accessibility & Keyboard Navigation:**
   - Added `aria-sort` attributes to sortable table headers in `LeadsPage.tsx`.
   - Added `Escape` key dismissal to the mobile navigation drawer (`Layout.tsx`) and the Assign Owner modal (`LeadsPage.tsx`).
   - Added `role="alert"` to status error banners in `LeadDetailPage.tsx`.
8. **Repository Hygiene:**
   - Updated `.gitignore` and untracked `dist/`, `node_modules/`, and `tsconfig.tsbuildinfo` from the Git index.

## 3. Remaining Frontend Limitations
- **Hash Routing vs. History Router:** Uses `window.location.hash` rather than `react-router-dom` to avoid adding dependencies; works cleanly for SPA hosting without server rewrite rules, though query parameters are not yet serialized into the URL.
- **Dashboard Aggregation:** `leadService.getAllLeads()` currently fetches `/api/leads?page=1&pageSize=1000` when `VITE_USE_MOCK_API=false`. Once the backend provides a dedicated `GET /api/dashboard/metrics` endpoint, `DashboardPage` should consume that endpoint instead of loading up to 1,000 leads.
- **Authentication:** No login/session UI or `Authorization` header injection is implemented yet in `apiClient.ts` (intended for Phase 2 if auth is required).
- **Automated Tests:** The project does not yet include a unit/E2E test runner (e.g., Vitest or Playwright); verification in Phase 1 is via `tsc -b`, `vite build`, and live dev server checks.

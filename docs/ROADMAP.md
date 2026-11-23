# Kio Health — Prioritized Development Roadmap

> Adjusted based on the Phase 0 codebase audit. Critical correctness, security, and privacy defects are pulled into **Phase 1** ahead of UI polish so subsequent feature work builds on a reliable, tested foundation.

---

## Roadmap Overview

| Phase | Focus | Status |
|---|---|---|
| **Phase 0** | Repository audit, documentation, baseline checks & prioritization | **Completed** |
| **Phase 1** | Critical bug fixes, security hardening, data integrity & test harness | **Completed** |
| **Phase 2** | Design system, cross-device navigation, responsive foundations & Today dashboard | **Completed** |
| **Phase 3** | Camera-first Scan Food, AI photo analysis & review UX | **Next (Recommended)** |
| **Phase 4** | Smart food logging (Voice + Text AI, Search DB & Nutrition Label) | Pending |
| **Phase 5** | Diary history, meal editing & saved meal workflows | Pending |
| **Phase 6** | Water tracking, activity & workout experience | Pending |
| **Phase 7** | Daily reports, analytics trends, charts & body metrics | Pending |
| **Phase 8** | Onboarding, profile, settings, privacy, export & deletion | Pending |
| **Phase 9** | Comprehensive QA, accessibility, Firestore rules hardening, performance, PWA & release readiness | Pending |

---

## Phase 0: Repository Audit, Documentation & Baseline (Completed)
- **Objective**: Inspect every file in the repository, verify documented vs. actual behavior, run baseline build/typecheck/tests, and create actionable `docs/` documentation.
- **Status**: Complete. See `PROJECT_STATUS.md`, `PROJECT_ARCHITECTURE.md`, `UI_UX_AUDIT.md`, `TECHNICAL_AUDIT.md`, and `TESTING.md`.

---

## Phase 1: Critical Bug Fixes, Security Hardening, Data Integrity & Test Harness
- **Objective**: Fix severe correctness, privacy, security, and dependency defects discovered in Phase 0, and establish a real automated test runner (`vitest`) before modifying screens.
- **Exact Scope**:
  1. Fix `BmiCalculator` reversed arguments (`calculateBmi(weightKg, heightCm)`).
  2. Stop storing base64 photos (`photoUrl: photoSrc`) in Firestore `food_logs` to honor the Zero Image Retention policy and avoid Firestore's 1MB doc limit.
  3. Fix `server.ts` path traversal on `/src/assets/images/`, fix `modelUsed` reporting, add `AbortController` timeouts (including `/api/transcribe-voice`), validate audio size/MIME, fix `trust proxy` / rate-limit map eviction, verify Firebase ID tokens (or explicit demo/session guard) on AI routes, and fix `SettingsPrivacyScreen` calling `/api/usage` → `/api/service-usage`.
  4. Fix `App.tsx` data integrity bugs: remove `DEMO_WEIGHT_LOGS` fallback for real authenticated users, fix stale closure in `handleSaveProfileWeightAndHeight`, fix imperial `weightReported` unit corruption in `handleQuickLogWeight`, fix `onAuthStateChanged` dependency loop on `isDemoMode`, and preserve `dailySteps`/`activeMinutes`/`goalWeightKg` when saving targets in Settings.
  5. Fix `firestoreService.ts`: prevent uncaught throws inside `onSnapshot` error callbacks, chunk `purgeAllUserDataFromFirestore` batches at ≤450 ops, and add `updateSavedMealUsageInFirestore`.
  6. Fix `package.json` (`esbuild`/`vite` peer dependency conflict so clean `npm install` succeeds, fix `start` script for production Node execution) and add `vitest` with initial unit tests for BMI, Nepal time, nutrition totals, and server validation helpers.
- **Files Likely Affected**:
  - `package.json`, `server.ts`, `src/App.tsx`, `src/services/firestoreService.ts`, `src/components/common/BmiCalculator.tsx`, `src/components/screens/PhotoAnalysisReviewScreen.tsx`, `src/components/screens/SettingsPrivacyScreen.tsx`, `src/utils/nepalTime.ts`, `vitest.config.ts` (new), `src/tests/*.test.ts` (new).
- **Dependencies**: Phase 0.
- **Implementation Tasks**:
  - Resolve `esbuild` conflict in `package.json`; add `vitest` and `test` script.
  - Patch `server.ts` security, validation, timeouts, and sample-image allowlist.
  - Patch `App.tsx`, `firestoreService.ts`, `BmiCalculator.tsx`, `PhotoAnalysisReviewScreen.tsx`, and `SettingsPrivacyScreen.tsx`.
  - Write real unit tests covering every fixed bug.
- **Acceptance Criteria**:
  - Clean `npm install` succeeds without `--legacy-peer-deps`.
  - `BmiCalculator` computes `22.9` for 70 kg / 175 cm (not `357.1`).
  - Photo meal logs saved to Firestore contain no base64 image blobs (<10 KB).
  - Path traversal payloads like `/src/assets/images/../../.env` are rejected with HTTP 400.
  - Authenticated users with 0 weight logs see an empty state, never demo weights.
  - `SettingsPrivacyScreen` fetches live quota from `/api/service-usage` and saving targets preserves `dailySteps` and `goalWeightKg`.
  - `npm run lint`, `npm run build`, and `npm test` all pass.
- **Testing Requirements**: Unit tests for BMI, Atwater/nutrition math, Nepal time helpers, Firestore payload cleaning, and Express route validation/security tests.
- **Risks**: Adding auth checks to `/api/*` must still allow Demonstration Mode or gracefully explain sign-in requirement for live AI calls so demo mode doesn't unexpectedly break.

---

## Phase 2: Design System, Cross-Device Navigation, Responsive Foundations & Today Dashboard (Completed)
- **Status**: Completed & verified (2026-11-23). Unified WCAG AA `#0B8062` accent tokens, fixed `index.html` viewport pinch-zoom lock, added `env(safe-area-inset-bottom)` + `.pb-safe-nav`, added accessible native `<dialog>` `ConfirmDialog`, fixed desktop Settings and mobile Saved Meals reachability, added hash-history (`popstate`/`hashchange`) + SPA `document.title` sync (`src/utils/navigation.ts`), removed ~160 lines of dead photo modal code from `TodayDashboardScreen`, added `+250`/`+500` quick water controls and semantic `<button>` triggers, removed unused `motion` dependency, and added 6 unit tests in `src/tests/navigation.test.ts`.
- **Objective**: Deliver a cohesive, WCAG-compliant, mobile-first visual foundation with unbroken navigation on both mobile and desktop, and a clean, clutter-free Today dashboard.
- **Exact Scope**:
  1. Unify primary accent to WCAG AA `#0B8062` across all components; define `animate-fade-in` and shared spacing/container width tokens in `src/index.css`.
  2. Fix `index.html` viewport meta (remove `maximum-scale=1.0, user-scalable=no`) and add iOS `env(safe-area-inset-bottom)` support to `BottomNav.tsx`.
  3. Fix cross-device navigation parity:
     - `TopBar`: Account button opens `Settings` (never silently signs out); add clean Settings/Profile indicator.
     - Mobile: Make `Saved Meals` reachable from Today / Diary / Add Food, and keep Hydration & Activity 1-tap from Today.
     - Add lightweight URL hash / `popstate` history synchronization so mobile Back gesture works naturally.
  4. Refactor `TodayDashboardScreen`: remove 160 lines of dead duplicate photo modal, convert clickable `<div>` cards to semantic `<button>` elements, add `+250ml` & `+500ml` quick water buttons (unit-aware), replace `window.confirm()` with reusable confirm dialog or undo toast.
  5. Remove unused `motion` dependency (or justify & use consistently).
- **Files Likely Affected**:
  - `index.html`, `src/index.css`, `src/App.tsx`, `src/components/common/TopBar.tsx`, `src/components/common/BottomNav.tsx`, `src/components/common/DateNavigator.tsx`, `src/components/screens/TodayDashboardScreen.tsx`, `src/components/common/ConfirmDialog.tsx` (new).
- **Dependencies**: Phase 1.
- **Implementation Tasks**:
  - Audit and replace `#19B58A` text/button fills with `#0B8062` where white text is used.
  - Update `TopBar`, `BottomNav`, `DateNavigator`, and `App.tsx` history handling.
  - Clean up `TodayDashboardScreen` and replace browser `window.confirm`.
- **Acceptance Criteria**:
  - Desktop users can navigate to Settings and Profile Setup; clicking Account icon does not sign out.
  - Mobile users can reach every feature including Saved Meals.
  - Pinch-to-zoom works on mobile; BottomNav clears iOS home indicator.
  - All primary buttons pass WCAG AA contrast (≥4.5:1).
  - Zero dead photo modal code in `TodayDashboardScreen`.
- **Testing Requirements**: Responsive layout verification at 360px, 390px, 768px, 1280px; keyboard navigation & contrast checks; unit tests for navigation/history helper.
- **Risks**: Changing URL hash handling must preserve modal/unsaved-changes protection in `AddFoodScreen` and `MealReviewScreen`.

---

## Phase 3: Camera-First Scan Food, AI Photo Analysis & Meal Review UX
- **Objective**: Make taking a food photo and confirming an accurate meal log fast, reliable, honest, and seamless on mobile.
- **Exact Scope**:
  1. Bundle sample images via static ES imports (works in both dev and `dist/` production builds); remove server filesystem sample-reading hack.
  2. Upgrade `ScanFoodModal`: honest capture UI (optional live `getUserMedia` camera stream with instant native camera/gallery fallback), Escape/backdrop dismiss, crisp mobile ergonomics.
  3. Upgrade `imageOptimizer.ts`: use `URL.createObjectURL` + `revokeObjectURL` (or `createImageBitmap`) to avoid mobile Safari OOM on large camera photos, and handle HEIC decoding failure gracefully with clear messaging.
  4. Refine `PhotoAnalysisReviewScreen`:
     - Preserve user-selected `mealType` (only apply AI suggestion if user didn't pick one).
     - Make meal title and date editable before saving.
     - Wire "Retake Photo" to reopen `ScanFoodModal` directly.
     - Scale micronutrients proportionally on quantity/gram edits.
     - Clamp oil-adjusted fat/calories at ≥0 and align oil calorie factor (`40.5 kcal / 4.5g` per tsp) with backend prompt.
     - Display all 9 returned micronutrients when present; replace opaque `"Balanced"` Habit Score label with transparent macro/fiber summary.
     - Enforce server-side Atwater consistency check/normalization in `server.ts`.
- **Files Likely Affected**:
  - `src/components/common/ScanFoodModal.tsx`, `src/components/screens/PhotoAnalysisReviewScreen.tsx`, `src/utils/imageOptimizer.ts`, `src/utils/nutritionCalculations.ts`, `server.ts`, `src/App.tsx`.
- **Dependencies**: Phases 1–2.
- **Acceptance Criteria**:
  - End-to-end camera/gallery/sample scan works in production `vite build` output.
  - User-selected meal type is never overwritten by AI; title and date can be edited before saving.
  - Adjusting serving size or grams scales macros AND micronutrients consistently; negative fat is impossible.
  - Retake opens camera modal directly.
- **Testing Requirements**: Unit tests for item scaling (macros + micros), oil clamping, Atwater validation, and image optimizer error handling; manual mobile camera flow test.
- **Risks**: Mobile browsers vary on `getUserMedia` permissions inside PWAs/iframes; native `<input type="file" capture="environment">` must remain a zero-friction fallback.

---

## Phase 4: Smart Food Logging (Voice + Text AI, Search DB & Nutrition Label)
- **Objective**: Simplify manual/voice/text meal logging on mobile and actually connect AI nutrition calculation with reliable offline fallback.
- **Exact Scope**:
  1. Simplify `AddFoodScreen` mobile tab bar from 5 cramped tabs to 3–4 clean modes: merge Voice + Text into a unified **Describe / Speak** tab, keep **Search DB** and **Label**, and trigger the unified `ScanFoodModal` for **Photo**.
  2. Wire `calculateMealWithStrongAi` (`/api/calculate-nutrition-ai`) into the Describe/Speak flow with a clear badge indicating whether AI or Verified Local Offline DB was used.
  3. Fix `parseNaturalLanguageMeal` bugs: fix `with ghee` delimiter collision, deduct carbs when `sugar-free` is applied to Chiya, and prevent `calculateMealTotals` from turning unknown micronutrients into `0`.
  4. Fix `VoiceMealInput`: wrap `FileReader.onloadend` async fetch in `try/catch` so spinner never hangs, pass selected language to `/api/transcribe-voice`, stop recording cleanly before converting, and hide internal `"Live" / "Gemini AI"` engine jargon.
  5. Fix `Search DB` (`handleAddFromDb` copies scaled micronutrients; live calorie preview reflects custom grams) and `Nutrition Label` (add missing Brand input, prevent negative inputs).
- **Files Likely Affected**:
  - `src/components/screens/AddFoodScreen.tsx`, `src/components/common/VoiceMealInput.tsx`, `src/utils/nutritionCalculations.ts`, `server.ts`.
- **Dependencies**: Phases 1–3.
- **Acceptance Criteria**:
  - Text/voice entry uses `/api/calculate-nutrition-ai` when online and gracefully falls back offline with a visible indicator.
  - Searching and adding a DB food preserves micronutrients and accurately previews custom grams.
  - Voice transcription failure always recovers from loading state with an actionable error.
  - No cramped 5-column tab overflow on 360px screens.
- **Testing Requirements**: Unit tests for `parseNaturalLanguageMeal` edge cases (`with ghee`, `without sugar`, measured grams, unknown items), `calculateMealTotals` micronutrient preservation, and `AddFoodScreen` flows.
- **Risks**: Ensuring AI latency (2–6s) feels responsive with clear loading states and instant offline fallback when network drops.

---

## Phase 5: Diary History, Meal Editing & Saved Meal Workflows
- **Objective**: Make historical diary browsing genuinely useful, fix meal editing defects, and make Saved Meals effortless on mobile.
- **Exact Scope**:
  1. Upgrade `DiaryHistoryScreen`: add search input (by meal title or food item), meal-type filter chips, Day vs. Multi-Day History view toggle, and pass the clicked `mealType` when tapping "Log breakfast/lunch/dinner/snack".
  2. Fix `MealReviewScreen`: pass edited meal state (not stale prop) to "Save as Quick Template", add editable Notes field, prevent saving 0-item meals, scale micronutrients on edits, simplify CTA copy.
  3. Upgrade `SavedMealsScreen`: surface on mobile (via Diary/Add Food quick access), add search & edit template capability, add delete confirmation, and persist `frequencyUsed` + `lastUsedAt` increments to Firestore.
- **Files Likely Affected**:
  - `src/components/screens/DiaryHistoryScreen.tsx`, `src/components/screens/MealReviewScreen.tsx`, `src/components/screens/SavedMealsScreen.tsx`, `src/services/firestoreService.ts`, `src/App.tsx`.
- **Dependencies**: Phases 1–2.
- **Acceptance Criteria**:
  - Users can search and filter historical meals across dates.
  - Saving an edited meal as a template persists the edited title, items, and macros.
  - Logging a saved meal increments `frequencyUsed` in Firestore.
- **Testing Requirements**: Unit tests for diary search/filter helpers, meal edit total recalculations, and saved meal usage updates.
- **Risks**: Unbounded meal history filtering must stay fast as logs grow (memoized filtering).

---

## Phase 6: Hydration, Activity & Workout Experience
- **Objective**: Make daily water and movement logging accurate (Nepal Time + clean unit handling), complete, and maintainable.
- **Exact Scope**:
  1. `WaterTrackerScreen`: use Nepal Time (`nepalTime.ts`) for all default and quick-add timestamps (including Today dashboard quick-add), sort logs chronologically, show inline validation errors on target modal, add undo/confirmation on delete, support user preferred unit (Metric ml/L vs Imperial fl oz).
  2. `ActivityWorkoutScreen`: expose all 10 `WorkoutType` options cleanly, convert set weights/distances (or handle explicitly) when toggling `kg`/`lbs` or `km`/`miles`, preserve exercises when switching between compatible types, add delete confirmation, and split the 1,031-line component into focused subcomponents (`WorkoutForm`, `WorkoutHistoryList`, `ProgressiveOverloadPanel`).
  3. Deduplicate unit conversion helpers (`bmiCalculations.ts` vs `progressiveOverload.ts` → single `src/utils/units.ts`).
- **Files Likely Affected**:
  - `src/components/screens/WaterTrackerScreen.tsx`, `src/components/screens/ActivityWorkoutScreen.tsx`, `src/utils/nepalTime.ts`, `src/utils/progressiveOverload.ts`, `src/utils/bmiCalculations.ts`, `src/utils/units.ts` (new), `src/App.tsx`.
- **Dependencies**: Phases 1–2.
- **Acceptance Criteria**:
  - Water entries logged from Today or Water Tracker record accurate user-timezone `HH:mm` times and render in chronological order.
  - All 10 workout types can be created, edited, and displayed.
  - Switching `kg`/`lbs` never corrupts stored `weightKg` values.
- **Testing Requirements**: Unit tests for unit conversion consolidation, Nepal Time clock formatting, progressive overload comparisons, and workout payload serialization.
- **Risks**: Refactoring `ActivityWorkoutScreen` must preserve backward compatibility with existing Firestore `activity_logs` documents.

---

## Phase 7: Daily Reports, Analytics Trends, Charts & Body Metrics
- **Objective**: Ensure every chart, trend, BMI metric, and daily summary is mathematically honest, clear on small screens, and free of duplicated widgets.
- **Exact Scope**:
  1. `DailyReportScreen`: add proper `'empty'` completeness state (0 meals & 0 water), render Carbs and Fat alongside Energy/Protein/Fiber/Hydration, add date stepping, and use `profile.timezone` instead of hardcoded `NEPAL_TIMEZONE`.
  2. `WeightBmiLineChart`: fix Goal Progress math (handle direction toward/away from goal honestly; remove hardcoded `84%` and `"Good Pace"`), fix X-axis date formatting (`MMM d` in 30-day mode vs weekday in 7-day mode), sync `units` with `userUnits` prop, show a clear empty/single-point state when fewer than 2 logs exist.
  3. `SummariesScreen`: unify the 7d/30d period selector with the chart (remove competing selectors), stop fabricating `175cm / 70kg / 68kg` defaults when user hasn't entered body metrics, use `profile.timezone`.
  4. `BmiCalculator`: fix South Asian healthy weight range (`18.5–22.9` instead of always `18.5–24.9`), align visual gradient stops with actual cutoffs, and consolidate full calculator to Reports while keeping Profile & Settings lightweight.
- **Files Likely Affected**:
  - `src/components/screens/DailyReportScreen.tsx`, `src/components/screens/SummariesScreen.tsx`, `src/components/common/WeightBmiLineChart.tsx`, `src/components/common/BmiCalculator.tsx`, `src/utils/bmiCalculations.ts`, `src/utils/nepalTime.ts`.
- **Dependencies**: Phases 1–2.
- **Acceptance Criteria**:
  - Moving away from goal weight never shows positive progress or "Good Pace".
  - Switching BMI standard to South Asian updates both classification and healthy target weight corridor (`18.5–22.9`).
  - 30-day weight chart X-axis displays readable dates without overlapping on 360px screens.
  - Daily Report distinguishes Empty, Provisional, and Complete days and shows all macros.
- **Testing Requirements**: Unit tests for goal progress math, WHO vs South Asian healthy weight corridors, and Daily Report completeness states.
- **Risks**: Existing users with legacy `weight_logs` lacking `bmi` must compute BMI dynamically from current `profile.heightCm`.

---

## Phase 8: Onboarding, Profile, Settings, Privacy, Export & Data Deletion
- **Objective**: Deliver trustworthy privacy controls, accurate profile/target management, complete data export, and a smooth first-time user experience.
- **Exact Scope**:
  1. First-time onboarding: when a newly signed-in user has no profile in Firestore, guide them through a concise, skippable `ProfileSetupScreen` instead of silently saving hardcoded defaults (`age: 25, Nepal`).
  2. Fix `ProfileSetupScreen`: fix Imperial height (ft/in) and weight (lbs) conversion to canonical `heightCm`/`weightKg`; add Health Goals editor; remove redundant embedded `BmiCalculator`.
  3. Upgrade `SettingsPrivacyScreen`:
     - Add Daily Steps and Goal Weight targets alongside calorie/macro/water targets.
     - Wire `validateHealthTargetSafety` Under-18 Safety Guard warning (`< 1800 kcal`).
     - Fix AI privacy copy (accurate model names, zero-storage verification) and live `/api/service-usage` display.
     - Upgrade JSON export to `Blob` + `URL.createObjectURL` containing ALL collections (`profile`, `targets`, `meals`, `waterLogs`, `workouts`, `savedMeals`, `weightLogs`) with Nepal Time filename.
     - Harden Delete All Data flow (require typed confirmation or 2-step confirm, reset local state cleanly, offer Sign Out after purge).
     - Decide & cleanly implement Theme preference (either working Light/Dark toggle using CSS tokens or clean removal of unused `.dark` claims).
- **Files Likely Affected**:
  - `src/components/screens/ProfileSetupScreen.tsx`, `src/components/screens/SettingsPrivacyScreen.tsx`, `src/App.tsx`, `src/services/firestoreService.ts`, `src/utils/nutritionCalculations.ts`.
- **Dependencies**: Phases 1, 2, 7.
- **Acceptance Criteria**:
  - New Google accounts see onboarding; existing accounts skip directly to Today.
  - Imperial height/weight saved in Profile round-trip accurately to metric storage.
  - Under-18 users attempting calorie targets `< 1800 kcal` see the safety guard.
  - Exported JSON file includes all 7 user data sets and downloads reliably on mobile & desktop.
- **Testing Requirements**: Unit tests for imperial/metric profile conversion, Under-18 safety validation, and export payload completeness.
- **Risks**: Purging Firestore data must handle offline/partial failure cleanly and report exact status to the user.

---

## Phase 9: Comprehensive QA, Accessibility, Security, Performance, PWA & Release Readiness
- **Objective**: Harden the entire stack for production deployment, offline resilience, maintainability, and WCAG/PWA quality.
- **Exact Scope**:
  1. **Firestore Security Rules** (via `firestore-rules-author` subagent): add field allowlists (`hasOnly`), string length limits, numeric range validation, remove unused `daily_summaries` or add full validation, and test with Firebase Rules Emulator / unit tests.
  2. **Offline Persistence**: enable `initializeFirestore` with `persistentLocalCache` + `persistentMultipleTabManager` so offline entries genuinely survive reloads and sync upon reconnection.
  3. **Codebase Maintainability & Performance**:
     - Decompose `src/App.tsx` (1,017 lines) into domain hooks/context (`useAuth`, `useUserData`, `useToast`, `useNavigation`).
     - Bound Firestore `onSnapshot` queries (e.g., recent 90 days default + on-demand older history load).
     - Enable TypeScript `"strict": true` in `tsconfig.json` and fix strict-mode issues.
     - Scope `suppressHmrPlugin` to dev-only (`apply: 'serve'`) and remove duplicated inline script from `index.html`.
     - Add security headers (`helmet` or explicit headers) and route-specific body size limits in `server.ts`.
  4. **Accessibility & PWA Verification**: keyboard/focus-trap audit on all modals, ARIA audit, Lighthouse PWA/Performance/Accessibility check, production build & `npm start` smoke test.
- **Files Likely Affected**:
  - `firestore.rules`, `src/firebase.ts`, `src/App.tsx`, `src/hooks/*` (new), `tsconfig.json`, `vite.config.ts`, `index.html`, `server.ts`.
- **Dependencies**: Phases 1–8.
- **Acceptance Criteria**:
  - `tsc --noEmit` passes with `"strict": true`.
  - Production `npm run build && NODE_ENV=production npm start` serves app, PWA manifest, service worker, and API cleanly with zero console errors.
  - Offline edits survive reload and sync when back online.
  - All automated unit/integration/security tests pass.
- **Testing Requirements**: Full test suite (`npm test`), Firestore rules test suite, production server smoke test, mobile/desktop manual QA matrix.
- **Risks**: Enabling `strict: true` and bounding Firestore queries may surface subtle legacy document shapes; handle optional fields defensively.

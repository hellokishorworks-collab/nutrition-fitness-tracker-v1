# Kio Health — Verified Project Status

> **Audit Date**: 2026-11-23 | **Last Updated**: 2026-11-23 (Complete Product, UX/UI & Design System Redesign Complete) | **Phase**: Full UX/UI Redesign (Stages 1–6) Verified
> **Dedicated Nutrition Accuracy Audit**: See [NUTRITION_ACCURACY_AUDIT.md](./NUTRITION_ACCURACY_AUDIT.md) for deep quantitative findings on food recognition, portion scaling, cooking oil math, Atwater consistency, AI grounding, and UI uncertainty indicators.

---

## 1. Executive Summary

Kio Health is a functional prototype with a strong South Asian nutrition foundation (48-item verified food catalog, Gemini photo vision pipeline, Nepal Time defaults, Google Auth + Firestore sync, PWA manifest/service worker). However, direct code inspection revealed **critical correctness, privacy, security, and navigation defects** that contradict existing documentation and must be resolved before production release.

---

## 2. Documented vs. Actual Feature Verification

| Feature / Area | Status | Verified Reality vs. Prior Documentation |
|---|---|---|
| Google Sign-In & Demo Mode (`AuthWelcomeScreen`) | **Working** | Popup sign-in with duplicate-request guard and one-click Demo Mode work as documented. |
| First-Time Onboarding (`ProfileSetupScreen`) | **Partial / Broken** | Never shown to new users on first login (hardcoded defaults saved silently). Imperial height/weight inputs corrupt stored metric values; no Health Goals editor. |
| Today Dashboard (`TodayDashboardScreen`) | **Working (Refined in Phase 2)** | Dead ~160-line photo modal removed; semantic `<button>` rows/cards, `+250`/`+500` ml quick water pills, 1-tap `Saved` meals button, native `<dialog>` delete confirmation, and safe-area padding (`pb-safe-nav`) implemented. |
| Camera Scan & AI Photo Analysis (`ScanFoodModal`, `PhotoAnalysisReviewScreen`) | **Partial / Privacy Bug** | End-to-end photo analysis works in dev, **but** saves raw base64 images into Firestore `food_logs` (violates Zero Image Retention & risks 1MB doc limit). Sample photo paths break in production builds. AI overwrites user-chosen `mealType`. |
| Voice Food Logging (`VoiceMealInput`, `/api/transcribe-voice`) | **Partial / Buggy** | Web Speech API + Gemini Audio transcription exist, but async transcription error leaves spinner stuck forever; language isn't forwarded to server; UI exposes internal engine toggles. |
| AI Text Nutrition Logging (`/api/calculate-nutrition-ai`) | **Unwired / Dead Code** | Backend endpoint & `calculateMealWithStrongAi()` exist, **but `AddFoodScreen` never calls them** — Text & Voice tabs only run local regex `parseNaturalLanguageMeal()`. |
| Food Database Search & Nutrition Label (`AddFoodScreen`) | **Partial / Bugs** | 48-item South Asian DB searches well, but adding DB foods drops all micronutrients; gram preview ignores custom grams; Nutrition Label form is missing the Brand input. |
| Meal Review & Editing (`MealReviewScreen`) | **Partial / Bugs** | In-place quantity/gram editing works, but "Save as Template" saves the unedited original meal, Notes cannot be edited, 0-item meals can be saved, and edits don't scale micronutrients. |
| Diary History (`DiaryHistoryScreen`) | **Incomplete** | No search bar, no meal-type filter, and no multi-day history view (contrary to docs); duplicates Today's single-day list; "Log {meal}" drops `mealType`. |
| Saved Meals (`SavedMealsScreen`) | **Reachable Cross-Device (Phase 2)** | Now reachable on mobile from both `TodayDashboardScreen` (`Saved` quick button) and `DiaryHistoryScreen` (`Saved` header button). Search/edit/delete confirmation queued for Phase 5. |
| Water Tracker (`WaterTrackerScreen`) | **Working (minor bugs)** | Multi-unit logging, presets, edit/delete, and target modal work, but timestamps use browser local time instead of Nepal Time, logs aren't sorted, and delete lacks undo/confirmation. |
| Activity & Workouts (`ActivityWorkoutScreen`) | **Partial / Bugs** | Daily log, history, and progressive overload work well, **but** UI exposes only 4 of 10 documented workout types, and toggling `kg`/`lbs` or `km`/`miles` relabels numbers without converting. |
| Daily Report (`DailyReportScreen`) | **Partial** | Works for logged days, but lacks an `'empty'` state, omits Carbs & Fat from the grid, and hardcodes Nepal timezone. |
| Summaries, Weight Chart & BMI (`SummariesScreen`, `WeightBmiLineChart`, `BmiCalculator`) | **Broken** | **`BmiCalculator` passes `(heightCm, weightKg)` backwards → outputs ~357 BMI!** Real authenticated users get fake `DEMO_WEIGHT_LOGS` injected when weight history is empty. Chart goal-progress math is broken (hardcodes "Good Pace" / 84%). |
| Settings, Privacy, Export & Delete (`SettingsPrivacyScreen`) | **Broken on Desktop / Bugs** | **Unreachable on desktop** (`TopBar` user icon signs out instead of opening Settings!). Calls nonexistent `/api/usage` (instead of `/api/service-usage`). Saving targets wipes `dailySteps` & `goalWeightKg`. Under-18 guard (`validateHealthTargetSafety`) and Dark Mode toggle are completely unwired. JSON export omits `savedMeals` & `weightLogs`. |
| Firestore Persistence & Security (`firestoreService.ts`, `firestore.rules`) | **Partial / Risks** | Owner-only UID isolation is enforced, but actual paths are `profile/info` and `targets/current` (not `main`); `daily_summaries` is unused; purge fails above 500 docs; no persistent offline cache configured. |
| Express Backend (`server.ts`) | **Working (Security Risks)** | Serves Vite/dist + Gemini proxy, but `/api/*` has no authentication, `/api/analyze-food-photo` has a **path traversal vulnerability**, rate-limit IP is spoofable via `X-Forwarded-For`, and `modelUsed` is hardcoded. |

---

## 3. Top Critical Bugs & Risks (Prioritized)

| Severity | Issue | Location | Status |
|---|---|---|---|
| **P0 — Security** | Path traversal in sample image loader (`/src/assets/images/../../...`) | `server.ts` | **Fixed (Phase 1)** — explicit allowlist (`resolveAllowedSampleImage`) |
| **P0 — Security** | Cross-origin POST protection, security headers, non-spoofable IP rate limiting, route-scoped body limits, audio MIME/size/timeout validation | `server.ts` | **Hardened (Phase 1)** (Firebase ID token auth deferred to Phase 9 if server credentials added) |
| **P0 — Correctness** | `BmiCalculator` swapped `heightCm` and `weightKg` → displayed `357.1` BMI | `src/components/common/BmiCalculator.tsx` | **Fixed (Phase 1)** — corrected to `(weightKg, heightCm)` & removed double-log |
| **P0 — Privacy / Data** | Full base64 food photos saved to Firestore `food_logs` (`photoUrl: photoSrc`) | `src/components/screens/PhotoAnalysisReviewScreen.tsx` | **Fixed (Phase 1)** — removed raw base64 persistence; clamped oil fat/kcal ≥ 0 |
| **P0 — Data Integrity** | Authenticated users with no weight logs silently received fake `DEMO_WEIGHT_LOGS` | `src/App.tsx` | **Fixed (Phase 1)** — real users receive `[]`, never demo weights |
| **P0 — Data Loss** | Saving targets in Settings wiped `dailySteps`, `activeMinutes`, and `goalWeightKg` | `src/components/screens/SettingsPrivacyScreen.tsx` | **Fixed (Phase 1)** — spreads `...targets` & syncs form state on prop updates |
| **P0 — Data Corruption** | Stale closure in `handleSaveProfileWeightAndHeight`, imperial `weightReported` bug, duplicate same-day weight logs, `onAuthStateChanged` loop, >500-doc purge limit, `onSnapshot` uncaught throw | `src/App.tsx`, `src/services/firestoreService.ts` | **Fixed (Phase 1)** (`ProfileSetupScreen` imperial inputs queued for Phase 8) |
| **P1 — Navigation** | Desktop has no path to Settings/Profile (`TopBar` Profile icon signs user out!); Mobile has no path to Saved Meals | `src/components/common/TopBar.tsx`, `src/components/common/BottomNav.tsx` | **Fixed (Phase 2)** — Desktop `TopBar` opens Settings, mobile Today & Diary expose `Saved`, URL hash + `popstate` history and SPA titles wired |
| **P1 — Production Build** | Clean `npm install` peer conflict (`esbuild` vs `vite@8`) & `start` script | `package.json` | **Fixed (Phase 1)** (sample photo Vite ES imports queued for Phase 3) |
| **P1 — Broken Feature** | `SettingsPrivacyScreen` fetched `/api/usage` instead of `/api/service-usage` | `SettingsPrivacyScreen.tsx` | **Fixed (Phase 1)** (`AddFoodScreen` AI wiring queued for Phase 4) |

---

## 4. Latest Build, Typecheck & Test Results (Complete Redesign — 2026-11-23)

Environment: macOS, Node `v24.19.0`, npm `11.17.0`.

| Check | Command | Result | Notes |
|---|---|---|---|
| Clean Install | `npm install --save-dev vitest --no-audit --no-fund` | **PASS** | Resolved `esbuild` conflict; removed unused `motion` dependency |
| TypeScript Check | `npm run lint` (`tsc --noEmit`) | **PASS** (0 errors) | Clean across all source, server, and test files |
| Unit & API Tests | `npm test` (`vitest run`) | **PASS** (9 files, 52/52 tests) | Covers South Asian `18.5–22.9` corridor & directional weight progress (`bmiCalculations.test.ts`), timezone `HH:mm` clock & `getPastDates` (`nepalTime.test.ts`), theme resolution, bundled sample meals, navigation hash sync, 79-item catalog Atwater/bounds, portion/modifier regressions, micronutrient scaling, Firestore helpers, and Express API security & AI DB grounding |
| Production Build | `npm run build` (`vite build`) | **PASS** (285ms) | Sample `.jpg` images bundled cleanly into `dist/assets/`; PWA precache 17 entries; zero raw-hex dark-mode overrides needed |
| Legacy Scripts | `tsx src/tests/phase3Verification.ts` & `phase5Verification.ts` | **PASS** (44/44 in P5) | Phase 3 catalog verified at 79 items; micronutrient rounding clean (`Iron: 5.4mg`) |

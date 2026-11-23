# Kio Health — Testing Baseline & Strategy

> Verified testing setup, baseline command outputs, identified coverage gaps, and the test pyramid required across Phases 1–9.

---

## 1. Current Test Setup

**Vitest (`v5.1.1`)** is now configured (`vitest.config.ts`, `npm test` / `npm run test:watch`) alongside the legacy verification scripts:

| File | What It Tests | Status |
|---|---|---|
| `src/tests/bmiCalculations.test.ts` | Metric & imperial BMI, WHO vs. South Asian cutoffs, healthy weight corridors, unit round-trips (6 tests) | **PASS (6/6)** |
| `src/tests/nutritionCalculations.test.ts` | `calculateMealTotals` macro & micronutrient rounding, catalog search (English/Devanagari/category), NL parser, Under-18 safety guard (4 tests) | **PASS (4/4)** |
| `src/tests/nepalTime.test.ts` | `Asia/Kathmandu` date formatting, month/year/leap-year date shifts, 7-day surrounding strip (3 tests) | **PASS (3/3)** |
| `src/tests/firestoreService.test.ts` | `cleanForFirestore` recursive undefined stripping, `chunkArray` batching below Firestore 500-op limit (2 tests) | **PASS (2/2)** |
| `src/tests/server.test.ts` | Real Express API routes (`createApiApp` with mocked Gemini client): security headers, `/api/health`, `/api/service-usage`, cross-origin `403`, path traversal `400`, image/audio MIME validation, fallback `modelUsed`, negative macro clamping, rate limiting (`429`), timeout (`504`) (8 tests) | **PASS (8/8)** |
| `src/tests/phase3Verification.ts` | Legacy food DB & NL parsing verification script | **PASS** |
| `src/tests/phase4Verification.ts` | Legacy script (local mock helpers only — superseded by `server.test.ts`) | **PASS (legacy)** |
| `src/tests/phase5Verification.ts` | Legacy water/workout/overload verification script (44 assertions) | **PASS (44/44)** |

---

## 2. Latest Verification Commands & Results (Phase 1 — 2026-11-23)

```bash
# 1. Clean Dependency Install (esbuild conflict fixed)
npm install --save-dev vitest --no-audit --no-fund
# RESULT: PASS (exit 0 without --legacy-peer-deps)

# 2. TypeScript Typecheck
npm run lint                      # runs: tsc --noEmit
# RESULT: PASS (exit 0, 0 errors)

# 3. Vitest Unit & API Test Suite
npm test                          # runs: vitest run
# RESULT: PASS (5 test files, 23/23 tests passed in 369ms)

# 4. Production Build
npm run build                     # runs: vite build
# RESULT: PASS (exit 0, 292ms)

# 5. Legacy Verification Scripts
./node_modules/.bin/tsx src/tests/phase3Verification.ts   # PASS (Iron: 5.4mg cleanly rounded)
./node_modules/.bin/tsx src/tests/phase5Verification.ts   # PASS (44/44 assertions)
```

---

## 3. Critical Coverage Gaps

Zero automated tests currently exist for:
1. **`src/utils/bmiCalculations.ts` & `BmiCalculator.tsx`** — allowed the swapped-arguments `357.1` BMI bug to ship undetected.
2. **`src/utils/nepalTime.ts`** — timezone boundary behavior around midnight `+05:45`, `shiftDate`, `formatDisplayDate`.
3. **`server.ts` Express API routes** — request validation, MIME checks, path traversal rejection, rate limiting, timeout handling, Atwater math reconciliation, `/api/service-usage`.
4. **`src/services/firestoreService.ts` & `firestore.rules`** — `cleanForFirestore`, owner-only isolation, schema bounds, >500-doc chunked purge.
5. **React UI components & flows** — navigation reachability (desktop Settings, mobile Saved Meals), meal/water/workout CRUD, target preservation, imperial/metric form conversion, voice error recovery.
6. **PWA & Production build smoke tests** — verifying built assets (sample images, manifest, SW) load with HTTP 200 under `NODE_ENV=production`.

---

## 4. Required Testing Strategy (Phases 1–9)

### Layer 1: Unit Tests (Vitest — introduced in Phase 1)
- Add `vitest` (`npm test` / `npm run test:watch`) and migrate/expand verification logic into structured `*.test.ts` suites:
  - `nutritionCalculations.test.ts`: Atwater math, NL parser edge cases (`with ghee`, `without sugar`, measured grams, unknown items), micronutrient rounding/preservation, Under-18 safety validation.
  - `bmiCalculations.test.ts`: Metric & imperial BMI, WHO vs. South Asian classifications and healthy weight corridors.
  - `nepalTime.test.ts`: `Asia/Kathmandu` date formatting, `HH:mm` clock helper, date shifting across month/year boundaries.
  - `units.test.ts` & `progressiveOverload.test.ts`: Consolidated unit conversions and overload calculations.
  - `firestoreService.test.ts`: `cleanForFirestore` stripping nested `undefined`, chunked batching logic.

### Layer 2: Backend API & Security Integration Tests (Phase 1+)
- Extract Express app creation / validation helpers from `server.ts` so routes can be tested directly without hitting live Gemini (mocking `@google/genai` client):
  - Reject path traversal inputs and invalid MIME/oversized payloads (`400`/`413`).
  - Enforce authentication & rate limiting (`401`/`429`).
  - Verify `modelUsed` reflects actual fallback model, timeouts return `504`, and `/api/service-usage` matches client contract.

### Layer 3: Component & Critical Flow Tests (React Testing Library — Phases 2–8)
- Render key screens in `jsdom` to lock in bug fixes:
  - `BmiCalculator`: displays `22.9` for 70 kg / 175 cm and updates healthy corridor for South Asian standard.
  - `PhotoAnalysisReviewScreen`: preserves `mealType`, prevents negative oil-adjusted fat, strips base64 `photoUrl` before calling `onConfirmMeal`.
  - `SettingsPrivacyScreen`: preserves `dailySteps` & `goalWeightKg` on target save; renders Under-18 warning below 1800 kcal; exports all 7 data collections.
  - `TopBar` & `BottomNav`: Settings reachable on desktop; Saved Meals reachable on mobile.

### Layer 4: Firestore Rules & Release Verification (Phase 9)
- Firestore Security Rules unit tests via `@firebase/rules-unit-testing` against local Firestore Emulator (cross-user deny, field allowlists, numeric range enforcement).
- Production smoke checklist before release:
  1. `npm ci` / clean `npm install` passes with zero peer conflicts.
  2. `npm run lint && npm test && npm run build` all pass cleanly.
  3. `NODE_ENV=production` server starts and serves `/`, `/manifest.webmanifest`, `/sw.js`, `/api/health`, `/api/service-usage`, and bundled images with zero 404s or console errors.
  4. Mobile viewport QA (`360×800`, `390×844` iOS Safari, `1280×800` desktop) covering camera scan, text/voice log, diary, water, workout, reports, export, and offline reload.

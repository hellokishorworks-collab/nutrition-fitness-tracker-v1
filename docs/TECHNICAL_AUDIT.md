# Kio Health — Technical Audit

> Deep technical findings across security, privacy, data integrity, backend API, Firebase/Firestore, PWA/offline behavior, Nepal Time, performance, accessibility, and build/deployment readiness.
>
> **Phase 1 Resolution Note (2026-11-23)**: Path traversal (`server.ts`), same-origin POST checks, security headers, route-scoped JSON limits, rate-limit eviction & non-spoofable IP extraction, audio MIME/size/timeout validation, accurate `modelUsed`, base64-in-Firestore removal (`PhotoAnalysisReviewScreen.tsx`), swapped BMI arguments (`BmiCalculator.tsx`), `DEMO_WEIGHT_LOGS` injection & stale closure / imperial weight bugs (`App.tsx`), chunked purge & non-throwing `onSnapshot` errors (`firestoreService.ts`), `/api/service-usage` & target preservation (`SettingsPrivacyScreen.tsx`), micronutrient rounding (`nutritionCalculations.ts`), and `package.json` `esbuild` conflict have been **resolved and verified by automated tests** in Phase 1. Remaining items below are scheduled across Phases 2–9.

> **Nutrition Accuracy Deep Dive (2026-11-23)**: A dedicated quantitative audit of food recognition, portion estimation, Nepali/South Asian food database quality, Atwater/cooking-oil math, AI output validation, and uncertainty indicators is documented in [NUTRITION_ACCURACY_AUDIT.md](./NUTRITION_ACCURACY_AUDIT.md).

---

## 1. Security Audit

### 1.1 Backend API (`server.ts`)
1. **Path Traversal Vulnerability (Critical — `server.ts:505-516`)**:
   - `/api/analyze-food-photo` checks `image.startsWith('/src/assets/images/') || image.startsWith('src/assets/images/')` and passes it directly to `path.resolve(__dirname, ...)` and `fs.readFileSync(cleanPath)` without verifying the resolved path remains inside the images directory. A payload like `/src/assets/images/../../../.env` reads arbitrary local files.
   - **Fix**: Remove server-side file loading completely (bundle sample images via Vite static assets or restrict against an explicit filename allowlist).
2. **Unauthenticated AI Proxy Endpoints (High — `server.ts:271, 352, 475`)**:
   - `/api/transcribe-voice`, `/api/calculate-nutrition-ai`, and `/api/analyze-food-photo` accept anonymous requests with no Firebase Auth ID token verification, allowing unrestricted abuse of `GEMINI_API_KEY`.
3. **Spoofable Rate Limiting & Unbounded Map Growth (High — `server.ts:161-205`)**:
   - `clientIp` trusts `req.headers['x-forwarded-for']` directly without Express `trust proxy` configuration; any client can forge a fresh IP per request to bypass the 20 req/15min limit.
   - `rateLimitMap` never evicts expired entries, causing gradual memory growth in long-running server instances.
4. **Global 30MB Body Parser & Missing Security Headers (Medium — `server.ts:187-188`)**:
   - `express.json({ limit: '30mb' })` applies to all routes (including tiny text/GET routes). No security headers (`X-Content-Type-Options`, `X-Frame-Options`/CSP, `Referrer-Policy`) are set.
5. **Firebase Config in Repo (`firebase-applet-config.json`)**:
   - Firebase Web API keys are intentionally public client identifiers, so committing `firebase-applet-config.json` is normal for Firebase Web SDK apps, **provided** API key HTTP referrer restrictions and strict `firestore.rules` are enforced.

### 1.2 Firestore Security Rules (`firestore.rules`)
- **Strength**: Default-deny root (`allow read, write: if false`) + strict UID owner scoping (`request.auth.uid == userId`) across all subcollections.
- **Weaknesses**:
  - **No field allowlists (`hasOnly`) or document size/string-length bounds**: Clients can write arbitrary extra fields or multi-hundred-KB payloads (e.g., base64 images!) into any owned document.
  - **Weak type/range checks**: `totalCalories is number` allows negative numbers or `1e12`; `amountMl`, `durationMinutes`, and `weightKg` lack positive/max bounds; `profile` only checks optional `email`/`displayName` types; `daily_summaries` only checks `userId`.
  - **Unused collection**: `daily_summaries` is permitted in rules and purged on delete, but never read or written by the application.
  - **Note**: Any future edits to `firestore.rules` should be authored and audited with dedicated rules testing (and the `firestore-rules-author` workflow).

---

## 2. Privacy, Data Export & Deletion Audit

1. **Zero Image Retention Policy Violated (Critical — `PhotoAnalysisReviewScreen.tsx:249`)**:
   - Both the UI (`SettingsPrivacyScreen.tsx:338`) and documentation claim photos are ephemeral (0s retention). However, `PhotoAnalysisReviewScreen.tsx` sets `photoUrl: photoSrc` (a 200KB–1.2MB base64 JPEG data URL) on `MealEntry`, which `addFoodLogToFirestore()` writes permanently into Firestore `food_logs`!
   - This breaks the privacy guarantee, bloats every `onSnapshot` sync, breaks data export links, and can exceed Firestore's 1MB document limit (causing silent save failures).
2. **Incomplete & Fragile Data Export (`SettingsPrivacyScreen.tsx:138-168`)**:
   - Export JSON omits `savedMeals` and `weightLogs`.
   - Uses `data:text/json;charset=utf-8,` + `encodeURIComponent(...)` instead of `new Blob(...)` + `URL.createObjectURL()`, which hits browser URL length limits on larger histories.
   - Uses UTC date (`new Date().toISOString().slice(0, 10)`) instead of Nepal Time for the backup filename.
3. **Account Purge Scalability & Post-Purge State Bug (`firestoreService.ts:375-390`, `App.tsx:640-657`)**:
   - `purgeAllUserDataFromFirestore` commits a single `writeBatch(db)` per collection, which **fails if any collection exceeds 500 documents** (Firestore batch limit).
   - After deleting all data in Firestore, `App.tsx` does not reset `profile`/`targets` or sign out, and the active `subscribeWeightLogs` listener immediately re-injects `DEMO_WEIGHT_LOGS` into the empty state!

---

## 3. Data Integrity & Nutrition Calculation Audit

| Defect | Location | Impact |
|---|---|---|
| **Swapped BMI arguments** | `BmiCalculator.tsx:86` | Calls `calculateBmi(heightCm, weightKg)` instead of `(weightKg, heightCm)` → computes ~`357.1` BMI for a 70 kg / 175 cm person. |
| **Fake demo weights injected for real users** | `App.tsx:251` | `liveWeights.length > 0 ? liveWeights : DEMO_WEIGHT_LOGS` shows fabricated weight history to real authenticated users. |
| **Stale closure overwrites `heightCm`** | `App.tsx:612-628` | `handleSaveProfileWeightAndHeight` saves new `heightCm`, then immediately calls `handleQuickLogWeight`, which reads stale `profile` state and overwrites Firestore `profile/info` with the old `heightCm` and computes BMI with the old height. |
| **Duplicate weight docs & imperial corruption** | `App.tsx:562-593` | `handleQuickLogWeight` labels `weightKg` as `'lbs'` for imperial users (`weightReported: weightKg, weightUnit: 'lbs'`), and creates a new doc ID (`wl_${Date.now()}`) per edit instead of upserting same-day logs. |
| **Imperial profile corruption** | `ProfileSetupScreen.tsx:64-65, 253-276` | Switches input labels to inches/lbs without converting values to `heightCm`/`weightKg` on save. |
| **Targets save wipes fields** | `SettingsPrivacyScreen.tsx:120-128` | Constructs `UserTargets` without spreading `...targets`, erasing `dailySteps`, `activeMinutes`, and `goalWeightKg`. |
| **Dead `with ghee` & broken Atwater math in NL parser** | `nutritionCalculations.ts:942, 1041-1064` | Splits on `with` before checking `segment.includes('with ghee')`; `sugar-free` Chiya reduces calories without reducing carbs; `with ghee` double-counts `+8%` + `fatDelta*9`. |
| **Missing micronutrient scaling & copying** | `AddFoodScreen.tsx:157, 244`; `PhotoAnalysisReviewScreen.tsx:149, 177`; `MealReviewScreen.tsx:89, 114` | Adding Search DB items drops `micros`; editing quantity/grams never scales `micronutrients`; `calculateMealTotals` initializes unknown micros to `0` and leaves raw floating-point artifacts (`5.3999999999999995mg`). |
| **Negative fat possible on oil adjustment** | `PhotoAnalysisReviewScreen.tsx:123-130` | Subtracting `-1 tsp` oil from a low-fat meal can yield negative `fat`; uses `45 kcal / 5g` vs server prompt's `40.5 kcal / 4.5g`. |
| **No server-side Atwater enforcement** | `server.ts:426-454, 631-659` | System prompt demands ≤3% Atwater match, but server never validates or reconciles Gemini's returned numbers. |
| **Saved meal usage not persisted** | `App.tsx:403-410` | `frequencyUsed` and `lastUsedAt` only increment in Demo Mode, never in Firestore. |
| **Workout unit toggle corruption** | `ActivityWorkoutScreen.tsx:546, 576-584` | Toggling `kg`/`lbs` or `km`/`miles` relabels existing values without converting them. |
| **Under-18 Safety Guard unwired** | `nutritionCalculations.ts:1139` | `validateHealthTargetSafety()` is exported and documented, but never imported or called anywhere. |

---

## 4. Backend API Reliability & Error Handling (`server.ts`)

1. **Wrong endpoint called by client**: `SettingsPrivacyScreen.tsx:90` calls `GET /api/usage`, while `server.ts:200` serves `GET /api/service-usage`.
2. **Dead AI endpoint**: `/api/calculate-nutrition-ai` is never called because `calculateMealWithStrongAi()` is never imported in `AddFoodScreen.tsx`.
3. **Hardcoded `modelUsed`**: Both AI endpoints always return `modelUsed: 'gemini-4-argon'` (`server.ts:466, 674`) even when the primary model fails and `gemini-3.8-flash` handles the fallback.
4. **Timeout & Resource Leaks**:
   - `Promise.race([apiPromise, timeoutPromise])` does not clear `setTimeout` on completion and does not cancel the in-flight Gemini SDK request on timeout.
   - `/api/analyze-food-photo` uses `timeoutMs = 28000` while the 504 error text says `after 25 seconds`.
   - `/api/transcribe-voice` has **no timeout**, **no audio size limit** (beyond Express's 30MB global limit), **no audio MIME allowlist**, and no `429` handling.
5. **Inconsistent Upload Limits**:
   - `imageOptimizer.ts`: 50MB raw input.
   - `AddFoodScreen.tsx`: 15MB raw input.
   - `server.ts` `/api/analyze-food-photo`: 25MB base64 (~18MB binary).
   - `server.ts` `/api/service-usage`: reports `maxUploadBytes: 4MB`.
6. **Unhandled Async Rejection in Client Voice Upload**: `VoiceMealInput.tsx:294-319` runs an `async` `FileReader.onloadend` callback without an internal `try/catch`, leaving `isTranscribingServer` stuck `true` if `/api/transcribe-voice` returns an error.

---

## 5. Firebase, PWA & Offline Functionality Audit

1. **Offline Persistence Gap (`src/firebase.ts:10`)**:
   - Uses `getFirestore(app, firebaseConfig.firestoreDatabaseId)` without `initializeFirestore(..., { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) })`.
   - Unsynced writes made while offline are lost on page reload (memory cache only), contradicting the offline banner (`"Session entries will sync when reconnected"`).
2. **Uncaught Throws Inside `onSnapshot` Error Handlers (`firestoreService.ts:121, 176, 233, 289, 334`)**:
   - Calls `handleFirestoreError()` (which `throw`s) inside async snapshot error callbacks, producing unhandled exceptions.
3. **Auth Observer Dependency Loop (`App.tsx:208`)**:
   - `useEffect(..., [isDemoMode])` re-attaches `onAuthStateChanged` whenever `isDemoMode` toggles.
4. **Unbounded Real-Time Collection Listeners (`firestoreService.ts`)**:
   - All 5 `onSnapshot` subscriptions download entire collections without date-range `where(...)` or `limit(...)`, degrading read cost and startup memory over months of daily tracking.
5. **PWA Configuration (`vite.config.ts`, `src/main.tsx`)**:
   - Service worker (`dist/sw.js`), `manifest.webmanifest`, maskable & apple-touch icons generate cleanly.
   - `devOptions.enabled: true` registers a dev SW alongside disabled HMR.
   - `PWAInstallButton.tsx:56` re-attaches `beforeinstallprompt` listener every time `showIOSGuide` toggles (putting `[showIOSGuide]` in the same `useEffect` risks missing events).

---

## 6. Nepal Time (`Asia/Kathmandu`) Audit

- `src/utils/nepalTime.ts` properly computes `YYYY-MM-DD` in `Asia/Kathmandu` via `Intl.DateTimeFormat('en-CA', { timeZone })`.
- **Gaps Found**:
  1. `App.tsx:766` and `WaterTrackerScreen.tsx:35, 75` record water `time` (`HH:mm`) using browser local timezone (`new Date().getHours()` / `toLocaleTimeString()`), not Nepal Time / `profile.timezone`.
  2. `formatDisplayDate()` (`nepalTime.ts:42-43`) computes `yesterdayObj` as dead code and never outputs `"Yesterday"` or `"Tomorrow"`.
  3. `getSurroundingDates()` ignores any user-configured `timezone` argument and uses browser-local `new Date(y, m - 1, d)` for weekday formatting.
  4. `DailyReportScreen.tsx` and `SummariesScreen.tsx` hardcode `NEPAL_TIMEZONE` instead of reading `profile.timezone`.
  5. `SettingsPrivacyScreen.tsx:159` uses UTC date for the export filename.

---

## 7. Performance, Accessibility, Code Quality & Build Readiness

### Performance
- **Monolithic 1.1 MB JS bundle** (`dist/assets/index-GxbfkqKw.js`, `309.29 kB` gzip) with zero route/screen `React.lazy()` code splitting.
- **Unused dependency**: `motion` (`^12.23.24`) is in `dependencies` but never imported anywhere.
- **Image Optimizer Memory Risk (`imageOptimizer.ts:123`)**: Uses `FileReader.readAsDataURL()` on up to 50MB mobile camera photos (creating ~67MB base64 strings in JS heap before canvas decode) instead of `URL.createObjectURL()`, risking iOS Safari tab crashes. Also advertises HEIC/HEIF support even though non-Safari browsers cannot decode HEIC in `<img>`.

### Accessibility (WCAG 2.1 AA)
- `index.html:58`: `maximum-scale=1.0, user-scalable=no` blocks pinch-to-zoom (fails WCAG 1.4.4).
- `#19B58A` with white text (~2.6:1 contrast) fails WCAG AA across 6+ screens.
- Non-semantic clickable `<div>` elements in `TodayDashboardScreen`, `DiaryHistoryScreen`, `AddFoodScreen`, `MealReviewScreen`, `ActivityWorkoutScreen` lack keyboard activation and button roles.
- Modals (`ScanFoodModal`, `WaterTrackerScreen` edit/target modals, `PhotoAnalysisReviewScreen` add-picker) lack focus trapping, Escape handlers (in some), and `aria-labelledby`.

### Code Quality & Maintainability
- Large monolithic components: `src/App.tsx` (1,017 lines), `AddFoodScreen.tsx` (1,068 lines), `ActivityWorkoutScreen.tsx` (1,031 lines), `server.ts` (723 lines).
- Duplicated helpers: `kgToLbs`/`lbsToKg` duplicated between `bmiCalculations.ts` and `progressiveOverload.ts`.
- Dead code: `TodayDashboardScreen` duplicate photo modal (~160 lines), `calculateMealWithStrongAi` (unused), `validateHealthTargetSafety` (unused), `calculateBmiImperial` (unused), `labelBrand` (no input), `MealReviewScreen` `notes` (no input), `DailyReportScreen` `totalCarbs`/`totalFat` (unused).

### Build & Deployment Readiness
- **Clean `npm install` fails** with `ERESOLVE` due to `devDependencies.esbuild: "^0.25.0"` conflicting with `vite@8.3.8`.
- **Broken production sample images**: `/src/assets/images/*.jpg` paths are never copied into `dist/` by Vite.
- **Duplicate HMR monkeypatch in production**: `suppressHmrPlugin` script is hardcoded in `index.html` **and** re-injected by `vite.config.ts` into `dist/index.html` (`14` matches of `HmrWebSocket` in prod HTML).
- **`package.json` metadata & start script**: `"name": "react-example"`, `"version": "0.0.0"`, and `"start": "node server.ts"` (works on Node 24 via native TS stripping, fails on Node 20 LTS).

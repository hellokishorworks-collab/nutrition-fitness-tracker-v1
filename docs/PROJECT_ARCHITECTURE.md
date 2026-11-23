# Kio Health — Project Architecture (Verified Against Code)

> Verified directly against the repository codebase on 2026-11-23. Discrepancies between prior documentation and actual implementation are explicitly called out.

---

## 1. High-Level System Overview

Kio Health (`Aahar & Vyayam`) is a single-page React 19 Progressive Web Application served by a single Node.js + Express server (`server.ts`) that also acts as the server-side proxy to the Google Gemini API (`@google/genai`). Persistent user data is stored directly from the browser in Cloud Firestore using Firebase Web SDK v13 with Google Sign-In authentication.

```mermaid
flowchart LR
  subgraph Client["Browser / Mobile PWA (React 19 + Vite 8 + Tailwind v4)"]
    UI["13 Screens + 8 Common Components"]
    State["App.tsx Centralized State"]
    Utils["Local Utils (Nutrition DB, BMI, Nepal Time, Image Optimizer, Overload)"]
    FBClient["Firebase Web SDK (Auth + Firestore)"]
  end

  subgraph Server["Express Server (server.ts, Port 3000)"]
    API["REST Proxy (/api/*)"]
    Static["Vite Middleware (dev) / dist/ Static (prod)"]
  end

  subgraph External["Managed Cloud Services"]
    Gemini["Google Gemini API (@google/genai)"]
    Auth["Firebase Auth (Google OAuth Popup)"]
    Firestore["Cloud Firestore (Named DB)"]
  end

  UI --> State
  State --> Utils
  State --> FBClient
  FBClient <--> Auth
  FBClient <-->|onSnapshot + CRUD| Firestore
  UI -->|POST photo / audio| API
  API --> Gemini
```

---

## 2. Tech Stack & Runtime Configuration

| Layer | Actual Implementation | Key Files |
|---|---|---|
| Frontend Core | React `19.0.1`, TypeScript `~7.0.2` (non-strict), Vite `8.3.0` | `package.json`, `tsconfig.json`, `vite.config.ts`, `src/main.tsx` |
| Styling | Tailwind CSS v4 (`@tailwindcss/vite`), Plus Jakarta Sans + Noto Sans Devanagari + JetBrains Mono | `src/index.css`, `index.html` |
| Icons & Motion | `lucide-react` `^0.546.0` (used across app); `motion` `^12.23.24` (installed in `package.json`, **unused** in source) | `package.json` |
| PWA | `vite-plugin-pwa` `^2.0.0` (Workbox `cacheId: 'kio-health-v2'`, `autoUpdate`, precache up to 5MB, Google Fonts `CacheFirst`) | `vite.config.ts`, `src/main.tsx`, `public/*` |
| Backend Runtime | Express `4.21.2` executed via `tsx server.ts` (`npm run dev`), listens on `PORT \|\| 3000` | `server.ts` |
| AI SDK | `@google/genai` `^2.4.0` initialized server-side with `process.env.GEMINI_API_KEY` | `server.ts` |
| Auth & Database | Firebase Web SDK `^13.0.0`, Google OAuth popup, named Firestore DB `ai-studio-aaharvyayamperso-3987168c-ebe2-472d-9d76-4ae33ca48701` | `src/firebase.ts`, `firebase-applet-config.json`, `firestore.rules` |

---

## 3. Frontend Architecture & State Flow

### 3.1 Routing & Orchestration (`src/App.tsx`)
There is **no URL router** (no React Router or History API integration). Navigation is managed entirely via local React state in `src/App.tsx` (1,017 lines):

- `currentTab`: `'today' | 'diary' | 'add_food' | 'photo_review' | 'meal_review' | 'water_activity' | 'daily_report' | 'reports' | 'saved_meals' | 'settings' | 'profile_setup'`
- `selectedDate`: `YYYY-MM-DD` string initialized via `getTodayDateString(NEPAL_TIMEZONE)`
- Global modal state: `isScanModalOpen` (`ScanFoodModal`)
- Sub-tab & return-path state: `waterActivitySubTab`, `activeReviewMeal`, `reviewReturnTab`, `photoReviewSrc`, `addFoodMealType`, `addFoodDefaultTab`

### 3.2 Data Ownership & Sync Model
All domain arrays (`meals`, `waterLogs`, `workouts`, `savedMeals`, `weightLogs`), `profile`, and `targets` live at the root of `src/App.tsx` and are prop-drilled into screens:

- **Authenticated Mode**: `onAuthStateChanged` fetches `profile` and `targets` once, creating default documents if missing. A second `useEffect` attaches 5 real-time `onSnapshot` listeners (`food_logs`, `water_logs`, `activity_logs`, `saved_meals`, `weight_logs`) with **no query limits or date-range bounds** (entire collections are loaded into memory).
- **Demonstration Mode**: Triggered from `AuthWelcomeScreen`, loads static fixtures from `src/data/initialDemoData.ts` into local React state (in-memory only; lost on reload).

### 3.3 Component & Screen Dependency Map

| Directory | Files | Role |
|---|---|---|
| `src/components/common/` | `TopBar.tsx`, `BottomNav.tsx`, `DateNavigator.tsx`, `PWAInstallButton.tsx`, `ScanFoodModal.tsx`, `VoiceMealInput.tsx`, `BmiCalculator.tsx`, `WeightBmiLineChart.tsx` | Shared navigation chrome, camera/voice capture widgets, BMI & weight trend visualizations |
| `src/components/screens/` | `AuthWelcomeScreen.tsx`, `ProfileSetupScreen.tsx`, `TodayDashboardScreen.tsx`, `AddFoodScreen.tsx`, `PhotoAnalysisReviewScreen.tsx`, `MealReviewScreen.tsx`, `DiaryHistoryScreen.tsx`, `WaterTrackerScreen.tsx`, `ActivityWorkoutScreen.tsx`, `DailyReportScreen.tsx`, `SummariesScreen.tsx`, `SavedMealsScreen.tsx`, `SettingsPrivacyScreen.tsx` | All 13 application screens orchestrated by `App.tsx` |
| `src/services/` | `firestoreService.ts` | Firestore CRUD, `cleanForFirestore` undefined-stripper, `onSnapshot` subscriptions, account purge |
| `src/utils/` | `nutritionCalculations.ts`, `nepalTime.ts`, `bmiCalculations.ts`, `imageOptimizer.ts`, `progressiveOverload.ts` | Verified 48-item South Asian food DB, offline NL meal parser, timezone helpers, BMI math, 2-pass canvas image compression, unit conversions, strength overload analyzer |
| `src/types/` | `index.ts` | TypeScript interfaces for `UserProfile`, `UserTargets`, `MealEntry`, `FoodItem`, `Micronutrients`, `WaterLog`, `WorkoutEntry`, `SavedMealTemplate`, `WeightLog`, `DailyReportData` |
| `src/config/` | `brand.ts` | Brand metadata constants (`Kio`, `Kio Health`, version `2.0.0`) |

---

## 4. Backend API & AI Integration (`server.ts`)

All API routes are defined inline inside `startServer()` in `server.ts` with a global `30mb` JSON/urlencoded body limit and an in-memory per-IP rate limiter (`20` AI requests per `15` minutes).

| Endpoint | Method | Actual Caller(s) in Client | Models Configured | Key Behavior |
|---|---|---|---|---|
| `/api/health` | `GET` | None (diagnostic) | — | Returns `{ status: 'ok', service, hasApiKey }` |
| `/api/service-usage` | `GET` | **None** (`SettingsPrivacyScreen` mistakenly calls `/api/usage`) | — | Returns rate-limit quota, zero-storage metadata, cost controls |
| `/api/transcribe-voice` | `POST` | `VoiceMealInput.tsx` | `gemini-3.5-transcribe` → `gemini-3.8-flash` | Accepts base64 audio data URL, strips `;codecs=*`, returns `{ success, text }` |
| `/api/calculate-nutrition-ai` | `POST` | **None** (`calculateMealWithStrongAi` in `nutritionCalculations.ts` is never called) | `gemini-4-argon` → `gemini-3.8-flash` | Structured JSON nutrition breakdown (`temperature: 0.1`, 25s timeout) |
| `/api/analyze-food-photo` | `POST` | `PhotoAnalysisReviewScreen.tsx` | `gemini-4-argon` → `gemini-3.8-flash` | Multimodal structured food breakdown (`temperature: 0.1`, 28s timeout, MIME whitelist, 25MB base64 cap) |

### Food Logging Data Flow (Actual)
1. **Camera / Gallery Scan**: `ScanFoodModal` (or `AddFoodScreen` Photo tab) compresses the image client-side via `optimizeFoodImage()` (`1280px` max edge, JPEG `0.82`, 2nd pass `0.65` if >1.2MB) → passes base64 data URL to `PhotoAnalysisReviewScreen` → `POST /api/analyze-food-photo` → user adjusts portions/grams/oil client-side → `handleSaveMeal()` writes to `food_logs` (currently including `photoUrl: photoSrc`, see Technical Audit).
2. **Voice Logging**: `VoiceMealInput` uses browser Web Speech API (`en-US`/`ne-NP`) or falls back to `MediaRecorder` / audio file upload → `POST /api/transcribe-voice` → passes transcript to `AddFoodScreen.handleParseText()`.
3. **Text Logging**: `AddFoodScreen.handleParseText()` currently calls **only** the local regex/keyword parser `parseNaturalLanguageMeal()` (does **not** invoke `/api/calculate-nutrition-ai`).
4. **Database Search & Nutrition Label**: `AddFoodScreen` adds items directly from `COMMON_FOOD_DATABASE` (48 South Asian & staple items) or manual label inputs → `calculateMealTotals()` → `handleSaveMeal()`.

---

## 5. Firebase Authentication & Cloud Firestore Schema

### 5.1 Authentication (`src/firebase.ts`)
- Google Sign-In via `signInWithPopup(auth, googleProvider)` with `prompt: 'select_account'`.
- In-flight singleton promise (`activeGoogleSignInPromise`) guards against duplicate popup requests.
- `testFirestoreConnection()` reads `test/connection` on app mount (always denied by rules, used only to detect offline errors).

### 5.2 Actual Firestore Document Paths vs. Prior Documentation

| Collection / Document | Actual Path in `firestoreService.ts` | Prior Docs Claim | Rules Coverage (`firestore.rules`) |
|---|---|---|---|
| User Profile | `users/{uid}/profile/info` | `users/{uid}/profile/main` | `match /profile/{docId}` |
| User Targets | `users/{uid}/targets/current` | `users/{uid}/targets/main` | `match /targets/{docId}` |
| Food Logs | `users/{uid}/food_logs/{logId}` | Same | `match /food_logs/{logId}` |
| Water Logs | `users/{uid}/water_logs/{waterId}` | Same | `match /water_logs/{waterId}` |
| Activity Logs | `users/{uid}/activity_logs/{activityId}` | Same | `match /activity_logs/{activityId}` |
| Saved Meals | `users/{uid}/saved_meals/{savedMealId}` | Same | `match /saved_meals/{savedMealId}` |
| Weight Logs | `users/{uid}/weight_logs/{weightId}` | Same | `match /weight_logs/{weightId}` |
| Daily Summaries | **Unused** (no read/write functions) | Listed as active | `match /daily_summaries/{summaryId}` |

---

## 6. Timezone, Units & Nutrition Rules

- **Timezone**: `src/utils/nepalTime.ts` defines `NEPAL_TIMEZONE = 'Asia/Kathmandu'` (`+05:45`). `getTodayDateString()` uses `Intl.DateTimeFormat('en-CA', { timeZone })`. However, water timestamps (`App.tsx`, `WaterTrackerScreen.tsx`) and JSON export filenames (`SettingsPrivacyScreen.tsx`) bypass `nepalTime.ts` and use browser local time or UTC.
- **Units**: `UserProfile.units` supports `'metric' | 'imperial'`, with canonical storage in `kg`, `cm`, `km`, `ml` and optional `reportedAmount`/`reportedUnit` fields. Several forms currently fail to convert imperial inputs to metric on save (detailed in `TECHNICAL_AUDIT.md`).
- **Calorie Budget Rule**: Remaining calories on `TodayDashboardScreen` are strictly `targetCalories - totalCalories` from logged food; workout duration and steps are never subtracted from food calories.

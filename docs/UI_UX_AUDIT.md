# Kio Health — UI/UX & Mobile Usability Audit

> Screen-by-screen audit of the actual rendered components and user flows, prioritizing everyday mobile usability and a camera-first food logging experience.

---

## 1. Global Navigation & Information Architecture Issues

### Critical Reachability Dead Ends
1. **Desktop cannot access Settings or Profile Setup**:
   - `TopBar.tsx` exposes `Today`, `Diary`, `Activity & Hydration`, `Reports`, and `Saved Meals`.
   - The Account/Profile icon button (`TopBar.tsx:112-119`) is labeled `aria-label="Profile settings"` and `title="Profile: ..."`, **but `onClick` triggers `onToggleAuth` (`handleSignOut`)**, immediately logging the user out without confirmation!
   - `BottomNav.tsx` (which holds the `Settings` tab) is hidden at `md:hidden`. Consequently, desktop users have **zero navigation path** to `SettingsPrivacyScreen` or `ProfileSetupScreen`.
2. **Mobile cannot access Saved Meals**:
   - `BottomNav.tsx` offers 5 slots: `Today`, `Diary`, `Scan Food`, `Reports`, `Settings`.
   - `Saved Meals` only exists inside `TopBar.tsx`'s `hidden md:flex` desktop nav. Mobile users can save a meal as a template in `MealReviewScreen`, but can **never open `SavedMealsScreen`** to log it!
3. **Mobile Activity & Hydration discovery**:
   - Only reachable by scrolling down to the bottom cards of `TodayDashboardScreen`. Not surfaced in mobile navigation or a quick-log sheet.
4. **No browser history / URL sync**:
   - Mobile hardware/swipe "Back" exits the PWA instead of returning to the previous screen because navigation is pure React state (`currentTab`).

### Layout, Design System & Visual Consistency Problems
1. **Inconsistent primary accent & WCAG contrast failures**:
   - Newer screens use `#0B8062` (contrast ~5.1:1 on white — passes WCAG AA).
   - Older screens (`DateNavigator`, `DiaryHistoryScreen`, `MealReviewScreen`, `WaterTrackerScreen`, `AddFoodScreen` search/label/photo tabs, and `App.tsx` Water/Workout switcher) use `#19B58A` with white text (~2.6:1 contrast — **fails WCAG AA 4.5:1**).
2. **Dark Mode is defined in CSS but completely unimplemented**:
   - `src/index.css` declares `.dark` CSS custom properties, but every component hardcodes light hex colors (`bg-[#F5F5F3]`, `bg-white`, `text-[#171717]`, `border-[#EAEAE7]`) and there is no theme toggle.
3. **Undefined CSS animation class**:
   - `animate-fade-in` is used across 6+ components (`App.tsx`, `ScanFoodModal`, `BmiCalculator`, `WeightBmiLineChart`, `TodayDashboardScreen`, `AddFoodScreen`, `PhotoAnalysisReviewScreen`, `SettingsPrivacyScreen`), but is never defined in `src/index.css` (no-op).
4. **iPhone Safe Area & Viewport Lock**:
   - `index.html` sets `maximum-scale=1.0, user-scalable=no`, preventing pinch-zoom (WCAG 1.4.4 violation).
   - `BottomNav.tsx` uses `fixed bottom-3` without `env(safe-area-inset-bottom)`, overlapping the iOS home indicator in standalone PWA mode.
5. **Container width mismatch**:
   - `TopBar.tsx` uses `max-w-4xl`, `main` uses `max-w-6xl`, while screens alternate between `max-w-xl`, `max-w-2xl`, and `max-w-3xl`, causing shifting alignment on desktop/tablet.
6. **Native `window.confirm` dialogs**:
   - `TodayDashboardScreen` and `DiaryHistoryScreen` use jarring browser `window.confirm()` popups for meal deletion, while `MealReviewScreen` and `SettingsPrivacyScreen` use custom modals, and `WaterTrackerScreen`, `ActivityWorkoutScreen`, and `SavedMealsScreen` delete immediately with zero confirmation or undo.

---

## 2. Screen-by-Screen Usability Audit

| # | Screen / Component | What Works Well | Usability Problems & Redundancies | Proposed Improvements |
|---|---|---|---|---|
| 1 | **`AuthWelcomeScreen`** | Clean, calm hierarchy; clear privacy value proposition; demo mode fallback. | No link to privacy summary or offline explanation; brand copy mixes "Kio Health" and "private cloud container" jargon. | Tighten microcopy to plain language; keep single primary Google CTA + secondary Demo CTA. |
| 2 | **`ProfileSetupScreen`** | Clear sections, Nepal timezone first, under-18 safety notice. | **Not shown during first-time onboarding** (only reachable from Settings). Embeds full `BmiCalculator` (duplicating the Height/Weight inputs right above it!). Switching to Imperial breaks height/weight values. No health goals editor despite docs claiming one. | Turn into a concise 2-step first-login onboarding option; remove duplicate embedded `BmiCalculator`; fix imperial inputs (feet/inches & lbs) with proper conversion. |
| 3 | **`TodayDashboardScreen`** | Clear calorie ring, 4 macro cards, prominent Scan Food CTA, meal grouping, non-punitive calorie budget. | Contains **~160 lines of dead duplicate photo modal code** (`showPhotoModal`). Quick water only has `+250ml` (docs claim `+250ml/+500ml`). Clickable cards are `<div onClick>` (poor keyboard/screen-reader a11y). Meal list duplicates `DiaryHistoryScreen`. No quick access to Saved Meals. | Remove dead modal; convert cards to semantic buttons; add quick Saved Meals shortcut & `+250ml`/`+500ml` (or unit-aware) water tap; show subtle meal-count / empty state clarity. |
| 4 | **`ScanFoodModal`** | Fast dark viewfinder feel, meal-type pill selector, gallery + sample + voice shortcuts. | Shows a static Dal Bhat image behind fake viewfinder brackets (looks like a live camera when it is not); hardcoded `/src/assets/images/...` path breaks in prod; no Escape key or backdrop dismiss; tapping "Retake" on `PhotoAnalysisReviewScreen` goes to `AddFoodScreen` instead of reopening `ScanFoodModal`. | Clearly frame as a fast Capture Sheet (or support real `getUserMedia` camera preview with native file fallback); fix asset imports; add Escape/backdrop close; wire Retake directly back to `ScanFoodModal`. |
| 5 | **`PhotoAnalysisReviewScreen`** | Strong review-before-save flow, serving steppers, gram calibration, cooking oil tempering, missing dish picker. | **AI overwrites the user's chosen `mealType`**. Title and date are not editable. Negative oil adjustment can push fat below 0g. Only 4 of 9 returned micronutrients are shown. Saves full base64 photo to Firestore. Habit Score formula (`5–10`) is opaque and always labels `"Balanced"`. | Preserve user-selected `mealType` unless unset; make meal title & date editable; clamp oil-adjusted fat/calories at ≥0; show all available micronutrients cleanly; replace arbitrary "Balanced" label with clear feedback; never persist raw base64 to Firestore. |
| 6 | **`AddFoodScreen`** | Supports 5 input modes (Voice, Search, Text, Photo, Label) and draft basket with quantity editing. | **Overly complex 5-tab bar** on narrow mobile screens (360px gets cramped); `Photo` tab duplicates `ScanFoodModal`; `Voice` and `Text` are redundant separate tabs when Voice already includes an editable text box; `Text` tab never calls AI (local regex only); `Label` form is missing the Brand field; Search preview ignores custom gram input. | Simplify to **3–4 focused modes** (merge Voice + Text into one Smart Describe/Speak tab, make Photo tab launch unified camera flow); show live gram-adjusted calories in Search; add Brand input to Label; wire AI with offline fallback badge. |
| 7 | **`VoiceMealInput`** | Helpful dual-engine design (Web Speech + Gemini Audio), Nepali/English toggle, sample starters. | Exposes internal implementation jargon ("Live" vs "Gemini AI" engine toggle, "Preview Frame" iframe banner); awkward CTA label `"Press Entry & Convert"`; stuck spinner if server transcription errors; `Press Entry` while recording submits stale text. | Hide engine complexity (auto-fallback transparently); rename CTA to `"Analyze Meal"`; show clear recording/transcribing states; auto-stop & wait before analyzing. |
| 8 | **`MealReviewScreen`** | Clean in-place editing, gram calibration, micronutrient grid, unsaved-change guard. | **"Save as Quick Template" saves the unedited original meal**, not current edits! Notes cannot be viewed or edited despite state existing. Allows saving 0-item meals. Long technical CTA `"Save Corrections (Update Document)"`. | Pass current edited state to template saver; add editable Notes input; disable save when 0 items; simplify button label to `"Save Changes"`. |
| 9 | **`DiaryHistoryScreen`** | Clean daily macro header and meal grouping. | **Redundant with Today Dashboard**: no search, no meal-type filter, no multi-day history feed (contrary to docs). Clicking "Log breakfast" drops mealType and opens Lunch. | Differentiate from Today: add search across meals/foods, meal-type filter chips, multi-day chronological view toggle, and pass clicked `mealType` to `AddFoodScreen`. |
| 10 | **`WaterTrackerScreen`** | Presets (Glass, Cup, 500ml, 1L), custom units, target modal with educational note. | Logs aren't sorted by time; no delete confirmation/undo; target form silently ignores out-of-range values; uses low-contrast `#19B58A`; timestamps use browser local time instead of Nepal time. | Sort entries chronologically; add inline validation errors & undo toast; unify accent to `#0B8062`; use Nepal timezone clock. |
| 11 | **`ActivityWorkoutScreen`** | Great Daily Log / History / Progressive Overload structure; honest non-fabricated step/calorie model. | Only **4 of 10** documented workout types exist in UI; switching `kg`/`lbs` or `km`/`miles` relabels numbers without converting; switching workout type wipes exercises silently; delete has no confirmation; `ActivityWorkoutScreen` is 1,031 lines (hard to maintain). | Add all workout types cleanly (e.g. compact selector); convert values or lock unit cleanly when toggling; add delete confirmation; decompose into subcomponents. |
| 12 | **`DailyReportScreen`** | Calm, non-punitive tone, completeness status, honest disclaimer. | Missing Carbs & Fat in the summary grid (computed but never rendered); no date switcher; hardcoded Nepal timezone instead of user profile timezone; completeness check ignores `empty` state (shows "Provisional Log" even when 0 meals & 0 water are logged!). | Add `Empty` state cleanly; display Carbs & Fat alongside Protein/Fiber; allow stepping dates; use user's configured timezone. |
| 13 | **`SummariesScreen`** (+ `WeightBmiLineChart` + `BmiCalculator`) | Transparent "Logged Days Coverage" denominator; clean SVG chart; WHO & South Asian BMI standards. | **`BmiCalculator` displays ~357 BMI (swapped args bug!)**. `WeightBmiLineChart` has broken Goal Progress math (always says "Good Pace", defaults to 84%), X-axis shows weekday names even in 30-day mode, unit toggle is missing, and timeframe selector conflicts with `SummariesScreen`'s 7d/30d toggle. `BmiCalculator` is duplicated in **3 separate places** (`ProfileSetup`, `Summaries`, `Settings`). | Fix `calculateBmi` call immediately; fix goal progress & X-axis labels; unify timeframe control; show honest empty state when no weight logs exist (never inject demo weights!); consolidate `BmiCalculator` to 1 primary home (Reports/Body Metrics) with a compact summary link in Settings. |
| 14 | **`SavedMealsScreen`** | Simple one-tap logging cards with frequency count. | **Unreachable on mobile**; no search or edit template; no delete confirmation; frequency never increments in Firestore. | Make reachable from Today / Diary / Add Food on mobile; add edit/search & delete confirmation; persist frequency increments to Firestore. |
| 15 | **`SettingsPrivacyScreen`** | Clear privacy statements, JSON export, account purge modal, PWA status. | **Unreachable on desktop**. Calls broken `/api/usage` endpoint; lists wrong AI model (`Gemini 2.5 Flash`); saving targets wipes `dailySteps` & `goalWeightKg`; missing Step Target, Goal Weight, Under-18 Safety Guard, and Theme controls; JSON export omits `savedMeals` & `weightLogs`; duplicates full `BmiCalculator`. | Add Settings access in `TopBar`; fix `/api/service-usage`; preserve all target fields + expose step/goal-weight targets & under-18 guard; include all collections in Blob-based JSON export; replace redundant full BMI calculator with compact body-stats summary. |

---

## 3. Redundancy & Simplification Opportunities

To make Kio Health feel **premium, calm, and effortless on mobile**, remove unnecessary duplication rather than adding widgets:

1. **Unify Camera Entry**: Eliminate `TodayDashboardScreen`'s dead 160-line photo modal and unify `ScanFoodModal` + `AddFoodScreen` Photo tab into one single camera-first capture experience.
2. **Consolidate `BmiCalculator` (currently rendered in 3 screens)**: Keep the full interactive BMI & Weight experience in **Reports → Body Metrics**, with lightweight read-only summary rows in Profile and Settings.
3. **Merge Voice + Text tabs in `AddFoodScreen`**: Both produce natural-language meal descriptions; combining a mic button directly inside the Describe Meal composer cuts the mobile tab bar from a cramped 5 tabs down to 3–4 spacious tabs (`Describe / Voice`, `Search`, `Label`, plus camera trigger).
4. **Fix Cross-Device Navigation Parity**:
   - **Desktop `TopBar`**: Fix the Account button to open `Settings` (with a clear Sign Out action inside Settings or dropdown), so Desktop can access Settings & Profile.
   - **Mobile**: Surface `Saved Meals` directly inside `AddFoodScreen` (as a quick tab/strip) and `Diary`, and keep `Hydration` & `Activity` 1-tap away from `Today` (or inside a clean mobile nav structure).
5. **Standardize One Design System**: Unify all primary CTAs and active states to `#0B8062` (AA compliant), define CSS tokens properly, and either properly implement dark mode or remove unused `.dark` claims until ready.

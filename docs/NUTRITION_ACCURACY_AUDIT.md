# Kio Health — Nutrition Accuracy Audit & Improvement Proposal

> **Audit Date**: 2026-11-23 | **Implemented & Verified**: 2026-11-23 | **Scope**: Food recognition, portion estimation, verified Nepali/South Asian food database, ingredient-level & cooking-oil calculations, AI output validation, deterministic calculation architecture, and UI uncertainty indicators.
> **Status**: **Implemented & Verified** (38/38 Vitest tests + Phase 3 & Phase 5 scripts + `tsc --noEmit` + `vite build` passing).

---

## 1. Executive Summary

Kio Health's nutrition engine combines a 48-item South Asian food catalog (`COMMON_FOOD_DATABASE`), a client-side regex meal parser (`parseNaturalLanguageMeal`), and two Gemini backend endpoints (`/api/analyze-food-photo` and `/api/calculate-nutrition-ai`). While the app establishes solid principles (USDA / ICMR-NIN IFCT / Nepal DFTQC grounding, South Asian staple awareness, non-subtraction of workout calories), a quantitative audit of the actual code reveals **major accuracy, mathematical, and UX transparency defects**:

1. **Biochemical formula bug in AI prompt**: `server.ts` instructs Gemini to compute `kcal = 4P + 4C + 9F + 2Fib`, which **double-counts dietary fiber at 6 kcal/g** because USDA/IFCT `carbs` already includes dietary fiber.
2. **Severe portion & unit multiplier bugs in text/voice parsing**: Household units (`tbsp`, `piece`, `plate`, `cup`) are parsed into text labels **without scaling grams**. Empirical tests show `"2 pieces chicken momo"` logs **440 g / 760 kcal** (20 momos — a **5x overestimate**), `"1 tbsp ghee"` logs **5 g / 45 kcal** (**3x underestimate**), and `"2 rotis with 1 tsp ghee"` double-applies ghee into **94 kcal / 10 g fat for a 5 g teaspoon** (1,880 kcal/100 g — physically impossible).
3. **False high-confidence misclassifications**: Broad single-word keywords (`chicken`, `momo`, `paneer`) misclassify `"150g boiled chicken breast"` as oily `Nepali Chicken Curry` (13.1 g fat) and stamp it `confidence: 'high'`, while unrecognized drinks like `"coke"` are fabricated as a 175 kcal mixed South Asian dish with 5 g protein, 6.5 g fat, and 2.5 g fiber.
4. **No deterministic DB grounding or server-side AI validation**: `/api/calculate-nutrition-ai` is unwired in `AddFoodScreen.tsx`, and `/api/analyze-food-photo` accepts Gemini's raw macro numbers without Atwater consistency verification, physical density bounds (`kcal/100g ≤ 900`, `P + C + F ≤ grams`), or deterministic lookup against verified Nepali food constants.
5. **Broken cooking oil & micronutrient accounting**: Oil energy density is inconsistent across layers (`40.5 kcal / 4.5 g` in `server.ts` vs. `45 kcal / 5 g` in `PhotoAnalysisReviewScreen.tsx`); AI oil assumptions are buried in free text instead of structured `tsp`/grams; `AddFoodScreen` drops all micronutrients from Search DB items; and scaling portions/grams in all 3 meal screens never scales `micronutrients`.
6. **Hidden uncertainty indicators**: `PhotoAnalysisReviewScreen.tsx` receives `uncertaintyNotes`, `oilAndSauceAssumptions`, per-item `confidence`, and `preparationAssumption` from Gemini, **and renders none of them** before the user confirms the meal.

---

## 2. Detailed Audit by Subsystem

### 2.1 Food Composition Database (`COMMON_FOOD_DATABASE` in `src/utils/nutritionCalculations.ts`)

Quantitative check across all **48 entries**:

| Metric | Observed Result | Impact |
|---|---|---|
| Total entries | 48 items | Missing everyday Nepali & global staples (`Buff Momo`, `Chowmein`, `Thukpa`, `Fried Rice`, `Pulao`, `Boiled/Grilled Chicken`, `Raw/Grilled Paneer`, `Tofu`, `Aloo Paratha`, `Puri`, `Naan`, `Wai Wai`, `Bhindi`, `Karela`, `Iskus`, `Lauka`, `Salad`, `Lassi`, `Mohi`, `Coffee`, `Digestive Biscuits`, common fruits/nuts). |
| Mixed Atwater conventions | **9/48** deviate >3% from general Atwater (`4P+4C+9F`); **25/48** deviate >3% from available-carb Atwater (`4P+4(C-Fib)+9F+2Fib`) | `db_gundruk` (+6.9% / +19.2%), `db_soya_chunks` (+5.4% / +12.9%), `db_saag` (+3.4% / +16.3%) overestimate calories vs. macros; `db_oil` lists 5 g fat = 44 kcal (`5 × 9 = 45`). |
| Canonical per-100g + unit weights | **Absent** (single `defaultPortion` + `grams` only) | Cannot accurately scale by `piece` vs `plate`, `tsp` vs `tbsp`, `small/medium/large katori`, or raw vs cooked weights. |
| Ingredient-level decomposition | **Absent** | Composite dishes (`Dal Bhat Tarkari`, `Chicken Curry`, `Aloo Tarkari`, `Milk Tea`, `Momo`) are flat single rows — oil, ghee, sugar, and base ratios cannot be adjusted deterministically. |
| Micronutrient completeness | `34/48` missing `sodiumMg`; `35/48` missing `calciumMg`; `10/48` missing `ironMg`; `db_oil` has no `micros` | Meal and daily micronutrient totals systematically under-report key nutrients, while `calculateMealTotals()` initializes unknown micronutrients to `0` instead of `undefined` (conflating unknown with zero). |
| Broad keyword collisions | `'chicken'` → `db_chicken_curry`; `'momo'` → `db_momo_chicken`; `'paneer'` → `db_paneer`; `'rice'` → `db_rice`; `'tarkari'` → `db_aloo_tarkari` | Causes silent misattribution of lean meats, buff momo, plain paneer, fried rice, and green vegetable curries. |

### 2.2 Portion Estimation & Natural-Language Parsing (`parseNaturalLanguageMeal`)

Empirical test outputs executed directly against `src/utils/nutritionCalculations.ts`:

| Real-World Input | Actual Output | Root Cause & Error Magnitude |
|---|---|---|
| `"2 pieces chicken momo"` | `440 g`, `760 kcal`, `44 g P` | Multiplies `2 × 220 g` (10-piece plate) instead of `2 × 22 g` (**5x overestimate**) |
| `"1 tbsp ghee"` | `5 g`, `45 kcal`, `5 g F` | Ignores matched unit `tbsp` and uses `db_ghee.grams` (`5 g` = 1 tsp) (**3x underestimate**) |
| `"2 rotis with 1 tsp ghee"` | Ghee item: `5 g`, `94 kcal`, `10 g F` | Matches `db_ghee` (`5 g F / 45 kcal`), THEN triggers `segment.includes('1 tsp ghee')` adding `+5 g F (+45 kcal)` AND `+8%` multiplier (**2x fat, 1,880 kcal/100 g impossible density**) |
| `"1 cup milk tea without sugar"` | `55 kcal`, `2.5 P`, `11.0 C`, `3.2 F` | Multiplies kcal by `0.65` (-30 kcal) without reducing carbs (Atwater sum = `82.8 kcal`, **+50% mismatch**; 1 tsp sugar is 4 g carbs = 16 kcal) |
| `"150g boiled chicken breast"` | `Nepali Chicken Curry`, `234 kcal`, `13.1 g F`, `conf: high` | Broad `'chicken'` keyword matches oily curry; stamps `high` confidence simply because grams were numeric |
| `"1 bowl buff momo and coke"` | Buff momo → `Chicken Momo`; Coke → `175 kcal, 5 P, 24 C, 6.5 F, 2.5 Fib` | No buff momo entry; unrecognized items fabricate mixed-meal macros (5 g protein & 6.5 g fat in soda!) |
| `"1 bowl rice without oil"` | `"without oil"` ignored | Documented in JSDoc (`line 927`) but never implemented |
| `"1 piece paneer"` | `Matar Paneer Curry`, `150 g`, `265 kcal`, `18.5 g F` | Broad `'paneer'` keyword + ignored `piece` unit |

### 2.3 Food Recognition, Cooking Oil Estimation & AI Validation (`server.ts`, `PhotoAnalysisReviewScreen.tsx`, `AddFoodScreen.tsx`)

1. **AI text endpoint completely unwired**: `AddFoodScreen.tsx` never imports or calls `calculateMealWithStrongAi()` (`/api/calculate-nutrition-ai`), so text and voice entries rely solely on the buggy local regex parser even when online.
2. **Double-counted fiber formula in system prompt**: `server.ts:173` mandates `kcal = (Protein * 4) + (Carbohydrates * 4) + (Fat * 9) + (Fiber * 2)`, causing Gemini to inflate calories on high-fiber South Asian foods (dal, kwati, roti, chana, rajma, saag) by `2 × fiber` kcal.
3. **Zero server-side Atwater / physical bounds validation**: `sanitizeParsedItems()` only clamps negative numbers to `0`. It does not validate:
   - `protein + carbs + fat <= gramsEstimated * 1.05`
   - `fiber <= carbs`
   - `kcal / (gramsEstimated / 100) <= 900` (pure lipid ceiling)
   - Atwater energy consistency (`|reportedKcal - computedAtwaterKcal| <= tolerance`)
4. **No deterministic DB grounding on AI outputs**: When Gemini recognizes a standard staple (`Cooked White Rice`, `Boiled Egg`, `Whole Wheat Roti`, `Musuro Dal`) and estimates its gram weight, the server accepts Gemini's raw macro/micronutrient numbers verbatim rather than computing deterministic per-100g macros/micros from the verified database.
5. **Unstructured & inconsistent cooking oil estimation**:
   - `server.ts` prompt defines `1 tsp oil/ghee = 4.5 g fat = 40.5 kcal`; `PhotoAnalysisReviewScreen.tsx` adjusts by `5 g fat = 45 kcal` per tsp; `COMMON_FOOD_DATABASE` uses `5 g = 45 kcal` (ghee) and `5 g = 44 kcal` (oil).
   - AI response schema has no numeric `estimatedOilTsp` field — users adjusting `"Cooking Oil Tempering"` (`-1` to `+3 tsp`) have no idea what baseline oil quantity is already baked into the dish.
6. **Broken scaling & micronutrient drops in client screens**:
   - `AddFoodScreen.tsx:157-173` (`handleAddFromDb`): omits `micronutrients` completely when adding any Search DB item.
   - `AddFoodScreen.tsx:244`, `PhotoAnalysisReviewScreen.tsx:149,177`, and `MealReviewScreen.tsx:89,114`: scale `calories`, `protein`, `carbs`, `fat`, `fiber` when portions or grams change, **but leave `item.micronutrients` unscaled**.

### 2.4 Uncertainty & Provenance Indicators Across the UI

| Screen | What Exists Today | Weaknesses |
|---|---|---|
| `PhotoAnalysisReviewScreen.tsx` | Stores `uncertaintyNotes` & `oilAssumptions` in state and saves them to Firestore. | **Never displays** `uncertaintyNotes`, `oilAssumptions`, item-level `confidence`, `preparationAssumption`, or AI vs. DB-grounded badges on screen before confirmation. Displays an arbitrary `"Habit Score: X/10 Balanced"` badge instead. |
| `AddFoodScreen.tsx` | Shows raw enum string (`verified_db`, `ai_text`, `measured`) and bottom `uncertaintyNotes` box. | Shows raw developer tokens (`verified_db`, `ai_text`) instead of user-friendly provenance labels; does not distinguish AI-computed vs. offline-fallback results or highlight ambiguous items visually. |
| `MealReviewScreen.tsx` | Displays `uncertaintyNotes`, raw `item.source`, and `item.confidence` badges. | Exposes raw snake_case source strings; no clear explanation of what makes an estimate high/medium/estimated or how to upgrade confidence (e.g., weigh in grams). |
| `TodayDashboardScreen.tsx` & `DiaryHistoryScreen.tsx` | Displays `~kcal` on Diary only; no confidence/source cue on Today. | Users cannot see at a glance which logged meals contain low-confidence/unverified estimates needing review. |
| `DailyReportScreen.tsx` | Shows static scientific disclaimer. | Does not aggregate or surface `uncertaintiesAndGaps` (e.g., how many meals were photo/text estimates vs. measured/label entries, or missing oil/sugar notes). |

---

## 3. Proposed Nutrition Accuracy Improvement Plan

All improvements preserve the existing React + Express + Firestore architecture and existing `MealEntry` / `FoodItem` data structures (additive optional fields only; zero breaking schema changes).

### Pillar 1: Verified, Deterministic Nutrition Core (`src/data/verifiedFoods.ts` + `src/utils/nutritionEngine.ts`)
1. **Standardize Biochemical Energy Math (Single Source of Truth)**:
   - Adopt **Available-Carb Atwater** consistently everywhere (matching USDA FDC, ICMR-NIN IFCT 2017, and Nepal DFTQC where `carbs` = total carbs including fiber):
     $$\text{kcal} = 4P + 4 \cdot \max(0, C - \text{Fib}) + 9F + 2\text{Fib}$$
   - Standardize cooking fat constants in one shared constant module:
     - Vegetable / Mustard Oil: `1 tsp (4.5 g)` = `4.5 g fat`, `40 kcal` (`884 kcal / 100 g`); `1 tbsp (13.5 g)` = `13.5 g fat`, `120 kcal`.
     - Pure Desi Ghee: `1 tsp (4.5 g)` = `4.5 g fat`, `40.5 kcal` (`900 kcal / 100 g`); `1 tbsp (13.5 g)` = `13.5 g fat`, `121.5 kcal`.
2. **Upgrade & Expand Verified Nepali & South Asian Database (`per100g` Canonical Model)**:
   - Store canonical **`per100g`** macros & micronutrients (`ironMg`, `calciumMg`, `potassiumMg`, `sodiumMg`, `magnesiumMg`, `zincMg`, `vitCMg`, `vitAIu`, `vitB12Mcg`, `folateMcg`, `vitDIu`) plus explicit **`referenceSource`** (`USDA_FDC`, `ICMR_IFCT_2017`, `NEPAL_DFTQC`, `COMPOSITE_RECIPE`).
   - Add explicit **`unitWeights`** per food (e.g., Momo: `{ piece: 22, half_plate: 110, plate: 220 }`; Ghee/Oil: `{ tsp: 4.5, tbsp: 13.5 }`; Rice: `{ katori: 150, bowl: 180, cup: 160, plate: 260 }`; Roti: `{ piece: 40, roti: 40 }`).
   - Add **ingredient-level recipes (`ingredients`)** and **`defaultOilTsp`** for key Nepali composite dishes (`Dal Bhat Tarkari`, `Musuro/Kalo/Rahar Dal`, `Chicken Curry`, `Mutton Curry`, `Aloo Tarkari`, `Aloo Saag`, `Matar Paneer`, `Milk Tea / Chiya`, `Chicken/Buff/Veg Momo`) so cooking oil, ghee, and sugar can be added or subtracted deterministically at the ingredient level!
   - Expand from 48 to **~75+ verified everyday items** (adding `Buff Momo`, `Boiled/Grilled Chicken Breast`, `Plain Paneer`, `Tofu`, `Veg/Chicken Chowmein`, `Thukpa`, `Fried Rice`, `Pulao`, `Aloo Paratha`, `Puri`, `Naan`, `Wai Wai`, `Bhindi`, `Karela`, `Iskus`, `Lauka`, `Raw Salad`, `Aloo Achar`, `Lassi`, `Mohi`, `Coffee`, `Digestive Biscuits`, `Soft Drink / Cola`, `Mango`, `Orange`, `Papaya`, `Almonds`, etc.).
   - Audit every single database entry so `100%` of entries pass strict Atwater consistency (`≤ 3%` deviation) and physical mass bounds (`P + C + F <= 100g` per 100g).
   - Fix `calculateMealTotals()` so unknown micronutrients remain `undefined` when no item reports them (instead of falsely showing `0`), while keeping clean decimal rounding.
   - Add a shared **`scaleFoodItemByGrams()` / `scaleFoodItemByQuantity()`** helper that scales **both macros and micronutrients** deterministically, used across `AddFoodScreen`, `PhotoAnalysisReviewScreen`, and `MealReviewScreen`.

### Pillar 2: Accurate Portion & Modifier Parser (`parseNaturalLanguageMeal`)
1. **Unit-Aware Weight Resolution**: Use each food's `unitWeights` table (plus general kitchen volume conversions `tsp`, `tbsp`, `cup`, `ml`, `g`, `kg`, `oz`) so `"2 pieces chicken momo"` = `44 g` (not `440 g`), `"1 tbsp ghee"` = `13.5 g` (not `5 g`), and `"half plate momo"` = `110 g`.
2. **Qualifier-Safe Keyword Matching**: Remove overly broad collisions (e.g., match `"boiled chicken breast"` / `"grilled chicken"` separately from `"chicken curry"`; `"plain paneer"` separately from `"matar paneer"`; `"buff momo"` separately from `"chicken momo"`). Require exact/specific match before marking `verified_db` or `high` confidence.
3. **Clean Ingredient-Level Preparation Modifiers**:
   - Parse `"with 1 tsp ghee"` / `"without sugar"` / `"no oil"` / `"less oil"` / `"extra oil"` / `"fried"` cleanly **without** splitting `"with 1 tsp ghee"` into a double-counted item.
   - Deduct actual sugar (`4 g carbs`, `16 kcal` per tsp) for `"without sugar"` Chiya — keeping Atwater math 100% exact.
   - Deduct `defaultOilTsp` fat/calories for `"without oil"` / `"steamed"` / `"boiled"` preparations.
4. **Honest Unrecognized Item Fallback**: Never invent South Asian mixed-dish protein/fat for unknown items (like `"coke"` or custom brands); flag clearly as `isAmbiguous: true`, `confidence: 'estimated'`, with an explicit prompt to verify or use AI / Nutrition Label.

### Pillar 3: Deterministic AI Grounding & Server-Side Output Validation (`server.ts`)
1. **Fix System Prompt Formula**: Replace `4P + 4C + 9F + 2Fib` with the biochemically correct `kcal = 4*P + 4*(C - Fib) + 9*F + 2*Fib` and instruct Gemini to also output structured `estimatedOilTsp` (cooking oil/ghee teaspoons assumed per item) and `matchedDatabaseId` (or clean dish name).
2. **Server-Side AI Validation & Deterministic Grounding Pipeline (`validateAndGroundAiMeal`)**:
   - **Physical & Biochemical Guardrails**:
     - Clamp `fiber <= carbs`, `protein + carbs + fat <= gramsEstimated` (if violated, flag & normalize proportionally).
     - Cap energy density at `900 kcal / 100 g` (pure fat ceiling).
     - Recompute Atwater calories from macros; if Gemini's reported `calories` deviates by `> 8%`, reconcile to Atwater-consistent calories and append a transparent validation note.
   - **Deterministic Database Grounding**:
     - When an AI-recognized item confidently matches a verified entry in `COMMON_FOOD_DATABASE` (e.g. `Cooked White Rice`, `Whole Wheat Roti`, `Boiled Egg`, `Yellow Musuro Dal`, `Banana`) and has an estimated weight in grams, compute macros and micronutrients **deterministically** from the verified per-100g composition + explicit `estimatedOilTsp` (instead of trusting volatile LLM macro numbers), stamping `source: 'ai_photo'` / `'ai_text'` with a clear `"Grounded in Verified DB"` provenance badge!
   - **Wire `/api/calculate-nutrition-ai` into `AddFoodScreen.tsx`**: Use `calculateMealWithStrongAi()` when online for text & voice entries (with automatic offline fallback to the improved deterministic local parser) and clearly show which engine produced the breakdown.

### Pillar 4: Clear, Honest Uncertainty & Provenance Indicators (UI)
1. **Shared Provenance & Confidence Badge Component (`NutritionConfidenceBadge.tsx`)**:
   - Translates technical enums into plain user language:
     - **Verified Label** (`label`, High)
     - **Weighed · Verified DB** (`measured`, High)
     - **Verified DB · Est. Portion** (`verified_db`, Medium)
     - **AI Photo · DB Grounded** / **AI Estimate** (`ai_photo`, Medium / Estimated)
     - **Needs Review** (`isAmbiguous` or `estimated`)
2. **Surface Hidden AI Assumptions in `PhotoAnalysisReviewScreen.tsx`**:
   - Render `oilAssumptions` (`"AI assumed ~2.0 tsp cooking oil"`) directly beside the Cooking Oil Tempering control, so adjustments are transparent and grounded in the actual baseline.
   - Display per-item confidence badge, DB-grounded indicator, `preparationAssumption`, and collapsible `uncertaintyNotes` before the user confirms.
   - Fix micronutrient scaling on serving/gram edits and show all populated micronutrients (not just 4).
3. **Surface Subtle Estimate Cues Across Diary & Daily Report**:
   - Show subtle `"Est."` / `"Review"` chip on `TodayDashboardScreen` & `DiaryHistoryScreen` meals containing ambiguous/estimated items.
   - Display daily data-quality breakdown in `DailyReportScreen` (e.g., `"2 of 3 meals verified/measured · 1 AI photo estimate"` + aggregated `uncertaintiesAndGaps`).

### Pillar 5: Comprehensive Automated Nutrition Accuracy Test Suite (`vitest`)
- **Database Integrity Tests**: Every item in the verified food catalog passes `|kcal - atwaterKcal| <= 3%`, `P + C + F <= grams`, `fiber <= carbs`, `kcal/100g <= 900`, and valid `unitWeights`.
- **Portion & Modifier Regression Tests**: Lock in exact outputs for `"2 pieces chicken momo"`, `"1 tbsp ghee"`, `"2 rotis with 1 tsp ghee"`, `"1 cup milk tea without sugar"`, `"150g boiled chicken breast"`, `"1 bowl buff momo"`, `"dal without oil"`, etc.
- **Ingredient & Cooking Oil Tests**: Verify oil density consistency (`4.5 g / 40.5 kcal` per tsp), negative-clamp safety, and recipe oil/sugar subtraction.
- **Scaling & Micronutrient Tests**: Verify scaling by quantity or grams scales macros AND micronutrients proportionally across all screens/helpers, and unknown micronutrients stay `undefined`.
- **Server AI Validation & Grounding Tests**: Verify `server.ts` reconciles Atwater-mismatched Gemini JSON, clamps impossible densities (`>900 kcal/100g`), grounds known Nepali staples deterministically from DB per-100g values, and attaches transparent uncertainty notes.

---

## 4. Verified Implementation Summary (2026-11-23)

All 5 pillars above have been implemented while preserving the existing React + Express + Firestore architecture:

- **Verified Catalog & Core Engine** (`src/data/verifiedFoods.ts`, `src/utils/nutritionCalculations.ts`, `src/types/index.ts`):
  - Expanded catalog from 48 → **79 verified Nepali, South Asian & everyday global items** with canonical `per100g` macros/micronutrients, explicit `unitWeights`, `referenceSource` (`ICMR_IFCT_2017`, `NEPAL_DFTQC`, `USDA_FDC`, `COMPOSITE_RECIPE`), `defaultOilTsp`/`defaultSugarTsp`, and ingredient-level recipes for composite dishes.
  - Standardized Available-Carb Atwater (`4P + 4*max(0, C - Fib) + 9F + 2Fib`) across **100% of catalog items (0 items >3% deviation)** and unified cooking fat/sugar constants (`COOKING_OIL_PER_TSP = 4.5g / 40.5 kcal`, `SUGAR_PER_TSP = 4g / 16 kcal`).
  - Added deterministic `buildFoodItemFromDatabaseEntry`, `scaleFoodItemByQuantity`, `scaleFoodItemByGrams` (scaling both macros AND micronutrients), and fixed `calculateMealTotals` so unknown micronutrients stay `undefined` rather than `0`.
- **Unit-Aware Parser & Ingredient Modifiers** (`parseNaturalLanguageMeal`):
  - Fixed all empirically reproduced errors (`2 pieces chicken momo` → `44g`, `1 tbsp ghee` → `13.5g / 122 kcal`, `2 rotis with 1 tsp ghee` → `4.5g / 41 kcal` with zero double-counting, `milk tea without sugar` → `-4g carbs / -16 kcal`, `150g boiled chicken breast` → lean chicken breast, `buff momo`, `plain paneer`, `coke`, `without oil`, honest unrecognized fallback).
- **Server-Side AI Prompt, Validation & Deterministic Grounding** (`server.ts`):
  - Fixed system prompt Atwater formula (no longer double-counts fiber) and added structured `estimatedOilTsp` in `foodAnalysisResponseSchema`.
  - Wired `validateAndGroundAiItem()` into both `/api/analyze-food-photo` and `/api/calculate-nutrition-ai`: deterministically computes macros/micros from verified DB `per100g` values for recognized staples, clamps `fiber <= carbs` and `P+C+F <= grams`, enforces `<= 900 kcal/100g`, and reconciles >8% Atwater mismatches with transparent `validationNotes`.
- **UI Wiring & Uncertainty Transparency**:
  - Created `src/components/common/NutritionConfidenceBadge.tsx` and surfaced plain-language provenance (`Nutrition Label`, `Weighed · Verified`, `Verified DB · Est. Portion`, `Photo · DB Grounded`, `AI Estimate`, `Needs Review`).
  - Wired `calculateMealWithStrongAi()` into `AddFoodScreen.tsx` (with offline fallback badge), fixed Search DB micronutrient copying & live custom-gram preview, surfaced AI `oilAssumptions` + baseline oil tsp + `uncertaintyNotes` + all 9 micronutrients in `PhotoAnalysisReviewScreen.tsx`, unified micronutrient scaling in `MealReviewScreen.tsx`, and added estimate/data-quality indicators to `TodayDashboardScreen.tsx`, `DiaryHistoryScreen.tsx`, and `DailyReportScreen.tsx`.
- **Verified Checks**:
  - `npm run lint` (`tsc --noEmit`): **PASS (0 errors)**
  - `npm test` (`vitest run`): **PASS (6 files, 38/38 tests — including 15 new nutrition accuracy tests)**
  - `npm run build` (`vite build`): **PASS (263ms)**
  - `tsx src/tests/phase3Verification.ts` & `phase5Verification.ts`: **PASS (79 items; 44/44 checks)**

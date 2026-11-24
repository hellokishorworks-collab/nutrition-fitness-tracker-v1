/**
 * Core Data Models for Kio Health Nutrition & Habit Tracker
 */

export type MeasurementUnit = 'metric' | 'imperial';

export type NutritionSource = 
  | 'label' 
  | 'measured' 
  | 'verified_db' 
  | 'standard_estimate' 
  | 'ai_photo' 
  | 'ai_text'
  | 'voice_entry';

export type ConfidenceLevel = 'high' | 'medium' | 'estimated';

export type ImageValidationStatus =
  | 'food_detected'
  | 'non_food'
  | 'ambiguous'
  | 'unusable_image';

export type DbMatchStatus = 'matched' | 'unresolved' | 'user_verified';

export type PortionBasis =
  | 'image_estimated'
  | 'household_unit'
  | 'user_weighed'
  | 'label_serving';

export interface Micronutrients {
  ironMg?: number;
  calciumMg?: number;
  potassiumMg?: number;
  magnesiumMg?: number;
  sodiumMg?: number;
  zincMg?: number;
  vitAIu?: number;
  vitCMg?: number;
  vitDIu?: number;
  vitB12Mcg?: number;
  folateMcg?: number;
}

export interface FoodItem {
  id: string;
  name: string;
  portionDescription: string;
  quantity: number;
  unit: string;
  gramsEstimated?: number;
  calories: number;
  protein: number; // in grams
  carbs: number;   // in grams (total carbohydrates including fiber)
  fat: number;     // in grams
  fiber: number;   // in grams
  micronutrients?: Micronutrients;
  confidence: ConfidenceLevel;
  source: NutritionSource;
  isAmbiguous?: boolean;
  isDbGrounded?: boolean;
  dbMatchStatus?: DbMatchStatus;
  foodIdentificationConfidence?: ConfidenceLevel;
  portionConfidence?: ConfidenceLevel;
  portionBasis?: PortionBasis;
  requiresConfirmation?: boolean;
  matchedDatabaseId?: string;
  referenceSource?: string;
  estimatedOilTsp?: number;
  likelyIngredients?: string[];
  preparationAssumption?: string;
  validationNotes?: string[];
  notes?: string;
}

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export interface MealEntry {
  id: string;
  userId: string;
  date: string; // YYYY-MM-DD in user's timezone
  mealType: MealType;
  title: string;
  foodItems: FoodItem[];
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
  totalFiber: number;
  micronutrientsSummary?: Micronutrients;
  notes?: string;
  photoUrl?: string;
  uncertaintyNotes?: string[];
  assumptionsRequiringConfirmation?: string[];
  isSavedMeal?: boolean;
  idempotencyKey?: string;
  imageValidationStatus?: ImageValidationStatus;
  createdAt: string;
  updatedAt: string;
}

export type WaterUnit = 'ml' | 'l' | 'cups' | 'fl_oz' | 'glasses';

export interface WaterLog {
  id: string;
  userId: string;
  date: string; // YYYY-MM-DD
  amountMl: number; // standardized in ml
  reportedAmount?: number; // original quantity entered by user (e.g. 2 glasses)
  reportedUnit?: WaterUnit; // unit selected by user
  unit?: WaterUnit; // backward compatibility
  time: string; // HH:mm
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ExerciseSet {
  setNumber: number;
  reps: number;
  weightKg?: number; // standardized weight in kg
  weightReported?: number; // original weight value entered by user
  weightUnit?: 'kg' | 'lbs'; // original weight unit
  completed: boolean;
  rpe?: number; // optional rating of perceived exertion (1-10)
}

export interface ExerciseItem {
  id: string;
  name: string;
  sets: ExerciseSet[];
  notes?: string;
}

export type WorkoutType = 
  | 'strength' 
  | 'cardio' 
  | 'walk' 
  | 'sport' 
  | 'yoga' 
  | 'calisthenics' 
  | 'cycling'
  | 'swimming'
  | 'hiit'
  | 'other';

export interface WorkoutEntry {
  id: string;
  userId: string;
  date: string; // YYYY-MM-DD
  title: string;
  workoutType: WorkoutType;
  durationMinutes: number;
  exercises: ExerciseItem[];
  stepsReported?: number; // self-reported steps
  distanceKm?: number; // standardized distance in km
  distanceReported?: number; // original distance value entered
  distanceUnit?: 'km' | 'miles'; // original distance unit
  notes?: string;
  perceivedEffort?: number; // 1-10
  source: 'manual' | 'pedometer' | 'user_reported';
  createdAt: string;
  updatedAt?: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  age?: number;
  ageRange?: 'under_18' | '18_29' | '30_45' | '46_59' | '60_plus';
  isUnder18: boolean;
  units: MeasurementUnit;
  country: string;
  timezone: string; // e.g. "Asia/Kathmandu" (+05:45)
  dietaryPreferences: string[];
  activityLevel: 'sedentary' | 'lightly_active' | 'moderately_active' | 'very_active';
  healthGoals: string[];
  heightCm?: number;
  weightKg?: number;
  createdAt: string;
  updatedAt: string;
}

export interface WeightLog {
  id: string;
  userId: string;
  date: string; // YYYY-MM-DD
  weightKg: number;
  weightReported?: number;
  weightUnit?: 'kg' | 'lbs';
  bmi?: number;
  notes?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface UserTargets {
  dailyCalories?: number;
  proteinGrams?: number;
  carbsGrams?: number;
  fatGrams?: number;
  fiberGrams?: number;
  waterMl?: number;
  dailySteps?: number;
  activeMinutes?: number;
  goalWeightKg?: number;
  isCustom: boolean;
}

export interface SavedMealTemplate {
  id: string;
  userId: string;
  title: string;
  mealType: MealType;
  foodItems: FoodItem[];
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
  totalFiber: number;
  frequencyUsed: number;
  lastUsedAt?: string;
}

export interface DailyReportData {
  date: string;
  completenessStatus: 'complete' | 'provisional' | 'empty';
  totalCalories: number;
  targetCalories?: number;
  totalProtein: number;
  targetProtein?: number;
  totalCarbs: number;
  totalFat: number;
  totalFiber: number;
  targetFiber?: number;
  waterMl: number;
  targetWaterMl?: number;
  steps: number;
  targetSteps?: number;
  workoutMinutes: number;
  mealCount: number;
  varietyScoreNotes: string[];
  positiveHighlights: string[];
  suggestionsForTomorrow: string[]; // max 3, non-punitive
  uncertaintiesAndGaps: string[];
}

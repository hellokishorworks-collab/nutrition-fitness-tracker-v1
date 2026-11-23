/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth, loginWithGoogle, logoutUser, testFirestoreConnection } from './firebase';
import {
  fetchUserProfile,
  saveUserProfile,
  fetchUserTargets,
  saveUserTargets,
  subscribeFoodLogs,
  addFoodLogToFirestore,
  updateFoodLogInFirestore,
  deleteFoodLogFromFirestore,
  subscribeWaterLogs,
  addWaterLogToFirestore,
  updateWaterLogInFirestore,
  deleteWaterLogFromFirestore,
  subscribeActivityLogs,
  addActivityLogToFirestore,
  updateActivityLogInFirestore,
  deleteActivityLogFromFirestore,
  subscribeSavedMeals,
  addSavedMealToFirestore,
  deleteSavedMealFromFirestore,
  updateSavedMealUsageInFirestore,
  subscribeWeightLogs,
  addWeightLogToFirestore,
  purgeAllUserDataFromFirestore,
} from './services/firestoreService';

import { TopBar } from './components/common/TopBar';
import { BottomNav } from './components/common/BottomNav';
import { ScanFoodModal } from './components/common/ScanFoodModal';
import { TodayDashboardScreen } from './components/screens/TodayDashboardScreen';
import { DiaryHistoryScreen } from './components/screens/DiaryHistoryScreen';
import { AddFoodScreen } from './components/screens/AddFoodScreen';
import { MealReviewScreen } from './components/screens/MealReviewScreen';
import { PhotoAnalysisReviewScreen } from './components/screens/PhotoAnalysisReviewScreen';
import { WaterTrackerScreen } from './components/screens/WaterTrackerScreen';
import { ActivityWorkoutScreen } from './components/screens/ActivityWorkoutScreen';
import { DailyReportScreen } from './components/screens/DailyReportScreen';
import { SummariesScreen } from './components/screens/SummariesScreen';
import { SavedMealsScreen } from './components/screens/SavedMealsScreen';
import { SettingsPrivacyScreen } from './components/screens/SettingsPrivacyScreen';
import { ProfileSetupScreen } from './components/screens/ProfileSetupScreen';
import { AuthWelcomeScreen } from './components/screens/AuthWelcomeScreen';

import {
  DEMO_USER_PROFILE,
  DEMO_USER_TARGETS,
  DEMO_MEAL_ENTRIES,
  DEMO_WATER_LOGS,
  DEMO_WORKOUT_ENTRIES,
  DEMO_SAVED_MEALS,
  DEMO_WEIGHT_LOGS,
} from './data/initialDemoData';

import {
  UserProfile,
  UserTargets,
  MealEntry,
  WaterLog,
  WorkoutEntry,
  SavedMealTemplate,
  WeightLog,
  MealType,
} from './types';

import { getTodayDateString, NEPAL_TIMEZONE } from './utils/nepalTime';
import { calculateBmi, kgToLbs } from './utils/bmiCalculations';
import { Droplets, Dumbbell, Sparkles, AlertCircle, CloudCheck, CloudOff } from 'lucide-react';

export default function App() {
  // Navigation State
  const [currentTab, setCurrentTab] = useState<string>('today');
  const [selectedDate, setSelectedDate] = useState<string>(getTodayDateString(NEPAL_TIMEZONE));
  const [activeReviewMeal, setActiveReviewMeal] = useState<MealEntry | null>(null);
  const [reviewReturnTab, setReviewReturnTab] = useState<'today' | 'diary'>('today');
  const [waterActivitySubTab, setWaterActivitySubTab] = useState<'water' | 'workout'>('water');
  const [photoReviewSrc, setPhotoReviewSrc] = useState<string>('/src/assets/images/dal_bhat_thali_1791957181433.jpg');
  const [addFoodMealType, setAddFoodMealType] = useState<MealType | undefined>(undefined);
  const [addFoodDefaultTab, setAddFoodDefaultTab] = useState<'photo' | 'search' | 'text' | 'label' | 'voice'>('search');
  const [isScanModalOpen, setIsScanModalOpen] = useState<boolean>(false);

  // Authentication & Firebase State
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(true);
  const [isSigningIn, setIsSigningIn] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isDemoMode, setIsDemoMode] = useState<boolean>(false);
  const isDemoModeRef = useRef<boolean>(false);
  const [firestoreError, setFirestoreError] = useState<string | null>(null);

  useEffect(() => {
    isDemoModeRef.current = isDemoMode;
  }, [isDemoMode]);

  // Core Data State
  const [profile, setProfile] = useState<UserProfile>(DEMO_USER_PROFILE);
  const [targets, setTargets] = useState<UserTargets>(DEMO_USER_TARGETS);
  const [meals, setMeals] = useState<MealEntry[]>([]);
  const [waterLogs, setWaterLogs] = useState<WaterLog[]>([]);
  const [workouts, setWorkouts] = useState<WorkoutEntry[]>([]);
  const [savedMeals, setSavedMeals] = useState<SavedMealTemplate[]>([]);
  const [weightLogs, setWeightLogs] = useState<WeightLog[]>([]);

  // Network Online / Offline Detection
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      showToast('Network restored — cloud synchronization active');
    };
    const handleOffline = () => {
      setIsOnline(false);
      showToast('Working offline — entries saved to session');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Transient Toast Notification
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // 1. Initial Connection Diagnostic Test
  useEffect(() => {
    testFirestoreConnection();
  }, []);

  // 2. Real Firebase Auth Observer & Real-time Firestore Synchronization
  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      setIsAuthLoading(false);
      setAuthError(null);

      if (user) {
        setCurrentUser(user);
        setIsDemoMode(false);
        setFirestoreError(null);

        try {
          // A. Load or Initialize Profile in Firestore
          let existingProfile = await fetchUserProfile(user.uid);
          if (!existingProfile) {
            existingProfile = {
              uid: user.uid,
              displayName: user.displayName || 'Tracker User',
              email: user.email || '',
              age: 25,
              ageRange: '18_29',
              isUnder18: false,
              units: 'metric',
              country: 'Nepal',
              timezone: NEPAL_TIMEZONE, // UTC+05:45 default
              dietaryPreferences: ['South Asian home-cooked'],
              activityLevel: 'moderately_active',
              healthGoals: ['Balanced whole foods', 'Daily hydration'],
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            };
            await saveUserProfile(user.uid, existingProfile);
          }
          setProfile(existingProfile);

          // B. Load or Initialize Targets in Firestore
          let existingTargets = await fetchUserTargets(user.uid);
          if (!existingTargets) {
            existingTargets = {
              dailyCalories: 2200,
              proteinGrams: 125,
              carbsGrams: 260,
              fatGrams: 65,
              fiberGrams: 30,
              waterMl: 3000,
              dailySteps: 8500,
              activeMinutes: 45,
              isCustom: false,
            };
            await saveUserTargets(user.uid, existingTargets);
          }
          setTargets(existingTargets);
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : String(err);
          setFirestoreError(msg);
          console.error('Failed to initialize user document:', err);
        }
      } else {
        // User is signed out
        setCurrentUser(null);
        if (!isDemoModeRef.current) {
          setMeals([]);
          setWaterLogs([]);
          setWorkouts([]);
          setSavedMeals([]);
          setWeightLogs([]);
        }
      }
    });

    return () => unsubscribeAuth();
  }, []);

  // 3. Real-time Subscriptions for Authenticated User
  useEffect(() => {
    if (!currentUser) return;

    const unsubs: (() => void)[] = [];

    // Food logs listener
    const unsubFood = subscribeFoodLogs(
      currentUser.uid,
      (liveMeals) => setMeals(liveMeals),
      (err) => setFirestoreError(err.message)
    );
    unsubs.push(unsubFood);

    // Water logs listener
    const unsubWater = subscribeWaterLogs(
      currentUser.uid,
      (liveWater) => setWaterLogs(liveWater),
      (err) => setFirestoreError(err.message)
    );
    unsubs.push(unsubWater);

    // Activity logs listener
    const unsubActivity = subscribeActivityLogs(
      currentUser.uid,
      (liveWorkouts) => setWorkouts(liveWorkouts),
      (err) => setFirestoreError(err.message)
    );
    unsubs.push(unsubActivity);

    // Saved meals listener
    const unsubSaved = subscribeSavedMeals(
      currentUser.uid,
      (liveTemplates) => setSavedMeals(liveTemplates),
      (err) => setFirestoreError(err.message)
    );
    unsubs.push(unsubSaved);

    // Weight logs listener (never inject fake demo logs for real authenticated users)
    const unsubWeight = subscribeWeightLogs(
      currentUser.uid,
      (liveWeights) => setWeightLogs(liveWeights),
      (err) => setFirestoreError(err.message)
    );
    unsubs.push(unsubWeight);

    return () => {
      unsubs.forEach((unsub) => unsub());
    };
  }, [currentUser]);

  // Sign In / Out Handlers
  const handleSignIn = async () => {
    if (isSigningIn) return;
    setIsSigningIn(true);
    setAuthError(null);
    try {
      await loginWithGoogle();
      showToast('Signed in with Google');
    } catch (err: unknown) {
      const fbErr = err as { code?: string; message?: string };
      if (fbErr?.code === 'auth/cancelled-popup-request' || fbErr?.code === 'auth/popup-closed-by-user') {
        console.info('Google sign-in was dismissed or closed by user.');
        setAuthError(null);
      } else if (fbErr?.code === 'auth/popup-blocked') {
        setAuthError('Sign-in popup was blocked by your browser. Please allow popups for this site or explore with Demonstration Mode.');
      } else {
        console.error('Sign-in error:', err);
        const msg = err instanceof Error ? err.message : 'Google sign-in was cancelled or encountered a network error.';
        setAuthError(msg);
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await logoutUser();
      setCurrentUser(null);
      setIsDemoMode(false);
      showToast('Signed out of account');
      setCurrentTab('today');
    } catch (err) {
      console.error('Sign-out error:', err);
    }
  };

  const handleExploreDemo = () => {
    setIsDemoMode(true);
    setProfile(DEMO_USER_PROFILE);
    setTargets(DEMO_USER_TARGETS);
    setMeals(DEMO_MEAL_ENTRIES);
    setWaterLogs(DEMO_WATER_LOGS);
    setWorkouts(DEMO_WORKOUT_ENTRIES);
    setSavedMeals(DEMO_SAVED_MEALS);
    setWeightLogs(DEMO_WEIGHT_LOGS);
    showToast('Loaded demonstration dataset');
  };

  // Meal Handlers
  const handleSaveMeal = async (newMeal: MealEntry) => {
    if (currentUser) {
      try {
        await addFoodLogToFirestore(currentUser.uid, newMeal);
        showToast(`Saved to Firestore: "${newMeal.title}"`);
      } catch (err) {
        setFirestoreError('Failed to write meal to Firestore.');
      }
    } else {
      setMeals([newMeal, ...meals]);
      showToast(`Logged "${newMeal.title}" to ${newMeal.date}`);
    }
    setCurrentTab('today');
  };

  const handleUpdateMeal = async (updatedMeal: MealEntry) => {
    if (currentUser) {
      try {
        await updateFoodLogInFirestore(currentUser.uid, updatedMeal);
        showToast(`Updated in Firestore: "${updatedMeal.title}"`);
      } catch (err) {
        setFirestoreError('Failed to update meal in Firestore.');
      }
    } else {
      setMeals(meals.map((m) => (m.id === updatedMeal.id ? updatedMeal : m)));
      showToast(`Updated "${updatedMeal.title}"`);
    }
  };

  const handleDeleteMeal = async (mealId: string) => {
    if (currentUser) {
      try {
        await deleteFoodLogFromFirestore(currentUser.uid, mealId);
        showToast('Meal deleted from Firestore');
      } catch (err) {
        setFirestoreError('Failed to delete meal.');
      }
    } else {
      setMeals(meals.filter((m) => m.id !== mealId));
      showToast('Meal removed from diary');
    }
    if (activeReviewMeal?.id === mealId) {
      setActiveReviewMeal(null);
    }
  };

  const handleSaveAsTemplate = async (meal: MealEntry) => {
    const template: SavedMealTemplate = {
      id: 'saved_' + Date.now().toString(36),
      userId: currentUser?.uid || profile.uid,
      title: meal.title,
      mealType: meal.mealType,
      foodItems: meal.foodItems,
      totalCalories: meal.totalCalories,
      totalProtein: meal.totalProtein,
      totalCarbs: meal.totalCarbs,
      totalFat: meal.totalFat,
      totalFiber: meal.totalFiber,
      frequencyUsed: 1,
      lastUsedAt: meal.date,
    };

    if (currentUser) {
      try {
        await addSavedMealToFirestore(currentUser.uid, template);
        showToast(`Saved "${meal.title}" to Cloud Templates`);
      } catch (err) {
        setFirestoreError('Failed to save template to Firestore.');
      }
    } else {
      setSavedMeals([template, ...savedMeals]);
      showToast(`Saved "${meal.title}" to Quick Templates`);
    }
  };

  const handleLogSavedMealToDate = async (template: SavedMealTemplate) => {
    const newMeal: MealEntry = {
      id: 'meal_' + Date.now().toString(36),
      userId: currentUser?.uid || profile.uid,
      date: selectedDate,
      mealType: template.mealType,
      title: template.title,
      foodItems: template.foodItems,
      totalCalories: template.totalCalories,
      totalProtein: template.totalProtein,
      totalCarbs: template.totalCarbs,
      totalFat: template.totalFat,
      totalFiber: template.totalFiber,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    if (currentUser) {
      try {
        await addFoodLogToFirestore(currentUser.uid, newMeal);
        await updateSavedMealUsageInFirestore(currentUser.uid, template, selectedDate);
        showToast(`Logged "${template.title}" to ${selectedDate}`);
      } catch (err) {
        setFirestoreError('Failed to log saved meal.');
      }
    } else {
      setMeals([newMeal, ...meals]);
      setSavedMeals(savedMeals.map((t) => (t.id === template.id ? { ...t, frequencyUsed: t.frequencyUsed + 1, lastUsedAt: selectedDate } : t)));
      showToast(`Logged "${template.title}" to ${selectedDate}`);
    }
    setCurrentTab('today');
  };

  const handleDeleteSavedMeal = async (id: string) => {
    if (currentUser) {
      try {
        await deleteSavedMealFromFirestore(currentUser.uid, id);
        showToast('Template deleted from Firestore');
      } catch (err) {
        setFirestoreError('Failed to delete template.');
      }
    } else {
      setSavedMeals(savedMeals.filter((t) => t.id !== id));
      showToast('Template deleted');
    }
  };

  // Water Handlers
  const handleAddWater = async (logData: Omit<WaterLog, 'id' | 'userId'>) => {
    const newLog: WaterLog = {
      ...logData,
      id: 'w_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
      userId: currentUser?.uid || profile.uid,
      createdAt: new Date().toISOString(),
    };

    if (currentUser) {
      try {
        await addWaterLogToFirestore(currentUser.uid, newLog);
        showToast(`Logged +${newLog.amountMl} ml to Firestore`);
      } catch (err) {
        setFirestoreError('Failed to write water log.');
      }
    } else {
      setWaterLogs([newLog, ...waterLogs]);
      showToast(`Logged +${newLog.amountMl} ml water`);
    }
  };

  const handleUpdateWaterLog = async (updatedLog: WaterLog) => {
    if (currentUser) {
      try {
        await updateWaterLogInFirestore(currentUser.uid, updatedLog);
        showToast(`Updated water log in Firestore`);
      } catch (err) {
        setFirestoreError('Failed to update water log in Firestore.');
      }
    } else {
      setWaterLogs(waterLogs.map((w) => (w.id === updatedLog.id ? updatedLog : w)));
      showToast('Updated water entry');
    }
  };

  const handleDeleteWaterLog = async (id: string) => {
    if (currentUser) {
      try {
        await deleteWaterLogFromFirestore(currentUser.uid, id);
        showToast('Water log deleted from Firestore');
      } catch (err) {
        setFirestoreError('Failed to delete water log.');
      }
    } else {
      setWaterLogs(waterLogs.filter((w) => w.id !== id));
      showToast('Water entry removed');
    }
  };

  // Workout Handlers
  const handleSaveWorkout = async (newWorkout: WorkoutEntry) => {
    const formatted: WorkoutEntry = {
      ...newWorkout,
      userId: currentUser?.uid || profile.uid,
      id: newWorkout.id || 'wo_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
    };

    if (currentUser) {
      try {
        await addActivityLogToFirestore(currentUser.uid, formatted);
        showToast(`Saved workout to Firestore`);
      } catch (err) {
        setFirestoreError('Failed to save workout to Firestore.');
      }
    } else {
      setWorkouts([formatted, ...workouts]);
      showToast(`Workout "${formatted.title}" logged`);
    }
  };

  const handleUpdateWorkout = async (updatedWorkout: WorkoutEntry) => {
    if (currentUser) {
      try {
        await updateActivityLogInFirestore(currentUser.uid, updatedWorkout);
        showToast(`Updated workout in Firestore`);
      } catch (err) {
        setFirestoreError('Failed to update workout in Firestore.');
      }
    } else {
      setWorkouts(workouts.map((w) => (w.id === updatedWorkout.id ? updatedWorkout : w)));
      showToast(`Workout "${updatedWorkout.title}" updated`);
    }
  };

  const handleDeleteWorkout = async (id: string) => {
    if (currentUser) {
      try {
        await deleteActivityLogFromFirestore(currentUser.uid, id);
        showToast('Workout deleted from Firestore');
      } catch (err) {
        setFirestoreError('Failed to delete workout.');
      }
    } else {
      setWorkouts(workouts.filter((w) => w.id !== id));
      showToast('Workout entry removed');
    }
  };

  // Profile and Targets Handlers
  const handleSaveProfile = async (updated: UserProfile) => {
    setProfile(updated);
    if (currentUser) {
      try {
        await saveUserProfile(currentUser.uid, updated);
        showToast('Profile saved to Firestore');
      } catch (err) {
        setFirestoreError('Failed to save profile to Firestore.');
      }
    } else {
      showToast('Profile updated');
    }
    setCurrentTab('settings');
  };

  const handleUpdateTargets = async (newTargets: UserTargets) => {
    setTargets(newTargets);
    if (currentUser) {
      try {
        await saveUserTargets(currentUser.uid, newTargets);
        showToast('Targets saved to Firestore');
      } catch (err) {
        setFirestoreError('Failed to save targets to Firestore.');
      }
    } else {
      showToast('Targets updated');
    }
  };

  // Weight & Profile Metric Handlers
  const handleQuickLogWeight = async (
    weightKg: number,
    dateStr?: string,
    profileOverride?: UserProfile
  ) => {
    const activeProfile = profileOverride || profile;
    const date = dateStr || getTodayDateString(activeProfile.timezone || NEPAL_TIMEZONE);
    const calculatedBmi = activeProfile?.heightCm ? calculateBmi(weightKg, activeProfile.heightCm) : undefined;
    const existingForDate = weightLogs.find((l) => l.date === date);
    const isImperial = activeProfile.units === 'imperial';

    const newLog: WeightLog = {
      id: existingForDate?.id || `wl_${date.replace(/-/g, '')}_${Date.now().toString(36)}`,
      userId: currentUser?.uid || activeProfile.uid || 'guest_user',
      date,
      weightKg,
      weightReported: isImperial ? kgToLbs(weightKg) : weightKg,
      weightUnit: isImperial ? 'lbs' : 'kg',
      bmi: calculatedBmi || undefined,
      createdAt: existingForDate?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    if (currentUser) {
      try {
        await addWeightLogToFirestore(currentUser.uid, newLog);
      } catch (err) {
        console.error('Failed to write weight log to Firestore:', err);
        setFirestoreError('Failed to save weight log to Firestore.');
      }
    } else {
      setWeightLogs((prev) => {
        const idx = prev.findIndex((l) => l.date === date);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = newLog;
          return copy;
        }
        return [...prev, newLog].sort((a, b) => b.date.localeCompare(a.date));
      });
    }

    // Update profile weight without losing any override fields (such as heightCm)
    const updatedProfile: UserProfile = {
      ...activeProfile,
      weightKg,
      updatedAt: new Date().toISOString(),
    };
    setProfile(updatedProfile);
    if (currentUser) {
      try {
        await saveUserProfile(currentUser.uid, updatedProfile);
      } catch (err) {
        console.error('Failed to sync updated profile weight:', err);
        setFirestoreError('Failed to sync updated profile weight.');
      }
    }

    showToast(`Weight recorded: ${weightKg} kg (BMI ${calculatedBmi ? calculatedBmi.toFixed(1) : '—'})`);
  };

  const handleSaveProfileWeightAndHeight = async (weightKg: number, heightCm: number) => {
    const updatedProfile: UserProfile = {
      ...profile,
      weightKg,
      heightCm,
      updatedAt: new Date().toISOString(),
    };
    await handleQuickLogWeight(weightKg, undefined, updatedProfile);
  };

  const handleUpdateGoalWeight = async (goalWeightKg: number) => {
    const updatedTargets: UserTargets = {
      ...targets,
      goalWeightKg,
      isCustom: true,
    };
    await handleUpdateTargets(updatedTargets);
    showToast(`Goal weight set to ${goalWeightKg} kg`);
  };

  const handleDeleteAllData = async () => {
    if (currentUser) {
      try {
        await purgeAllUserDataFromFirestore(currentUser.uid);
        setMeals([]);
        setWaterLogs([]);
        setWorkouts([]);
        setSavedMeals([]);
        setWeightLogs([]);
        showToast('All Firestore account documents purged.');
      } catch (err) {
        setFirestoreError('Failed to purge Firestore data.');
      }
    } else {
      setMeals([]);
      setWaterLogs([]);
      setWorkouts([]);
      setSavedMeals([]);
      setWeightLogs([]);
      showToast('All local demonstration records purged.');
    }
    setCurrentTab('today');
  };

  if (isAuthLoading) {
    return (
      <div className="min-h-screen bg-[#F5F5F3] text-[#171717] flex flex-col items-center justify-center font-sans">
        <div className="w-12 h-12 rounded-2xl bg-[#0B8062] flex items-center justify-center text-white font-semibold text-xl mb-4 shadow-xs select-none">
          K
        </div>
        <div className="w-5 h-5 border-2 border-[#0B8062] border-t-transparent rounded-full animate-spin mb-2" />
        <p className="text-xs text-[#6B6B6B]">Connecting to secure account session...</p>
      </div>
    );
  }

  // Signed Out Screen (Screen 1)
  if (!currentUser && !isDemoMode) {
    return (
      <div className="min-h-screen bg-[#F5F5F3] text-[#171717] flex flex-col font-sans">
        <AuthWelcomeScreen
          onSignIn={handleSignIn}
          onExploreDemo={handleExploreDemo}
          isLoading={isSigningIn}
          errorMessage={authError}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F5F3] text-[#171717] flex flex-col font-sans selection:bg-[#19B58A] selection:text-white">
      {/* Strict 3-zone Top Bar Contract */}
      <TopBar
        currentTab={currentTab}
        onSelectTab={(tab) => setCurrentTab(tab)}
        onOpenAddFood={() => {
          setAddFoodMealType(undefined);
          setAddFoodDefaultTab('search');
          setCurrentTab('add_food');
        }}
        onOpenScanFood={() => setIsScanModalOpen(true)}
        isAuthenticated={!!currentUser || isDemoMode}
        onToggleAuth={currentUser ? handleSignOut : handleSignIn}
        userName={currentUser?.displayName?.split(' ')[0] || (isDemoMode ? 'Demo User' : 'Guest')}
      />

      {/* Offline Status Alert Banner */}
      {!isOnline && (
        <div
          role="status"
          aria-live="polite"
          className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-center text-xs text-amber-800 flex items-center justify-center gap-2"
        >
          <CloudOff className="w-4 h-4 text-amber-600 shrink-0" />
          <span>
            <strong>Offline Mode:</strong> Application shell is active. Cloud Firestore sync and Gemini photo analysis require an active network. Session entries will sync when reconnected.
          </span>
        </div>
      )}

      {/* Firestore Error Alert (if permission denied or network failure) */}
      {firestoreError && (
        <div className="max-w-2xl mx-auto px-4 pt-3">
          <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 flex items-start justify-between gap-3 text-xs text-rose-800">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <strong className="block text-rose-900">Database Access Event:</strong>
                <p className="font-mono text-[11px] mt-0.5 break-all">{firestoreError}</p>
              </div>
            </div>
            <button
              onClick={() => setFirestoreError(null)}
              className="text-rose-600 hover:text-rose-800 text-xs px-2 py-0.5 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Main Screen Content Body */}
      <main className="flex-1 w-full max-w-6xl mx-auto pt-2">
        {/* Screen 3: Today Dashboard */}
        {currentTab === 'today' && (
          <TodayDashboardScreen
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
            meals={meals}
            waterLogs={waterLogs}
            workouts={workouts}
            targets={targets}
            onOpenAddFood={(mealType, defaultTab = 'search') => {
              setAddFoodMealType(mealType);
              setAddFoodDefaultTab(defaultTab);
              setCurrentTab('add_food');
            }}
            onOpenPhotoReview={(photoSrc, mealType) => {
              if (mealType) setAddFoodMealType(mealType);
              setPhotoReviewSrc(photoSrc);
              setReviewReturnTab('today');
              setCurrentTab('photo_review');
            }}
            onOpenScanFood={() => setIsScanModalOpen(true)}
            onQuickAddWater={(amountMl) => {
              handleAddWater({
                date: selectedDate,
                amountMl,
                reportedAmount: amountMl,
                reportedUnit: 'ml',
                time: new Date().toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' }),
                notes: 'Quick logged from Today dashboard',
              });
            }}
            onOpenWaterTracker={() => {
              setWaterActivitySubTab('water');
              setCurrentTab('water_activity');
            }}
            onOpenWorkoutTracker={() => {
              setWaterActivitySubTab('workout');
              setCurrentTab('water_activity');
            }}
            onOpenMealDetails={(meal) => {
              setActiveReviewMeal(meal);
              setReviewReturnTab('today');
              setCurrentTab('meal_review');
            }}
            onDeleteMeal={handleDeleteMeal}
            onEndDay={() => setCurrentTab('daily_report')}
          />
        )}

        {/* Screen 6: Food Diary History */}
        {currentTab === 'diary' && (
          <DiaryHistoryScreen
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
            meals={meals}
            onOpenMealDetails={(meal) => {
              setActiveReviewMeal(meal);
              setReviewReturnTab('diary');
              setCurrentTab('meal_review');
            }}
            onOpenAddFood={() => {
              setAddFoodMealType(undefined);
              setAddFoodDefaultTab('search');
              setCurrentTab('add_food');
            }}
            onDeleteMeal={handleDeleteMeal}
          />
        )}

        {/* Screen 4: Add Food (Natural Text & Photo Analysis) */}
        {currentTab === 'add_food' && (
          <AddFoodScreen
            selectedDate={selectedDate}
            initialMealType={addFoodMealType}
            initialTab={addFoodDefaultTab}
            onSaveMeal={handleSaveMeal}
            onOpenPhotoReview={(photoSrc) => {
              setPhotoReviewSrc(photoSrc);
              setCurrentTab('photo_review');
            }}
            onCancel={() => setCurrentTab(reviewReturnTab)}
          />
        )}

        {/* Dedicated Screen: Photo Analysis Candidate Review */}
        {currentTab === 'photo_review' && (
          <PhotoAnalysisReviewScreen
            photoSrc={photoReviewSrc}
            selectedDate={selectedDate}
            initialMealType={addFoodMealType}
            onConfirmMeal={(meal) => {
              handleSaveMeal(meal);
              setCurrentTab('today');
            }}
            onRetake={() => setCurrentTab('add_food')}
            onSwitchToManual={() => setCurrentTab('add_food')}
          />
        )}

        {/* Screen 5: Meal Details & Estimate Review */}
        {currentTab === 'meal_review' && activeReviewMeal && (
          <MealReviewScreen
            meal={activeReviewMeal}
            onUpdateMeal={handleUpdateMeal}
            onDeleteMeal={handleDeleteMeal}
            onSaveAsTemplate={handleSaveAsTemplate}
            onBack={() => setCurrentTab(reviewReturnTab)}
          />
        )}

        {/* Screen 7 & 8: Water & Activity */}
        {currentTab === 'water_activity' && (
          <div>
            {/* Segmented Sub-control */}
            <div className="max-w-md mx-auto px-4 pt-2 pb-1">
              <div className="grid grid-cols-2 gap-1 p-1 bg-white border border-[#EAEAE7] rounded-xl mb-3 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
                <button
                  onClick={() => setWaterActivitySubTab('water')}
                  className={`flex items-center justify-center gap-2 py-2 text-xs font-semibold rounded-lg transition cursor-pointer ${
                    waterActivitySubTab === 'water'
                      ? 'bg-[#19B58A] text-white shadow-sm'
                      : 'text-[#777777] hover:text-[#171717]'
                  }`}
                >
                  <Droplets className="w-3.5 h-3.5" />
                  <span>Hydration</span>
                </button>
                <button
                  onClick={() => setWaterActivitySubTab('workout')}
                  className={`flex items-center justify-center gap-2 py-2 text-xs font-semibold rounded-lg transition cursor-pointer ${
                    waterActivitySubTab === 'workout'
                      ? 'bg-[#19B58A] text-white shadow-sm'
                      : 'text-[#777777] hover:text-[#171717]'
                  }`}
                >
                  <Dumbbell className="w-3.5 h-3.5" />
                  <span>Workouts &amp; Steps</span>
                </button>
              </div>
            </div>

            {waterActivitySubTab === 'water' ? (
              <WaterTrackerScreen
                selectedDate={selectedDate}
                onSelectDate={setSelectedDate}
                waterLogs={waterLogs}
                waterTargetMl={targets.waterMl || 3000}
                onAddWater={handleAddWater}
                onUpdateWaterLog={handleUpdateWaterLog}
                onDeleteWaterLog={handleDeleteWaterLog}
                onUpdateWaterTarget={(newTargetMl) =>
                  handleUpdateTargets({ ...targets, waterMl: newTargetMl, isCustom: true })
                }
                onBack={() => setCurrentTab('today')}
              />
            ) : (
              <ActivityWorkoutScreen
                selectedDate={selectedDate}
                onSelectDate={setSelectedDate}
                workouts={workouts}
                onSaveWorkout={handleSaveWorkout}
                onUpdateWorkout={handleUpdateWorkout}
                onDeleteWorkout={handleDeleteWorkout}
                onBack={() => setCurrentTab('today')}
              />
            )}
          </div>
        )}

        {/* Screen 9: Daily Report (End-of-day Flow) */}
        {currentTab === 'daily_report' && (
          <DailyReportScreen
            date={selectedDate}
            meals={meals}
            waterLogs={waterLogs}
            workouts={workouts}
            targets={targets}
            onBack={() => setCurrentTab('today')}
          />
        )}

        {/* Screen 10: Weekly & Monthly Summaries */}
        {currentTab === 'reports' && (
          <SummariesScreen
            meals={meals}
            waterLogs={waterLogs}
            workouts={workouts}
            targets={targets}
            profile={profile}
            weightLogs={weightLogs}
            onQuickLogWeight={handleQuickLogWeight}
            onSaveToProfile={handleSaveProfileWeightAndHeight}
            onUpdateGoalWeight={handleUpdateGoalWeight}
          />
        )}

        {/* Screen 11: Saved Meals & Quick Templates */}
        {currentTab === 'saved_meals' && (
          <SavedMealsScreen
            savedMeals={savedMeals}
            onLogSavedMealToDate={handleLogSavedMealToDate}
            onDeleteSavedMeal={handleDeleteSavedMeal}
            selectedDate={selectedDate}
          />
        )}

        {/* Screen 12: Settings & Privacy */}
        {currentTab === 'settings' && (
          <SettingsPrivacyScreen
            profile={profile}
            targets={targets}
            meals={meals}
            waterLogs={waterLogs}
            workouts={workouts}
            savedMeals={savedMeals}
            onUpdateTargets={handleUpdateTargets}
            onOpenProfileSetup={() => setCurrentTab('profile_setup')}
            onSaveToProfile={handleSaveProfileWeightAndHeight}
            onQuickLogWeight={handleQuickLogWeight}
            onNavigateToSummaries={() => setCurrentTab('reports')}
            onSignOut={handleSignOut}
            onDeleteAllData={handleDeleteAllData}
            isOnline={isOnline}
          />
        )}

        {/* Screen 2: First-time Setup & Profile Screen */}
        {currentTab === 'profile_setup' && (
          <ProfileSetupScreen
            initialProfile={profile}
            onSaveProfile={handleSaveProfile}
            onCancel={() => setCurrentTab('settings')}
          />
        )}
      </main>

      {/* Mobile Ergonomic Bottom Tab Bar */}
      <BottomNav
        currentTab={currentTab}
        onSelectTab={(tab) => setCurrentTab(tab)}
        onOpenAddFood={() => {
          setAddFoodMealType(undefined);
          setAddFoodDefaultTab('search');
          setCurrentTab('add_food');
        }}
        onOpenScanFood={() => setIsScanModalOpen(true)}
      />

      {/* Global Interactive Scan Food Viewfinder Modal */}
      <ScanFoodModal
        isOpen={isScanModalOpen}
        onClose={() => setIsScanModalOpen(false)}
        defaultMealType={addFoodMealType || 'lunch'}
        onPhotoSelected={(photoSrc, mealType) => {
          setAddFoodMealType(mealType);
          setPhotoReviewSrc(photoSrc);
          setReviewReturnTab('today');
          setCurrentTab('photo_review');
        }}
        onSwitchToVoice={() => {
          setAddFoodDefaultTab('voice');
          setCurrentTab('add_food');
        }}
      />

      {/* Floating Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 bg-[#171717] text-white text-xs px-4 py-2.5 rounded-xl shadow-lg flex items-center gap-2 animate-fade-in"
        >
          <Sparkles className="w-3.5 h-3.5 text-[#19B58A]" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}

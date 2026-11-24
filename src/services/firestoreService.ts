import {
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  deleteDoc,
  onSnapshot,
  query,
  where,
  writeBatch,
} from 'firebase/firestore';
import { UserProfile, UserTargets, MealEntry, WaterLog, WorkoutEntry, SavedMealTemplate, WeightLog } from '../types';
import { db, handleFirestoreError, OperationType } from '../firebase';

/**
 * Service to manage real persistent Firestore data scoped strictly by authenticated userId.
 */

export const FIRESTORE_SAFE_BATCH_LIMIT = 450;

export function chunkArray<T>(items: T[], chunkSize: number = FIRESTORE_SAFE_BATCH_LIMIT): T[][] {
  const safeSize = Math.max(1, Math.floor(chunkSize));
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += safeSize) {
    chunks.push(items.slice(i, i + safeSize));
  }
  return chunks;
}

function logSnapshotError(error: Error, path: string, onError?: (err: Error) => void) {
  console.error(`Firestore snapshot error at ${path}:`, error.message);
  if (onError) {
    onError(error);
  }
}

/**
 * Recursively sanitizes any payload destined for Firestore by stripping keys with undefined values.
 * Firestore throws an invalid-argument error if any property (including nested) is undefined.
 */
export function cleanForFirestore<T>(data: T): T {
  if (data === null || data === undefined) {
    return data;
  }
  if (Array.isArray(data)) {
    return data
      .filter((item) => item !== undefined)
      .map((item) => cleanForFirestore(item)) as unknown as T;
  }
  if (typeof data === 'object') {
    if (data instanceof Date) {
      return data;
    }
    const result: Record<string, any> = {};
    for (const [key, val] of Object.entries(data)) {
      if (val !== undefined) {
        result[key] = cleanForFirestore(val);
      }
    }
    return result as T;
  }
  return data;
}

// User Profile Operations
export async function fetchUserProfile(userId: string): Promise<UserProfile | null> {
  const path = `users/${userId}/profile/info`;
  try {
    const snap = await getDoc(doc(db, 'users', userId, 'profile', 'info'));
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserProfile(userId: string, profile: UserProfile): Promise<void> {
  const path = `users/${userId}/profile/info`;
  try {
    await setDoc(doc(db, 'users', userId, 'profile', 'info'), cleanForFirestore({
      ...profile,
      userId,
      updatedAt: new Date().toISOString(),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// User Targets Operations
export async function fetchUserTargets(userId: string): Promise<UserTargets | null> {
  const path = `users/${userId}/targets/current`;
  try {
    const snap = await getDoc(doc(db, 'users', userId, 'targets', 'current'));
    if (snap.exists()) {
      return snap.data() as UserTargets;
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserTargets(userId: string, targets: UserTargets): Promise<void> {
  const path = `users/${userId}/targets/current`;
  try {
    await setDoc(doc(db, 'users', userId, 'targets', 'current'), cleanForFirestore({
      ...targets,
      userId,
      updatedAt: new Date().toISOString(),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// Food Logs Real-Time Subscription
export function subscribeFoodLogs(
  userId: string,
  onUpdate: (meals: MealEntry[]) => void,
  onError?: (err: Error) => void
) {
  const path = `users/${userId}/food_logs`;
  const colRef = collection(db, 'users', userId, 'food_logs');
  return onSnapshot(
    colRef,
    (snapshot) => {
      const items: MealEntry[] = [];
      snapshot.forEach((d) => items.push(d.data() as MealEntry));
      // Sort newest first
      items.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      onUpdate(items);
    },
    (error) => {
      logSnapshotError(error, path, onError);
    }
  );
}

/**
 * Persistence-boundary validation for MealEntry records.
 * Prevents rejected/non-food scan outputs, empty meals, unconfirmed unresolved AI items,
 * and raw base64 images from ever being persisted to the diary.
 */
export function validateMealForPersistence(meal: MealEntry): { valid: boolean; reason?: string } {
  if (!meal || typeof meal !== 'object') {
    return { valid: false, reason: 'Meal payload is missing.' };
  }
  if (
    meal.imageValidationStatus &&
    meal.imageValidationStatus !== 'food_detected'
  ) {
    return {
      valid: false,
      reason: `Cannot persist meal with non-food or unresolved image status (${meal.imageValidationStatus}).`,
    };
  }
  if (!Array.isArray(meal.foodItems) || meal.foodItems.length === 0) {
    return { valid: false, reason: 'Meal must contain at least one confirmed food item.' };
  }
  const unresolvedPending = meal.foodItems.filter(
    (item) => item.dbMatchStatus === 'unresolved' && item.requiresConfirmation
  );
  if (unresolvedPending.length > 0) {
    return {
      valid: false,
      reason: `Meal contains ${unresolvedPending.length} unresolved food item(s) requiring user confirmation or database matching before saving.`,
    };
  }
  if (
    !Number.isFinite(meal.totalCalories) ||
    meal.totalCalories < 0 ||
    !Number.isFinite(meal.totalProtein) ||
    meal.totalProtein < 0 ||
    !Number.isFinite(meal.totalCarbs) ||
    meal.totalCarbs < 0 ||
    !Number.isFinite(meal.totalFat) ||
    meal.totalFat < 0
  ) {
    return { valid: false, reason: 'Meal totals contain invalid or negative nutrition values.' };
  }
  return { valid: true };
}

/**
 * Strips any raw base64 photo data URL defensively before persistence (Zero Raw Image Retention).
 */
export function sanitizeMealForPersistence(meal: MealEntry): MealEntry {
  const { photoUrl, ...rest } = meal;
  const safePhotoUrl =
    typeof photoUrl === 'string' && photoUrl.startsWith('data:') ? undefined : photoUrl;
  return {
    ...rest,
    ...(safePhotoUrl ? { photoUrl: safePhotoUrl } : {}),
  };
}

export async function addFoodLogToFirestore(userId: string, meal: MealEntry): Promise<void> {
  const check = validateMealForPersistence(meal);
  if (!check.valid) {
    throw new Error(check.reason || 'Invalid meal payload rejected before persistence.');
  }
  const safeMeal = sanitizeMealForPersistence(meal);
  const docId = safeMeal.idempotencyKey || safeMeal.id;
  const path = `users/${userId}/food_logs/${docId}`;
  try {
    await setDoc(doc(db, 'users', userId, 'food_logs', docId), cleanForFirestore({
      ...safeMeal,
      id: docId,
      userId,
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateFoodLogInFirestore(userId: string, meal: MealEntry): Promise<void> {
  const check = validateMealForPersistence(meal);
  if (!check.valid) {
    throw new Error(check.reason || 'Invalid meal update rejected before persistence.');
  }
  const safeMeal = sanitizeMealForPersistence(meal);
  const path = `users/${userId}/food_logs/${safeMeal.id}`;
  try {
    await setDoc(doc(db, 'users', userId, 'food_logs', safeMeal.id), cleanForFirestore({
      ...safeMeal,
      userId,
    }), { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteFoodLogFromFirestore(userId: string, mealId: string): Promise<void> {
  const path = `users/${userId}/food_logs/${mealId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'food_logs', mealId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Water Logs Real-Time Subscription
export function subscribeWaterLogs(
  userId: string,
  onUpdate: (logs: WaterLog[]) => void,
  onError?: (err: Error) => void
) {
  const path = `users/${userId}/water_logs`;
  const colRef = collection(db, 'users', userId, 'water_logs');
  return onSnapshot(
    colRef,
    (snapshot) => {
      const items: WaterLog[] = [];
      snapshot.forEach((d) => items.push(d.data() as WaterLog));
      onUpdate(items);
    },
    (error) => {
      logSnapshotError(error, path, onError);
    }
  );
}

export async function addWaterLogToFirestore(userId: string, log: WaterLog): Promise<void> {
  const path = `users/${userId}/water_logs/${log.id}`;
  try {
    await setDoc(doc(db, 'users', userId, 'water_logs', log.id), cleanForFirestore({
      ...log,
      userId,
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateWaterLogInFirestore(userId: string, log: WaterLog): Promise<void> {
  const path = `users/${userId}/water_logs/${log.id}`;
  try {
    await setDoc(doc(db, 'users', userId, 'water_logs', log.id), cleanForFirestore({
      ...log,
      userId,
      updatedAt: new Date().toISOString(),
    }), { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteWaterLogFromFirestore(userId: string, logId: string): Promise<void> {
  const path = `users/${userId}/water_logs/${logId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'water_logs', logId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Activity & Workout Logs Real-Time Subscription
export function subscribeActivityLogs(
  userId: string,
  onUpdate: (workouts: WorkoutEntry[]) => void,
  onError?: (err: Error) => void
) {
  const path = `users/${userId}/activity_logs`;
  const colRef = collection(db, 'users', userId, 'activity_logs');
  return onSnapshot(
    colRef,
    (snapshot) => {
      const items: WorkoutEntry[] = [];
      snapshot.forEach((d) => items.push(d.data() as WorkoutEntry));
      items.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      onUpdate(items);
    },
    (error) => {
      logSnapshotError(error, path, onError);
    }
  );
}

export async function addActivityLogToFirestore(userId: string, workout: WorkoutEntry): Promise<void> {
  const path = `users/${userId}/activity_logs/${workout.id}`;
  try {
    await setDoc(doc(db, 'users', userId, 'activity_logs', workout.id), cleanForFirestore({
      ...workout,
      userId,
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateActivityLogInFirestore(userId: string, workout: WorkoutEntry): Promise<void> {
  const path = `users/${userId}/activity_logs/${workout.id}`;
  try {
    await setDoc(doc(db, 'users', userId, 'activity_logs', workout.id), cleanForFirestore({
      ...workout,
      userId,
      updatedAt: new Date().toISOString(),
    }), { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteActivityLogFromFirestore(userId: string, workoutId: string): Promise<void> {
  const path = `users/${userId}/activity_logs/${workoutId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'activity_logs', workoutId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Saved Meals Subscription
export function subscribeSavedMeals(
  userId: string,
  onUpdate: (templates: SavedMealTemplate[]) => void,
  onError?: (err: Error) => void
) {
  const path = `users/${userId}/saved_meals`;
  const colRef = collection(db, 'users', userId, 'saved_meals');
  return onSnapshot(
    colRef,
    (snapshot) => {
      const items: SavedMealTemplate[] = [];
      snapshot.forEach((d) => items.push(d.data() as SavedMealTemplate));
      onUpdate(items);
    },
    (error) => {
      logSnapshotError(error, path, onError);
    }
  );
}

export async function addSavedMealToFirestore(userId: string, template: SavedMealTemplate): Promise<void> {
  const path = `users/${userId}/saved_meals/${template.id}`;
  try {
    await setDoc(doc(db, 'users', userId, 'saved_meals', template.id), cleanForFirestore({
      ...template,
      userId,
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteSavedMealFromFirestore(userId: string, templateId: string): Promise<void> {
  const path = `users/${userId}/saved_meals/${templateId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'saved_meals', templateId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function updateSavedMealUsageInFirestore(
  userId: string,
  template: SavedMealTemplate,
  lastUsedAt: string
): Promise<void> {
  const path = `users/${userId}/saved_meals/${template.id}`;
  try {
    await setDoc(
      doc(db, 'users', userId, 'saved_meals', template.id),
      cleanForFirestore({
        ...template,
        userId,
        frequencyUsed: (template.frequencyUsed || 0) + 1,
        lastUsedAt,
      }),
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// Weight Logs Real-Time Subscription
export function subscribeWeightLogs(
  userId: string,
  onUpdate: (logs: WeightLog[]) => void,
  onError?: (err: Error) => void
) {
  const path = `users/${userId}/weight_logs`;
  const colRef = collection(db, 'users', userId, 'weight_logs');
  return onSnapshot(
    colRef,
    (snapshot) => {
      const items: WeightLog[] = [];
      snapshot.forEach((d) => items.push(d.data() as WeightLog));
      // Sort newest first
      items.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
      onUpdate(items);
    },
    (error) => {
      logSnapshotError(error, path, onError);
    }
  );
}

export async function addWeightLogToFirestore(userId: string, log: WeightLog): Promise<void> {
  const path = `users/${userId}/weight_logs/${log.id}`;
  try {
    await setDoc(doc(db, 'users', userId, 'weight_logs', log.id), cleanForFirestore({
      ...log,
      userId,
      updatedAt: new Date().toISOString(),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateWeightLogInFirestore(userId: string, log: WeightLog): Promise<void> {
  const path = `users/${userId}/weight_logs/${log.id}`;
  try {
    await setDoc(doc(db, 'users', userId, 'weight_logs', log.id), cleanForFirestore({
      ...log,
      userId,
      updatedAt: new Date().toISOString(),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteWeightLogFromFirestore(userId: string, logId: string): Promise<void> {
  const path = `users/${userId}/weight_logs/${logId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'weight_logs', logId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Safe Account Purge (chunks deletes to respect Firestore 500-op batch limit)
export async function purgeAllUserDataFromFirestore(userId: string): Promise<void> {
  try {
    const subcollections = ['food_logs', 'water_logs', 'activity_logs', 'saved_meals', 'weight_logs', 'daily_summaries'];
    for (const sub of subcollections) {
      const snap = await getDocs(collection(db, 'users', userId, sub));
      const docRefs = snap.docs.map((docSnap) => docSnap.ref);
      for (const batchRefs of chunkArray(docRefs, FIRESTORE_SAFE_BATCH_LIMIT)) {
        const batch = writeBatch(db);
        batchRefs.forEach((ref) => batch.delete(ref));
        await batch.commit();
      }
    }
    await deleteDoc(doc(db, 'users', userId, 'profile', 'info'));
    await deleteDoc(doc(db, 'users', userId, 'targets', 'current'));
  } catch (error) {
    console.error('Failed to purge user data:', error);
    throw error;
  }
}

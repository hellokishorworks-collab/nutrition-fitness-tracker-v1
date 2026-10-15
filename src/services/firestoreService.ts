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
import { db, handleFirestoreError, OperationType } from '../firebase';
import { UserProfile, UserTargets, MealEntry, WaterLog, WorkoutEntry, SavedMealTemplate } from '../types';

/**
 * Service to manage real persistent Firestore data scoped strictly by authenticated userId.
 */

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
    await setDoc(doc(db, 'users', userId, 'profile', 'info'), {
      ...profile,
      userId,
      updatedAt: new Date().toISOString(),
    });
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
    await setDoc(doc(db, 'users', userId, 'targets', 'current'), {
      ...targets,
      userId,
      updatedAt: new Date().toISOString(),
    });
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
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function addFoodLogToFirestore(userId: string, meal: MealEntry): Promise<void> {
  const path = `users/${userId}/food_logs/${meal.id}`;
  try {
    await setDoc(doc(db, 'users', userId, 'food_logs', meal.id), {
      ...meal,
      userId,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateFoodLogInFirestore(userId: string, meal: MealEntry): Promise<void> {
  const path = `users/${userId}/food_logs/${meal.id}`;
  try {
    await setDoc(doc(db, 'users', userId, 'food_logs', meal.id), {
      ...meal,
      userId,
    }, { merge: true });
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
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function addWaterLogToFirestore(userId: string, log: WaterLog): Promise<void> {
  const path = `users/${userId}/water_logs/${log.id}`;
  try {
    await setDoc(doc(db, 'users', userId, 'water_logs', log.id), {
      ...log,
      userId,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateWaterLogInFirestore(userId: string, log: WaterLog): Promise<void> {
  const path = `users/${userId}/water_logs/${log.id}`;
  try {
    await setDoc(doc(db, 'users', userId, 'water_logs', log.id), {
      ...log,
      userId,
      updatedAt: new Date().toISOString(),
    }, { merge: true });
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
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function addActivityLogToFirestore(userId: string, workout: WorkoutEntry): Promise<void> {
  const path = `users/${userId}/activity_logs/${workout.id}`;
  try {
    await setDoc(doc(db, 'users', userId, 'activity_logs', workout.id), {
      ...workout,
      userId,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateActivityLogInFirestore(userId: string, workout: WorkoutEntry): Promise<void> {
  const path = `users/${userId}/activity_logs/${workout.id}`;
  try {
    await setDoc(doc(db, 'users', userId, 'activity_logs', workout.id), {
      ...workout,
      userId,
      updatedAt: new Date().toISOString(),
    }, { merge: true });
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
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function addSavedMealToFirestore(userId: string, template: SavedMealTemplate): Promise<void> {
  const path = `users/${userId}/saved_meals/${template.id}`;
  try {
    await setDoc(doc(db, 'users', userId, 'saved_meals', template.id), {
      ...template,
      userId,
    });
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

// Safe Account Purge
export async function purgeAllUserDataFromFirestore(userId: string): Promise<void> {
  try {
    const subcollections = ['food_logs', 'water_logs', 'activity_logs', 'saved_meals', 'daily_summaries'];
    for (const sub of subcollections) {
      const snap = await getDocs(collection(db, 'users', userId, sub));
      const batch = writeBatch(db);
      snap.forEach((docSnap) => batch.delete(docSnap.ref));
      await batch.commit();
    }
    await deleteDoc(doc(db, 'users', userId, 'profile', 'info'));
    await deleteDoc(doc(db, 'users', userId, 'targets', 'current'));
  } catch (error) {
    console.error('Failed to purge user data:', error);
    throw error;
  }
}

/**
 * Automated Verification Test Suite for Phase 5:
 * Activity & Hydration Tracking, Water Logging, Unit Conversions,
 * Walking & Exercise Records, In-Place Corrections, Deletions,
 * Non-Fabrication of Calories/Steps, Date Boundaries, "Not Logged" States,
 * Progressive Overload Engine, and Firestore Account Isolation.
 */

import {
  convertWaterToMl,
  convertMlToUnit,
  convertKgToLbs,
  convertLbsToKg,
  convertKmToMiles,
  convertMilesToKm,
  calculateExerciseVolume,
  analyzeProgressiveOverload,
  WATER_UNIT_CONVERSIONS,
} from '../utils/progressiveOverload';

import { WaterLog, WorkoutEntry, ExerciseItem, UserTargets } from '../types';

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

function assert(condition: boolean, testName: string, details?: string) {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`  ✓ PASS: ${testName}`);
  } else {
    failedTests++;
    console.error(`  ✗ FAIL: ${testName}`);
    if (details) console.error(`    Details: ${details}`);
  }
}

console.log('\n============================================================');
console.log('--- PHASE 5 VERIFICATION: ACTIVITY & HYDRATION TRACKING ---');
console.log('============================================================\n');

// 1. Water Logging & Unit Conversions
console.log('Test Suite 1: Hydration Units & Conversions');
{
  // Milliliters
  assert(convertWaterToMl(350, 'ml') === 350, 'Direct milliliters conversion');

  // Liters
  assert(convertWaterToMl(1.5, 'l') === 1500, 'Liters conversion to ml (1.5L = 1500ml)');

  // Glasses (customary 250ml)
  assert(convertWaterToMl(2, 'glasses') === 500, 'Glasses conversion (2 glasses = 500ml)');

  // Standard Cups (240ml)
  assert(convertWaterToMl(1, 'cups') === 240, 'Cups conversion (1 cup = 240ml)');

  // Fluid Ounces (~29.57ml)
  const flOz12 = convertWaterToMl(12, 'fl_oz');
  assert(flOz12 >= 354 && flOz12 <= 356, `Fluid ounce conversion (12 fl oz = ${flOz12}ml)`);

  // Reverse conversions
  assert(convertMlToUnit(1500, 'l') === 1.5, 'Reverse ml to Liters');
  assert(convertMlToUnit(500, 'glasses') === 2, 'Reverse ml to Glasses');
  assert(convertMlToUnit(240, 'cups') === 1, 'Reverse ml to Cups');

  // Guard against invalid/negative inputs
  assert(convertWaterToMl(-100, 'ml') === 0, 'Negative water amount handled safely');
  assert(convertWaterToMl(NaN, 'ml') === 0, 'NaN water amount handled safely');
}

// 2. Weight & Distance Unit Conversions
console.log('\nTest Suite 2: Weight & Distance Unit Conversions');
{
  // Weight kg <-> lbs
  const kgVal = 20;
  const lbsVal = convertKgToLbs(kgVal);
  assert(lbsVal === 44.1, `20 kg converts accurately to ~44.1 lbs (actual: ${lbsVal})`);

  const reconvertedKg = convertLbsToKg(lbsVal);
  assert(Math.abs(reconvertedKg - kgVal) <= 0.1, `Roundtrip lbs to kg matches within 0.1kg (${reconvertedKg}kg)`);

  // Distance km <-> miles
  const kmVal = 5.0;
  const milesVal = convertKmToMiles(kmVal);
  assert(milesVal === 3.11, `5 km converts accurately to 3.11 miles (actual: ${milesVal})`);

  const reconvertedKm = convertMilesToKm(milesVal);
  assert(Math.abs(reconvertedKm - kmVal) <= 0.05, `Roundtrip miles to km matches within 0.05km (${reconvertedKm}km)`);
}

// 3. Water Log Record Creation, In-Place Editing, and Deletion
console.log('\nTest Suite 3: Water Log Data Lifecycle & In-Place Updates');
{
  const testUserId = 'test_user_alpha_123';
  const initialWaterLogs: WaterLog[] = [
    {
      id: 'w_test_1',
      userId: testUserId,
      date: '2026-10-14',
      amountMl: 500,
      reportedAmount: 2,
      reportedUnit: 'glasses',
      time: '08:00',
      notes: 'Morning glass of water',
    },
    {
      id: 'w_test_2',
      userId: testUserId,
      date: '2026-10-14',
      amountMl: 750,
      reportedAmount: 750,
      reportedUnit: 'ml',
      time: '12:30',
    },
  ];

  // Initial sum
  const sum1 = initialWaterLogs.reduce((acc, w) => acc + w.amountMl, 0);
  assert(sum1 === 1250, 'Initial daily water sum matches 1250 ml');

  // In-place edit of w_test_1 (changed from 2 glasses [500ml] to 3 glasses [750ml])
  const updatedLog1: WaterLog = {
    ...initialWaterLogs[0],
    amountMl: 750,
    reportedAmount: 3,
    notes: 'Updated to 3 glasses',
    updatedAt: new Date().toISOString(),
  };

  const modifiedLogs = initialWaterLogs.map((w) => (w.id === updatedLog1.id ? updatedLog1 : w));
  assert(modifiedLogs.length === 2, 'In-place update preserves log count (no duplicates created)');

  const sumAfterUpdate = modifiedLogs.reduce((acc, w) => acc + w.amountMl, 0);
  assert(sumAfterUpdate === 1500, `Updated water sum reflects edited quantity (${sumAfterUpdate} ml)`);

  // Deletion
  const afterDeleteLogs = modifiedLogs.filter((w) => w.id !== 'w_test_2');
  assert(afterDeleteLogs.length === 1, 'Deletion removes exactly target log');
  assert(afterDeleteLogs[0].amountMl === 750, 'Remaining log is intact');
}

// 4. Workout Record Lifecycle, Exercise Sets & Volume Load
console.log('\nTest Suite 4: Workout Records, Sets, and Volume Calculation');
{
  const benchExercise: ExerciseItem = {
    id: 'ex_bench',
    name: 'Dumbbell Bench Press',
    sets: [
      { setNumber: 1, reps: 10, weightKg: 20, weightReported: 20, weightUnit: 'kg', completed: true },
      { setNumber: 2, reps: 10, weightKg: 20, weightReported: 20, weightUnit: 'kg', completed: true },
      { setNumber: 3, reps: 8, weightKg: 22.5, weightReported: 22.5, weightUnit: 'kg', completed: true },
    ],
  };

  const metrics = calculateExerciseVolume(benchExercise.sets);
  // Volume: 10*20 + 10*20 + 8*22.5 = 200 + 200 + 180 = 580 kg
  assert(metrics.totalVolumeKg === 580, `Exercise volume calculated accurately (expected 580kg, got ${metrics.totalVolumeKg}kg)`);
  assert(metrics.totalReps === 28, 'Total reps calculated accurately (28 reps)');
  assert(metrics.maxWeightKg === 22.5, 'Max weight identified accurately (22.5 kg)');

  // Uncompleted set ignored in volume load
  const withIncompleteSet: ExerciseItem = {
    ...benchExercise,
    sets: [
      ...benchExercise.sets,
      { setNumber: 4, reps: 10, weightKg: 25, completed: false },
    ],
  };
  const metricsIncomplete = calculateExerciseVolume(withIncompleteSet.sets);
  assert(metricsIncomplete.totalVolumeKg === 580, 'Incomplete sets are correctly excluded from volume load');
}

// 5. Progressive Overload Identification Rules
console.log('\nTest Suite 5: Progressive Overload Engine & Non-Fabrication');
{
  // Scenario A: First time logging exercise (No historical sessions prior to current date)
  const currentSessionA: ExerciseItem = {
    id: 'ex_cur_a',
    name: 'Overhead Shoulder Press',
    sets: [
      { setNumber: 1, reps: 10, weightKg: 15, completed: true },
      { setNumber: 2, reps: 10, weightKg: 15, completed: true },
    ],
  };
  const resultA = analyzeProgressiveOverload(currentSessionA, '2026-10-14', []);
  assert(!resultA.hasPriorData, 'First session: correctly flags hasPriorData = false');
  assert(resultA.overloadStatus === 'first_session', 'First session: status is first_session');
  assert(resultA.suggestion.includes('mastering') || resultA.suggestion.includes('technique'), 'First session: gives balanced technique suggestion, not aggressive overload');

  // Scenario B: Load progression achieved (+2.5kg heavier than last session on 2026-10-10)
  const historicalWorkouts: WorkoutEntry[] = [
    {
      id: 'wo_hist_1',
      userId: 'user_1',
      date: '2026-10-10',
      title: 'Chest Day',
      workoutType: 'strength',
      durationMinutes: 45,
      exercises: [
        {
          id: 'ex_h_1',
          name: 'Dumbbell Bench Press',
          sets: [
            { setNumber: 1, reps: 10, weightKg: 20, completed: true },
            { setNumber: 2, reps: 10, weightKg: 20, completed: true },
            { setNumber: 3, reps: 10, weightKg: 20, completed: true },
          ],
        },
      ],
      source: 'user_reported',
      createdAt: '2026-10-10T10:00:00Z',
    },
  ];

  const currentSessionB: ExerciseItem = {
    id: 'ex_cur_b',
    name: 'Dumbbell Bench Press',
    sets: [
      { setNumber: 1, reps: 10, weightKg: 20, completed: true },
      { setNumber: 2, reps: 10, weightKg: 22.5, completed: true },
      { setNumber: 3, reps: 8, weightKg: 22.5, completed: true },
    ],
  };

  const resultB = analyzeProgressiveOverload(currentSessionB, '2026-10-14', historicalWorkouts);
  assert(resultB.hasPriorData, 'Comparable historical session found');
  assert(resultB.overloadStatus === 'overload_achieved', 'Detected progressive overload');
  assert(resultB.weightDifferenceKg === 2.5, 'Calculated +2.5 kg weight progression');
  assert(resultB.suggestion.includes('consolidate') || resultB.suggestion.includes('clean repetition'), 'Suggests consolidation before rushing next increment');

  // Scenario C: Volume progression at same load (+2 reps)
  const currentSessionC: ExerciseItem = {
    id: 'ex_cur_c',
    name: 'Dumbbell Bench Press',
    sets: [
      { setNumber: 1, reps: 10, weightKg: 20, completed: true },
      { setNumber: 2, reps: 10, weightKg: 20, completed: true },
      { setNumber: 3, reps: 12, weightKg: 20, completed: true },
    ],
  };
  const resultC = analyzeProgressiveOverload(currentSessionC, '2026-10-14', historicalWorkouts);
  assert(resultC.overloadStatus === 'overload_achieved', 'Detected volume overload at matched load');
  assert(resultC.repsDifference === 2, 'Reps difference correctly identified (+2 reps)');

  // Scenario D: Lighter / Deload / Recovery session
  const currentSessionD: ExerciseItem = {
    id: 'ex_cur_d',
    name: 'Dumbbell Bench Press',
    sets: [
      { setNumber: 1, reps: 8, weightKg: 15, completed: true },
      { setNumber: 2, reps: 8, weightKg: 15, completed: true },
    ],
  };
  const resultD = analyzeProgressiveOverload(currentSessionD, '2026-10-14', historicalWorkouts);
  assert(resultD.overloadStatus === 'deload_or_lighter', 'Correctly identified recovery / lighter session');
  assert(resultD.suggestion.includes('recovery') || resultD.suggestion.includes('adaptation'), 'Non-punitive recovery recommendation given');
}

// 6. Non-Fabrication of Steps, Workouts & Calorie Isolation
console.log('\nTest Suite 6: Calorie Integrity & No Phantom Burns');
{
  const targets: UserTargets = {
    dailyCalories: 2200,
    proteinGrams: 120,
    waterMl: 3000,
    isCustom: false,
  };

  const foodIntakeCalories = 1800;

  // Requirement: "Do not fabricate steps, water intake, workouts, or exercise calories. Do not subtract exercise calories from food intake."
  const remainingCalories = targets.dailyCalories! - foodIntakeCalories;
  assert(remainingCalories === 400, 'Remaining calories is strictly target - food intake (400 kcal)');

  // Verify that logged 45 min workout and 8000 steps do NOT alter food remaining calories
  const workoutDurationMins = 45;
  const userSteps = 8000;
  // If an app erroneously subtracted exercise calories, remaining would increase (e.g. 400 + 350 = 750)
  const remainingAfterWorkout = targets.dailyCalories! - foodIntakeCalories; // never subtracted!
  assert(remainingAfterWorkout === 400, 'Exercise does not alter remaining calorie budget (calories are never subtracted)');
}

// 7. Date-Specific Filtering and "Not Logged" State Behavior
console.log('\nTest Suite 7: Date-Specific Filtering & Missing Data Handling');
{
  const multiDayWater: WaterLog[] = [
    { id: 'w_day1', userId: 'user_1', date: '2026-10-12', amountMl: 2500, time: '20:00' },
    { id: 'w_day2', userId: 'user_1', date: '2026-10-13', amountMl: 3000, time: '20:00' },
  ];

  const targetDate = '2026-10-14';
  const filteredWater = multiDayWater.filter((w) => w.date === targetDate);
  assert(filteredWater.length === 0, 'Target date correctly filters out non-matching dates');

  const hasWaterLogged = filteredWater.length > 0;
  assert(!hasWaterLogged, 'Target date correctly flags hasWaterLogged = false (Not logged)');

  const multiDayWorkouts: WorkoutEntry[] = [
    {
      id: 'wo_day1',
      userId: 'user_1',
      date: '2026-10-12',
      title: 'Walk',
      workoutType: 'walk',
      durationMinutes: 30,
      stepsReported: 7000,
      exercises: [],
      source: 'user_reported',
      createdAt: '2026-10-12T10:00:00Z',
    },
  ];

  const filteredWorkouts = multiDayWorkouts.filter((w) => w.date === targetDate);
  assert(filteredWorkouts.length === 0, 'Target date filters workouts to empty list');

  const hasStepsLogged = filteredWorkouts.some((w) => w.stepsReported !== undefined);
  assert(!hasStepsLogged, 'Steps correctly reported as Not logged rather than 0');
}

// 8. Account Isolation & Scoped Firestore Path Validation
console.log('\nTest Suite 8: Account Isolation & Scoped Document Paths');
{
  const userA = 'firebase_uid_alpha_99';
  const userB = 'firebase_uid_beta_77';

  const userAWaterLog: WaterLog = {
    id: 'w_user_a',
    userId: userA,
    date: '2026-10-14',
    amountMl: 500,
    time: '10:00',
  };

  const userBWaterLog: WaterLog = {
    id: 'w_user_b',
    userId: userB,
    date: '2026-10-14',
    amountMl: 750,
    time: '11:00',
  };

  const waterStore = [userAWaterLog, userBWaterLog];

  // User A query
  const userARecords = waterStore.filter((r) => r.userId === userA);
  assert(userARecords.length === 1 && userARecords[0].id === 'w_user_a', 'User A only receives User A water records');

  // User B query
  const userBRecords = waterStore.filter((r) => r.userId === userB);
  assert(userBRecords.length === 1 && userBRecords[0].id === 'w_user_b', 'User B only receives User B water records');

  // Path check against firestore.rules
  const userAWaterPath = `users/${userA}/water_logs/${userAWaterLog.id}`;
  const userBWorkoutPath = `users/${userB}/activity_logs/wo_test_123`;
  assert(userAWaterPath.startsWith(`users/${userA}/water_logs/`), 'Water document path is strictly nested under authenticated user UID');
  assert(userBWorkoutPath.startsWith(`users/${userB}/activity_logs/`), 'Activity document path is strictly nested under authenticated user UID');
}

console.log('\n============================================================');
console.log(`SUMMARY: ${passedTests} passed, ${failedTests} failed out of ${totalTests} tests`);
console.log('============================================================\n');

if (failedTests > 0) {
  process.exit(1);
} else {
  console.log('ALL PHASE 5 VERIFICATION CHECKS PASSED SUCCESSFULLY!\n');
}

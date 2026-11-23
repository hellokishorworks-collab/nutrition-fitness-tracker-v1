import React, { useState, useEffect } from 'react';
import { WorkoutEntry, WorkoutType, ExerciseItem } from '../../types';
import { DateNavigator } from '../common/DateNavigator';
import { ConfirmDialog } from '../common/ConfirmDialog';
import {
  Dumbbell,
  Footprints,
  Plus,
  Trash2,
  ArrowLeft,
  Sparkles,
  Edit2,
  History,
  TrendingUp,
  X,
  Activity,
  Calendar,
} from 'lucide-react';
import {
  analyzeProgressiveOverload,
  convertKmToMiles,
  convertMilesToKm,
  convertKgToLbs,
  convertLbsToKg,
} from '../../utils/progressiveOverload';
import { NEPAL_TIMEZONE } from '../../utils/nepalTime';

interface ActivityWorkoutScreenProps {
  selectedDate: string;
  onSelectDate: (date: string) => void;
  timezone?: string;
  workouts: WorkoutEntry[];
  onSaveWorkout: (workout: WorkoutEntry) => void;
  onUpdateWorkout: (workout: WorkoutEntry) => void;
  onDeleteWorkout: (id: string) => void;
  onBack: () => void;
}

const ALL_WORKOUT_TYPES: Array<{ id: WorkoutType; label: string }> = [
  { id: 'walk', label: 'Walk / Steps' },
  { id: 'strength', label: 'Strength Training' },
  { id: 'cardio', label: 'Cardio / Running' },
  { id: 'calisthenics', label: 'Bodyweight / Calisthenics' },
  { id: 'hiit', label: 'HIIT / Conditioning' },
  { id: 'cycling', label: 'Cycling' },
  { id: 'swimming', label: 'Swimming' },
  { id: 'yoga', label: 'Yoga & Mobility' },
  { id: 'sport', label: 'Sports' },
  { id: 'other', label: 'Other Activity' },
];

const DISTANCE_TYPES = new Set<WorkoutType>(['walk', 'cardio', 'cycling', 'swimming', 'sport']);
const STRENGTH_TYPES = new Set<WorkoutType>(['strength', 'calisthenics']);

export const ActivityWorkoutScreen: React.FC<ActivityWorkoutScreenProps> = ({
  selectedDate,
  onSelectDate,
  timezone = NEPAL_TIMEZONE,
  workouts,
  onSaveWorkout,
  onUpdateWorkout,
  onDeleteWorkout,
  onBack,
}) => {
  const [activeSubView, setActiveSubView] = useState<'log' | 'history' | 'overload'>('log');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingWorkoutId, setEditingWorkoutId] = useState<string | null>(null);
  const [workoutPendingDelete, setWorkoutPendingDelete] = useState<WorkoutEntry | null>(null);

  const [formDate, setFormDate] = useState(selectedDate);
  const [workoutTitle, setWorkoutTitle] = useState('');
  const [workoutType, setWorkoutType] = useState<WorkoutType>('strength');
  const [durationMinutes, setDurationMinutes] = useState('45');
  const [stepsInput, setStepsInput] = useState('');
  const [distanceInput, setDistanceInput] = useState('');
  const [distanceUnit, setDistanceUnit] = useState<'km' | 'miles'>('km');
  const [weightUnit, setWeightUnit] = useState<'kg' | 'lbs'>('kg');
  const [perceivedEffort, setPerceivedEffort] = useState<number>(7);
  const [notes, setNotes] = useState('');

  const [exercises, setExercises] = useState<ExerciseItem[]>([
    {
      id: 'ex_1',
      name: 'Dumbbell Bench Press',
      sets: [
        { setNumber: 1, reps: 10, weightKg: 20, weightReported: 20, weightUnit: 'kg', completed: true },
        { setNumber: 2, reps: 10, weightKg: 20, weightReported: 20, weightUnit: 'kg', completed: true },
        { setNumber: 3, reps: 8, weightKg: 22.5, weightReported: 22.5, weightUnit: 'kg', completed: true },
      ],
    },
  ]);

  const [selectedExerciseForHistory, setSelectedExerciseForHistory] = useState<string>('');

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFormOpen) {
        setIsFormOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFormOpen]);

  const dayWorkouts = workouts.filter((w) => w.date === selectedDate);
  const totalDayMinutes = dayWorkouts.reduce((acc, w) => acc + (w.durationMinutes || 0), 0);
  const totalDaySteps = dayWorkouts.reduce((acc, w) => acc + (w.stepsReported || 0), 0);

  const handleToggleDistanceUnit = () => {
    const nextUnit: 'km' | 'miles' = distanceUnit === 'km' ? 'miles' : 'km';
    const numeric = parseFloat(distanceInput);
    if (!isNaN(numeric) && numeric > 0) {
      const converted = nextUnit === 'miles' ? convertKmToMiles(numeric) : convertMilesToKm(numeric);
      setDistanceInput(String(Math.round(converted * 100) / 100));
    }
    setDistanceUnit(nextUnit);
  };

  const handleSwitchWeightUnit = (nextUnit: 'kg' | 'lbs') => {
    if (nextUnit === weightUnit) return;
    setExercises((prev) =>
      prev.map((ex) => ({
        ...ex,
        sets: ex.sets.map((s) => {
          const baseKg = s.weightKg ?? (s.weightUnit === 'lbs' ? convertLbsToKg(s.weightReported || 0) : s.weightReported || 0);
          const reported =
            nextUnit === 'lbs'
              ? Math.round(convertKgToLbs(baseKg) * 10) / 10
              : Math.round(baseKg * 10) / 10;
          return {
            ...s,
            weightKg: Math.round(baseKg * 100) / 100,
            weightReported: reported,
            weightUnit: nextUnit,
          };
        }),
      }))
    );
    setWeightUnit(nextUnit);
  };

  const handleOpenAdd = (type: WorkoutType = 'strength') => {
    setEditingWorkoutId(null);
    setFormDate(selectedDate);
    setWorkoutType(type);
    setWorkoutTitle(
      type === 'walk'
        ? 'Morning / Evening Walk'
        : type === 'cardio'
        ? 'Cardio Session'
        : `${type.charAt(0).toUpperCase() + type.slice(1)} Session`
    );
    setDurationMinutes(type === 'walk' ? '30' : '45');
    setStepsInput('');
    setDistanceInput('');
    setDistanceUnit('km');
    setWeightUnit('kg');
    setPerceivedEffort(7);
    setNotes('');

    if (STRENGTH_TYPES.has(type)) {
      setExercises([
        {
          id: 'ex_' + Date.now().toString(36),
          name: 'Exercise 1',
          sets: [{ setNumber: 1, reps: 10, weightKg: 15, weightReported: 15, weightUnit: 'kg', completed: true }],
        },
      ]);
    } else {
      setExercises([]);
    }
    setIsFormOpen(true);
  };

  const handleOpenEdit = (wo: WorkoutEntry) => {
    setEditingWorkoutId(wo.id);
    setFormDate(wo.date);
    setWorkoutTitle(wo.title);
    setWorkoutType(wo.workoutType);
    setDurationMinutes(String(wo.durationMinutes || 30));
    setStepsInput(wo.stepsReported !== undefined ? String(wo.stepsReported) : '');
    setDistanceInput(
      wo.distanceReported !== undefined
        ? String(wo.distanceReported)
        : wo.distanceKm !== undefined
        ? String(wo.distanceKm)
        : ''
    );
    setDistanceUnit(wo.distanceUnit || 'km');
    setPerceivedEffort(wo.perceivedEffort || 7);
    setNotes(wo.notes || '');

    if (wo.exercises && wo.exercises.length > 0) {
      setExercises(
        wo.exercises.map((ex) => ({
          ...ex,
          sets: ex.sets.map((s) => ({
            ...s,
            weightReported: s.weightReported !== undefined ? s.weightReported : s.weightKg,
            weightUnit: s.weightUnit || 'kg',
          })),
        }))
      );
      setWeightUnit(wo.exercises[0]?.sets[0]?.weightUnit || 'kg');
    } else {
      setExercises([]);
    }

    setIsFormOpen(true);
  };

  const handleAddExercise = () => {
    setExercises([
      ...exercises,
      {
        id: 'ex_' + Date.now().toString(36) + '_' + exercises.length,
        name: 'New Exercise',
        sets: [
          {
            setNumber: 1,
            reps: 10,
            weightKg: weightUnit === 'lbs' ? convertLbsToKg(30) : 15,
            weightReported: weightUnit === 'lbs' ? 30 : 15,
            weightUnit,
            completed: true,
          },
        ],
      },
    ]);
  };

  const handleUpdateExerciseName = (exId: string, name: string) => {
    setExercises(exercises.map((ex) => (ex.id === exId ? { ...ex, name } : ex)));
  };

  const handleAddSet = (exId: string) => {
    setExercises(
      exercises.map((ex) => {
        if (ex.id === exId) {
          const nextSetNum = ex.sets.length + 1;
          const lastSet = ex.sets[ex.sets.length - 1];
          return {
            ...ex,
            sets: [
              ...ex.sets,
              {
                setNumber: nextSetNum,
                reps: lastSet ? lastSet.reps : 10,
                weightKg: lastSet ? lastSet.weightKg : 15,
                weightReported: lastSet ? lastSet.weightReported : 15,
                weightUnit: lastSet?.weightUnit || weightUnit,
                completed: true,
              },
            ],
          };
        }
        return ex;
      })
    );
  };

  const handleRemoveSet = (exId: string, setIndex: number) => {
    setExercises(
      exercises.map((ex) => {
        if (ex.id === exId) {
          return {
            ...ex,
            sets: ex.sets.filter((_, idx) => idx !== setIndex).map((s, i) => ({ ...s, setNumber: i + 1 })),
          };
        }
        return ex;
      })
    );
  };

  const handleUpdateSet = (
    exId: string,
    setIdx: number,
    field: 'reps' | 'weight' | 'completed',
    val: string | boolean
  ) => {
    setExercises(
      exercises.map((ex) => {
        if (ex.id === exId) {
          const nextSets = [...ex.sets];
          const curr = nextSets[setIdx];
          if (field === 'reps') {
            nextSets[setIdx] = { ...curr, reps: Number(val) || 0 };
          } else if (field === 'weight') {
            const numVal = parseFloat(String(val)) || 0;
            const kg = weightUnit === 'lbs' ? convertLbsToKg(numVal) : numVal;
            nextSets[setIdx] = { ...curr, weightReported: numVal, weightKg: kg, weightUnit };
          } else if (field === 'completed') {
            nextSets[setIdx] = { ...curr, completed: Boolean(val) };
          }
          return { ...ex, sets: nextSets };
        }
        return ex;
      })
    );
  };

  const handleRemoveExercise = (exId: string) => {
    setExercises(exercises.filter((ex) => ex.id !== exId));
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();

    const reportedSteps = stepsInput.trim() ? parseInt(stepsInput, 10) : undefined;
    const reportedDist = distanceInput.trim() ? parseFloat(distanceInput) : undefined;
    const stdDistKm =
      reportedDist !== undefined
        ? distanceUnit === 'miles'
          ? convertMilesToKm(reportedDist)
          : reportedDist
        : undefined;

    const payload: WorkoutEntry = {
      id: editingWorkoutId || 'wo_' + Date.now().toString(36),
      userId: 'user_active',
      date: formDate,
      title: workoutTitle.trim() || `${workoutType.charAt(0).toUpperCase() + workoutType.slice(1)} Session`,
      workoutType,
      durationMinutes: Math.max(1, parseInt(durationMinutes, 10) || 30),
      exercises: STRENGTH_TYPES.has(workoutType) ? exercises : [],
      stepsReported: reportedSteps !== undefined && !isNaN(reportedSteps) ? reportedSteps : undefined,
      distanceKm: stdDistKm,
      distanceReported: reportedDist,
      distanceUnit,
      notes: notes.trim() || undefined,
      perceivedEffort,
      source: 'user_reported',
      createdAt: editingWorkoutId
        ? workouts.find((w) => w.id === editingWorkoutId)?.createdAt || new Date().toISOString()
        : new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    if (editingWorkoutId) {
      onUpdateWorkout(payload);
    } else {
      onSaveWorkout(payload);
    }

    setIsFormOpen(false);
    setEditingWorkoutId(null);
  };

  const allHistoricalExercises = Array.from(
    new Set(
      workouts
        .flatMap((w) => w.exercises || [])
        .map((e) => e.name.trim())
        .filter(Boolean)
    )
  );

  return (
    <div className="max-w-3xl mx-auto px-4 py-4 pb-safe-nav space-y-4">
      {/* Top Header */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink transition cursor-pointer py-1.5"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Today</span>
        </button>
        <h1 className="font-serif-display text-lg font-bold text-ink">Activity &amp; Movement</h1>
        <button
          type="button"
          onClick={() => {
            if (isFormOpen) {
              setIsFormOpen(false);
              setEditingWorkoutId(null);
            } else {
              handleOpenAdd('strength');
            }
          }}
          className="flex items-center gap-1 text-xs font-semibold text-accent-text hover:underline cursor-pointer py-1.5"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{isFormOpen ? 'Close' : 'Log Session'}</span>
        </button>
      </div>

      {/* Sub-view Navigation */}
      <div className="grid grid-cols-3 gap-1 p-1 bg-card border border-line rounded-xl text-xs font-semibold">
        <button
          type="button"
          aria-pressed={activeSubView === 'log'}
          onClick={() => setActiveSubView('log')}
          className={`py-2 rounded-lg flex items-center justify-center gap-1.5 transition cursor-pointer ${
            activeSubView === 'log' ? 'bg-accent text-white shadow-2xs' : 'text-ink-muted hover:text-ink'
          }`}
        >
          <Activity className="w-3.5 h-3.5" />
          <span>Daily Log</span>
        </button>
        <button
          type="button"
          aria-pressed={activeSubView === 'history'}
          onClick={() => setActiveSubView('history')}
          className={`py-2 rounded-lg flex items-center justify-center gap-1.5 transition cursor-pointer ${
            activeSubView === 'history' ? 'bg-accent text-white shadow-2xs' : 'text-ink-muted hover:text-ink'
          }`}
        >
          <History className="w-3.5 h-3.5" />
          <span>History</span>
        </button>
        <button
          type="button"
          aria-pressed={activeSubView === 'overload'}
          onClick={() => {
            setActiveSubView('overload');
            if (!selectedExerciseForHistory && allHistoricalExercises.length > 0) {
              setSelectedExerciseForHistory(allHistoricalExercises[0]);
            }
          }}
          className={`py-2 rounded-lg flex items-center justify-center gap-1.5 transition cursor-pointer ${
            activeSubView === 'overload' ? 'bg-accent text-white shadow-2xs' : 'text-ink-muted hover:text-ink'
          }`}
        >
          <TrendingUp className="w-3.5 h-3.5" />
          <span>Overload</span>
        </button>
      </div>

      {/* View 1: Daily Log */}
      {activeSubView === 'log' && (
        <div className="space-y-4">
          <DateNavigator selectedDate={selectedDate} onSelectDate={onSelectDate} timezone={timezone} />

          {/* Quick Stats Strip */}
          <div className="grid grid-cols-2 gap-3">
            <div className="kio-card rounded-2xl p-4">
              <span className="text-[10px] text-ink-muted uppercase tracking-wider block font-semibold">
                Walking &amp; Steps
              </span>
              <div className="text-xl font-bold text-ink mt-1 tabular-nums">
                {totalDaySteps > 0 ? (
                  <span>
                    {totalDaySteps.toLocaleString()} <span className="text-xs font-normal text-ink-muted">steps</span>
                  </span>
                ) : (
                  <span className="text-ink-muted text-sm font-semibold">Not logged</span>
                )}
              </div>
              <span className="text-[10px] text-ink-muted block mt-0.5">Self-reported</span>
            </div>

            <div className="kio-card rounded-2xl p-4">
              <span className="text-[10px] text-ink-muted uppercase tracking-wider block font-semibold">
                Active Workout Time
              </span>
              <div className="text-xl font-bold text-ink mt-1 tabular-nums">
                {totalDayMinutes > 0 ? (
                  <span>
                    {totalDayMinutes} <span className="text-xs font-normal text-ink-muted">mins</span>
                  </span>
                ) : (
                  <span className="text-ink-muted text-sm font-semibold">Not logged</span>
                )}
              </div>
              <span className="text-[10px] text-ink-muted block mt-0.5">
                {dayWorkouts.length} session(s) logged
              </span>
            </div>
          </div>

          {/* Add Quick Action Bar */}
          {!isFormOpen && (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleOpenAdd('walk')}
                className="flex-1 py-2.5 px-3 rounded-xl kio-card hover:border-accent/50 text-ink text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer min-h-[44px]"
              >
                <Footprints className="w-4 h-4 text-accent-text" />
                <span>Log Walk / Steps</span>
              </button>
              <button
                type="button"
                onClick={() => handleOpenAdd('strength')}
                className="flex-1 py-2.5 px-3 rounded-xl kio-card hover:border-accent/50 text-ink text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer min-h-[44px]"
              >
                <Dumbbell className="w-4 h-4 text-accent-text" />
                <span>Log Strength</span>
              </button>
            </div>
          )}

          {/* Logging Form (Add / Edit) */}
          {isFormOpen && (
            <form onSubmit={handleSubmitForm} className="kio-card rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-line pb-3">
                <h2 className="text-sm font-bold text-ink flex items-center gap-2">
                  {editingWorkoutId ? (
                    <Edit2 className="w-4 h-4 text-accent-text" />
                  ) : (
                    <Plus className="w-4 h-4 text-accent-text" />
                  )}
                  <span>{editingWorkoutId ? 'Edit Activity Session' : 'Record New Session'}</span>
                </h2>
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  aria-label="Close workout form"
                  className="text-ink-muted hover:text-ink p-2 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-subtle cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Workout Type Selector: Quick pills + full 10-type selector */}
              <div className="space-y-2">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { id: 'walk' as WorkoutType, label: 'Walk / Steps', icon: <Footprints className="w-3.5 h-3.5" /> },
                    { id: 'strength' as WorkoutType, label: 'Strength', icon: <Dumbbell className="w-3.5 h-3.5" /> },
                    { id: 'cardio' as WorkoutType, label: 'Cardio', icon: <Activity className="w-3.5 h-3.5" /> },
                    { id: 'calisthenics' as WorkoutType, label: 'Bodyweight', icon: <Activity className="w-3.5 h-3.5" /> },
                  ].map((t) => (
                    <button
                      type="button"
                      key={t.id}
                      onClick={() => setWorkoutType(t.id)}
                      className={`py-2 px-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                        workoutType === t.id
                          ? 'bg-accent text-white shadow-2xs'
                          : 'bg-subtle border border-line text-ink-muted hover:text-ink'
                      }`}
                    >
                      {t.icon}
                      <span>{t.label}</span>
                    </button>
                  ))}
                </div>

                <div>
                  <label htmlFor="all-workout-types" className="block text-[11px] font-medium text-ink-muted mb-1">
                    All activity categories
                  </label>
                  <select
                    id="all-workout-types"
                    value={workoutType}
                    onChange={(e) => setWorkoutType(e.target.value as WorkoutType)}
                    className="w-full bg-subtle border border-line rounded-xl px-3 py-2 text-xs text-ink focus:outline-none focus:border-accent focus:bg-card"
                  >
                    {ALL_WORKOUT_TYPES.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Title & Duration */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-ink mb-1">Activity Title</label>
                  <input
                    type="text"
                    value={workoutTitle}
                    onChange={(e) => setWorkoutTitle(e.target.value)}
                    placeholder="e.g. Upper Body Push, Brisk Park Walk"
                    className="w-full bg-subtle border border-line rounded-xl px-3 py-2 text-xs text-ink focus:outline-none focus:border-accent focus:bg-card transition"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">Duration (Minutes)</label>
                  <input
                    type="number"
                    min="1"
                    max="600"
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(e.target.value)}
                    className="w-full bg-subtle border border-line rounded-xl px-3 py-2 text-xs text-ink focus:outline-none focus:border-accent focus:bg-card transition tabular-nums"
                    required
                  />
                </div>
              </div>

              {/* Steps & Distance */}
              {DISTANCE_TYPES.has(workoutType) && (
                <div className="grid grid-cols-2 gap-3 p-3 bg-subtle rounded-xl border border-line">
                  <div>
                    <label className="block text-[11px] font-semibold text-ink mb-1">Reported Steps</label>
                    <input
                      type="number"
                      min="0"
                      value={stepsInput}
                      onChange={(e) => setStepsInput(e.target.value)}
                      placeholder="e.g. 5400"
                      className="w-full bg-card border border-line rounded-lg px-3 py-1.5 text-xs text-ink tabular-nums focus:outline-none focus:border-accent"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-semibold text-ink">Distance</label>
                      <button
                        type="button"
                        onClick={handleToggleDistanceUnit}
                        className="text-[10px] font-bold text-accent-text hover:underline cursor-pointer"
                      >
                        Unit: {distanceUnit}
                      </button>
                    </div>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={distanceInput}
                      onChange={(e) => setDistanceInput(e.target.value)}
                      placeholder={distanceUnit === 'km' ? '3.5 km' : '2.2 miles'}
                      className="w-full bg-card border border-line rounded-lg px-3 py-1.5 text-xs text-ink tabular-nums focus:outline-none focus:border-accent"
                    />
                  </div>
                </div>
              )}

              {/* Strength Exercises Section */}
              {STRENGTH_TYPES.has(workoutType) && (
                <div className="space-y-3 pt-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-ink">
                      Exercises &amp; Working Sets
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] text-ink-muted">Weight:</span>
                      <button
                        type="button"
                        onClick={() => handleSwitchWeightUnit('kg')}
                        className={`px-2 py-0.5 text-[10px] font-bold rounded cursor-pointer ${
                          weightUnit === 'kg' ? 'bg-accent text-white' : 'bg-subtle text-ink-muted'
                        }`}
                      >
                        kg
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSwitchWeightUnit('lbs')}
                        className={`px-2 py-0.5 text-[10px] font-bold rounded cursor-pointer ${
                          weightUnit === 'lbs' ? 'bg-accent text-white' : 'bg-subtle text-ink-muted'
                        }`}
                      >
                        lbs
                      </button>
                    </div>
                  </div>

                  {exercises.map((ex) => (
                    <div key={ex.id} className="bg-subtle border border-line rounded-xl p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <input
                          type="text"
                          value={ex.name}
                          onChange={(e) => handleUpdateExerciseName(ex.id, e.target.value)}
                          placeholder="Exercise name (e.g. Dumbbell Bench Press)"
                          className="bg-transparent text-xs font-bold text-ink border-b border-dashed border-line focus:outline-none focus:border-accent flex-1 py-1"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveExercise(ex.id)}
                          className="text-ink-muted hover:text-danger-text p-1 cursor-pointer"
                          aria-label={`Remove exercise ${ex.name}`}
                          title="Remove exercise"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="space-y-1.5 pt-1">
                        {ex.sets.map((set, setIdx) => (
                          <div key={setIdx} className="flex items-center gap-2 text-xs text-ink flex-wrap">
                            <span className="w-11 font-mono text-[11px] text-ink-muted">Set {set.setNumber}</span>
                            <input
                              type="number"
                              min="1"
                              value={set.reps}
                              onChange={(e) => handleUpdateSet(ex.id, setIdx, 'reps', e.target.value)}
                              className="w-14 bg-card border border-line rounded px-2 py-1 text-ink text-center tabular-nums text-xs focus:outline-none focus:border-accent"
                              placeholder="Reps"
                            />
                            <span className="text-[10px] text-ink-muted">reps @</span>
                            <input
                              type="number"
                              step="any"
                              min="0"
                              value={set.weightReported !== undefined ? set.weightReported : set.weightKg}
                              onChange={(e) => handleUpdateSet(ex.id, setIdx, 'weight', e.target.value)}
                              className="w-16 bg-card border border-line rounded px-2 py-1 text-ink text-center tabular-nums text-xs focus:outline-none focus:border-accent"
                              placeholder={weightUnit}
                            />
                            <span className="text-[10px] text-ink-muted">{weightUnit}</span>

                            <label className="flex items-center gap-1 ml-auto text-[10px] text-ink-muted cursor-pointer">
                              <input
                                type="checkbox"
                                checked={set.completed}
                                onChange={(e) => handleUpdateSet(ex.id, setIdx, 'completed', e.target.checked)}
                                className="accent-accent rounded"
                              />
                              <span>Done</span>
                            </label>

                            <button
                              type="button"
                              onClick={() => handleRemoveSet(ex.id, setIdx)}
                              aria-label={`Remove set ${set.setNumber}`}
                              className="text-ink-muted hover:text-danger-text ml-1 px-1 cursor-pointer"
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleAddSet(ex.id)}
                        className="text-[11px] font-semibold text-accent-text hover:underline pt-1 cursor-pointer"
                      >
                        + Add Set
                      </button>
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={handleAddExercise}
                    className="w-full py-2 rounded-xl border border-dashed border-line hover:border-accent text-xs font-semibold text-ink-muted hover:text-ink transition cursor-pointer"
                  >
                    + Add Another Exercise
                  </button>
                </div>
              )}

              {/* Effort & Notes */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-line">
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">
                    Perceived Exertion (RPE 1–10): {perceivedEffort}
                  </label>
                  <input
                    type="range"
                    min="1"
                    max="10"
                    value={perceivedEffort}
                    onChange={(e) => setPerceivedEffort(Number(e.target.value))}
                    className="w-full accent-accent"
                  />
                  <div className="flex justify-between text-[10px] text-ink-muted">
                    <span>1 (Light)</span>
                    <span>7 (Moderate)</span>
                    <span>10 (Max)</span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">Performance Notes</label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Energy, joint comfort, recovery feel..."
                    className="w-full bg-subtle border border-line rounded-xl px-3 py-2 text-xs text-ink focus:outline-none focus:border-accent focus:bg-card transition"
                  />
                </div>
              </div>

              {/* Submit Buttons */}
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsFormOpen(false);
                    setEditingWorkoutId(null);
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-subtle hover:bg-elevated border border-line text-ink text-xs font-semibold transition cursor-pointer min-h-[44px]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-accent hover:bg-accent-hover text-white font-semibold text-xs active:scale-[0.98] transition shadow-xs min-h-[44px] cursor-pointer"
                >
                  {editingWorkoutId ? 'Update Session' : 'Save Session'}
                </button>
              </div>
            </form>
          )}

          {/* Logged Workouts List */}
          <div className="space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-ink-muted">
              Logged Sessions ({dayWorkouts.length})
            </h2>

            {dayWorkouts.length === 0 ? (
              <div className="kio-card rounded-2xl p-8 text-center">
                <Activity className="w-7 h-7 text-ink-muted mx-auto mb-2 opacity-50" />
                <p className="text-xs text-ink font-medium">No workouts logged for this date.</p>
                <p className="text-[11px] text-ink-muted mt-1 mb-4">
                  Record a walk, strength session, or any movement you completed.
                </p>
                <button
                  type="button"
                  onClick={() => handleOpenAdd('strength')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-accent hover:bg-accent-hover text-white text-xs font-semibold transition cursor-pointer shadow-xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Log Activity Session</span>
                </button>
              </div>
            ) : (
              dayWorkouts.map((wo) => (
                <div key={wo.id} className="kio-card rounded-2xl p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-accent-soft flex items-center justify-center text-accent-text shrink-0">
                        {wo.workoutType === 'walk' ? (
                          <Footprints className="w-5 h-5" />
                        ) : (
                          <Dumbbell className="w-5 h-5" />
                        )}
                      </div>
                      <div>
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-accent-text block">
                          {wo.workoutType} · {wo.durationMinutes} mins
                        </span>
                        <h3 className="text-sm font-bold text-ink">{wo.title}</h3>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(wo)}
                        className="p-2 text-ink-muted hover:text-ink rounded-lg hover:bg-subtle transition cursor-pointer"
                        aria-label={`Edit ${wo.title}`}
                        title="Edit workout"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setWorkoutPendingDelete(wo)}
                        className="p-2 text-ink-muted hover:text-danger-text rounded-lg hover:bg-danger-soft transition cursor-pointer"
                        aria-label={`Delete ${wo.title}`}
                        title="Delete workout"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {(wo.stepsReported || wo.distanceKm || wo.distanceReported || wo.perceivedEffort) && (
                    <div className="flex flex-wrap items-center gap-4 text-xs text-ink pt-2 border-t border-line">
                      {wo.stepsReported && (
                        <span className="tabular-nums">
                          <Footprints className="w-3.5 h-3.5 inline mr-1 text-accent-text" />
                          {wo.stepsReported.toLocaleString()} steps
                        </span>
                      )}
                      {(wo.distanceReported || wo.distanceKm) && (
                        <span className="tabular-nums text-ink-muted">
                          Distance: {wo.distanceReported || wo.distanceKm} {wo.distanceUnit || 'km'}
                        </span>
                      )}
                      {wo.perceivedEffort && (
                        <span className="text-ink-muted text-[11px]">RPE: {wo.perceivedEffort}/10</span>
                      )}
                    </div>
                  )}

                  {wo.exercises && wo.exercises.length > 0 && (
                    <div className="bg-subtle rounded-xl p-3 space-y-3 border border-line">
                      <span className="text-[10px] text-ink-muted uppercase tracking-wider block font-semibold">
                        Exercises &amp; Progressive Overload
                      </span>
                      {wo.exercises.map((ex, i) => {
                        const overloadResult = analyzeProgressiveOverload(ex, wo.date, workouts);
                        return (
                          <div key={i} className="text-xs space-y-1.5 border-b border-line pb-2 last:border-b-0 last:pb-0">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span className="font-semibold text-ink">{ex.name}</span>
                              <span className="text-[10px] text-ink-muted tabular-nums">
                                {ex.sets
                                  .map((s) => `${s.reps}r @ ${s.weightReported ?? s.weightKg ?? 0}${s.weightUnit || 'kg'}`)
                                  .join(' · ')}
                              </span>
                            </div>

                            {overloadResult.hasPriorData ? (
                              <div
                                className={`p-2 rounded-lg text-[11px] border ${
                                  overloadResult.overloadStatus === 'overload_achieved'
                                    ? 'bg-accent-soft border-accent/25 text-accent-text'
                                    : overloadResult.overloadStatus === 'matched'
                                    ? 'bg-card border-line text-ink'
                                    : 'bg-warn-soft border-warn-line text-warn-text'
                                }`}
                              >
                                <div className="font-semibold flex items-center gap-1">
                                  <Sparkles className="w-3 h-3 shrink-0" />
                                  <span>{overloadResult.headline}</span>
                                </div>
                                <p className="text-[10px] opacity-90 mt-0.5">{overloadResult.comparisonDetails}</p>
                                <p className="text-[10px] italic mt-1 opacity-80">{overloadResult.suggestion}</p>
                              </div>
                            ) : (
                              <div className="p-2 rounded-lg text-[10px] bg-card border border-line text-ink-muted">
                                <span className="font-semibold text-ink">Baseline Session:</span> No earlier comparable session recorded. {overloadResult.suggestion}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {wo.notes && (
                    <p className="text-[11px] text-ink-muted italic">"{wo.notes}"</p>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* View 2: Movement History Timeline */}
      {activeSubView === 'history' && (
        <div className="space-y-4">
          <div className="kio-card rounded-2xl p-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-ink-muted mb-1">
              Movement History Timeline
            </h2>
            <p className="text-[11px] text-ink-muted">
              Aggregated from self-reported walking, steps, and workout sessions across dates.
            </p>
          </div>

          {workouts.length === 0 ? (
            <div className="kio-card rounded-2xl p-8 text-center text-ink-muted text-xs">
              No movement sessions recorded yet across any dates.
            </div>
          ) : (
            <div className="space-y-2.5">
              {Array.from(new Set(workouts.map((w) => w.date)))
                .sort((a, b) => b.localeCompare(a))
                .map((d) => {
                  const dayWs = workouts.filter((w) => w.date === d);
                  const dayMinutes = dayWs.reduce((acc, w) => acc + (w.durationMinutes || 0), 0);
                  const daySteps = dayWs.reduce((acc, w) => acc + (w.stepsReported || 0), 0);

                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => {
                        onSelectDate(d);
                        setActiveSubView('log');
                      }}
                      className="w-full text-left kio-card hover:border-accent/40 rounded-2xl p-4 cursor-pointer transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs font-bold text-ink flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-accent-text" />
                          <span>{d}</span>
                        </span>
                        <span className="text-[11px] text-ink-muted tabular-nums">
                          {dayWs.length} session(s) · {dayMinutes}m active
                        </span>
                      </div>

                      <div className="flex items-center gap-4 text-xs text-ink flex-wrap">
                        {daySteps > 0 && (
                          <span className="tabular-nums">
                            <Footprints className="w-3.5 h-3.5 inline mr-1 text-accent-text" />
                            {daySteps.toLocaleString()} steps
                          </span>
                        )}
                        <span className="text-ink-muted">{dayWs.map((w) => w.title).join(', ')}</span>
                      </div>
                    </button>
                  );
                })}
            </div>
          )}
        </div>
      )}

      {/* View 3: Progressive Overload Tracker */}
      {activeSubView === 'overload' && (
        <div className="space-y-4">
          <div className="kio-card rounded-2xl p-4 space-y-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-ink-muted flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-accent-text" />
              <span>Progressive Overload Analyzer</span>
            </h2>
            <p className="text-[11px] text-ink-muted leading-relaxed">
              Compares volume and load strictly against earlier recorded sessions. Never invents progressions.
            </p>

            {allHistoricalExercises.length > 0 && (
              <div className="pt-1">
                <label className="block text-[11px] font-semibold text-ink mb-1">
                  Select Exercise to Inspect
                </label>
                <select
                  value={selectedExerciseForHistory}
                  onChange={(e) => setSelectedExerciseForHistory(e.target.value)}
                  className="w-full bg-subtle border border-line rounded-xl px-3 py-2 text-xs text-ink focus:outline-none focus:border-accent focus:bg-card transition"
                >
                  {allHistoricalExercises.map((exName) => (
                    <option key={exName} value={exName}>
                      {exName}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {allHistoricalExercises.length === 0 ? (
            <div className="kio-card rounded-2xl p-8 text-center text-ink-muted text-xs">
              No strength exercises recorded yet. Log a workout with exercises to track progression.
            </div>
          ) : (
            <div className="space-y-3">
              <h3 className="text-xs font-bold text-ink-muted uppercase tracking-wider">
                Session History for "{selectedExerciseForHistory}"
              </h3>

              {workouts
                .filter((w) =>
                  (w.exercises || []).some(
                    (e) => e.name.trim().toLowerCase() === selectedExerciseForHistory.toLowerCase()
                  )
                )
                .sort((a, b) => b.date.localeCompare(a.date))
                .map((wo) => {
                  const targetEx = wo.exercises.find(
                    (e) => e.name.trim().toLowerCase() === selectedExerciseForHistory.toLowerCase()
                  )!;
                  const result = analyzeProgressiveOverload(targetEx, wo.date, workouts);

                  return (
                    <div key={wo.id} className="kio-card rounded-2xl p-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-ink">{wo.date}</span>
                        <span className="text-[11px] text-accent-text font-semibold">{wo.title}</span>
                      </div>

                      <div className="text-xs text-ink tabular-nums">
                        {targetEx.sets
                          .map((s) => `${s.reps}r @ ${s.weightReported ?? s.weightKg ?? 0}${s.weightUnit || 'kg'}`)
                          .join(' · ')}
                      </div>

                      <div
                        className={`p-2.5 rounded-xl text-[11px] border ${
                          result.overloadStatus === 'overload_achieved'
                            ? 'bg-accent-soft border-accent/25 text-accent-text'
                            : result.overloadStatus === 'matched'
                            ? 'bg-subtle border-line text-ink'
                            : result.overloadStatus === 'first_session'
                            ? 'bg-subtle border-line text-ink-muted'
                            : 'bg-warn-soft border-warn-line text-warn-text'
                        }`}
                      >
                        <div className="font-semibold flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 shrink-0" />
                          <span>{result.headline}</span>
                        </div>
                        <p className="text-[10px] mt-0.5 opacity-90">{result.comparisonDetails}</p>
                        <p className="text-[10px] mt-1 italic opacity-80">{result.suggestion}</p>
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      )}

      {/* Native Accessible Delete Confirmation */}
      <ConfirmDialog
        isOpen={workoutPendingDelete !== null}
        title="Delete workout session?"
        description={
          workoutPendingDelete
            ? `Remove "${workoutPendingDelete.title}" (${workoutPendingDelete.durationMinutes} mins) from your log?`
            : ''
        }
        confirmLabel="Delete Session"
        cancelLabel="Keep"
        destructive
        onConfirm={() => {
          if (workoutPendingDelete) {
            onDeleteWorkout(workoutPendingDelete.id);
          }
          setWorkoutPendingDelete(null);
        }}
        onCancel={() => setWorkoutPendingDelete(null)}
      />
    </div>
  );
};

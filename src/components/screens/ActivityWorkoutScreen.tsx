import React, { useState, useEffect } from 'react';
import { WorkoutEntry, WorkoutType, ExerciseItem, ExerciseSet } from '../../types';
import { DateNavigator } from '../common/DateNavigator';
import {
  Dumbbell,
  Footprints,
  Plus,
  Trash2,
  ArrowLeft,
  Check,
  Sparkles,
  Edit2,
  History,
  TrendingUp,
  X,
  Activity,
  Calendar,
  ShieldAlert,
} from 'lucide-react';
import {
  analyzeProgressiveOverload,
  convertKmToMiles,
  convertMilesToKm,
  convertKgToLbs,
  convertLbsToKg,
} from '../../utils/progressiveOverload';

interface ActivityWorkoutScreenProps {
  selectedDate: string;
  onSelectDate: (date: string) => void;
  workouts: WorkoutEntry[];
  onSaveWorkout: (workout: WorkoutEntry) => void;
  onUpdateWorkout: (workout: WorkoutEntry) => void;
  onDeleteWorkout: (id: string) => void;
  onBack: () => void;
}

export const ActivityWorkoutScreen: React.FC<ActivityWorkoutScreenProps> = ({
  selectedDate,
  onSelectDate,
  workouts,
  onSaveWorkout,
  onUpdateWorkout,
  onDeleteWorkout,
  onBack,
}) => {
  // Screen sub-navigation
  const [activeSubView, setActiveSubView] = useState<'log' | 'history' | 'overload'>('log');

  // Form State for Adding / Editing
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingWorkoutId, setEditingWorkoutId] = useState<string | null>(null);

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

  // Exercise selected in progression tracker
  const [selectedExerciseForHistory, setSelectedExerciseForHistory] = useState<string>('');

  // Keyboard navigation & Escape key support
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

  // Open Form for Adding New Session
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

    if (type === 'strength' || type === 'calisthenics') {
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

  // Open Form for Editing Existing Session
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

    // Map exercises preserving weightUnit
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

  // Exercises Management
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
    val: any
  ) => {
    setExercises(
      exercises.map((ex) => {
        if (ex.id === exId) {
          const nextSets = [...ex.sets];
          const curr = nextSets[setIdx];
          if (field === 'reps') {
            nextSets[setIdx] = { ...curr, reps: Number(val) || 0 };
          } else if (field === 'weight') {
            const numVal = parseFloat(val) || 0;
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

  // Form Submit Handler (Add or Edit)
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
      exercises: workoutType === 'strength' || workoutType === 'calisthenics' ? exercises : [],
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

  // All distinct exercises performed historically for Progression Tracker
  const allHistoricalExercises = Array.from(
    new Set(
      workouts
        .flatMap((w) => w.exercises || [])
        .map((e) => e.name.trim())
        .filter(Boolean)
    )
  );

  return (
    <div className="max-w-3xl mx-auto px-4 py-4 pb-28">
      {/* Top Header */}
      <div className="flex items-center justify-between mb-4">
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 text-xs text-[#6B6B6B] hover:text-[#171717] transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Dashboard</span>
        </button>
        <span className="text-sm font-bold text-[#171717]">Activity &amp; Movement</span>
        <button
          onClick={() => {
            if (isFormOpen) {
              setIsFormOpen(false);
              setEditingWorkoutId(null);
            } else {
              handleOpenAdd('strength');
            }
          }}
          className="flex items-center gap-1 text-xs font-semibold text-[#0B8062] hover:text-[#096e54] cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{isFormOpen ? 'Close Form' : 'Log Session'}</span>
        </button>
      </div>

      {/* Sub-view Navigation */}
      <div className="grid grid-cols-3 gap-1 p-1 bg-white border border-[#EAEAE7] rounded-xl mb-4 text-xs font-semibold shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
        <button
          onClick={() => setActiveSubView('log')}
          className={`py-2 rounded-lg flex items-center justify-center gap-1.5 transition cursor-pointer ${
            activeSubView === 'log' ? 'bg-[#171717] text-white shadow-xs' : 'text-[#6B6B6B] hover:text-[#171717]'
          }`}
        >
          <Activity className="w-3.5 h-3.5" />
          <span>Daily Log</span>
        </button>
        <button
          onClick={() => setActiveSubView('history')}
          className={`py-2 rounded-lg flex items-center justify-center gap-1.5 transition cursor-pointer ${
            activeSubView === 'history' ? 'bg-[#171717] text-white shadow-xs' : 'text-[#6B6B6B] hover:text-[#171717]'
          }`}
        >
          <History className="w-3.5 h-3.5" />
          <span>Movement History</span>
        </button>
        <button
          onClick={() => {
            setActiveSubView('overload');
            if (!selectedExerciseForHistory && allHistoricalExercises.length > 0) {
              setSelectedExerciseForHistory(allHistoricalExercises[0]);
            }
          }}
          className={`py-2 rounded-lg flex items-center justify-center gap-1.5 transition cursor-pointer ${
            activeSubView === 'overload' ? 'bg-[#171717] text-white shadow-xs' : 'text-[#6B6B6B] hover:text-[#171717]'
          }`}
        >
          <TrendingUp className="w-3.5 h-3.5" />
          <span>Overload Tracker</span>
        </button>
      </div>

      {/* View 1: Daily Log */}
      {activeSubView === 'log' && (
        <div className="space-y-4">
          <DateNavigator selectedDate={selectedDate} onSelectDate={onSelectDate} />

          {/* Quick Stats Strip */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-white border border-[#EAEAE7] rounded-2xl p-4 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
              <span className="text-[10px] text-[#6B6B6B] uppercase tracking-wider block font-semibold">
                Daily Walking &amp; Steps
              </span>
              <div className="text-xl font-bold text-[#171717] mt-1 tabular-nums">
                {totalDaySteps > 0 ? (
                  <span>{totalDaySteps.toLocaleString()} <span className="text-xs font-normal text-[#6B6B6B]">steps</span></span>
                ) : (
                  <span className="text-[#6B6B6B] text-sm font-semibold">Not logged</span>
                )}
              </div>
              <span className="text-[10px] text-[#6B6B6B] block mt-0.5">
                Self-reported by user
              </span>
            </div>

            <div className="bg-white border border-[#EAEAE7] rounded-2xl p-4 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
              <span className="text-[10px] text-[#6B6B6B] uppercase tracking-wider block font-semibold">
                Active Workout Time
              </span>
              <div className="text-xl font-bold text-[#171717] mt-1 tabular-nums">
                {totalDayMinutes > 0 ? (
                  <span>{totalDayMinutes} <span className="text-xs font-normal text-[#6B6B6B]">mins total</span></span>
                ) : (
                  <span className="text-[#6B6B6B] text-sm font-semibold">Not logged</span>
                )}
              </div>
              <span className="text-[10px] text-[#6B6B6B] block mt-0.5">
                {dayWorkouts.length} session(s) logged
              </span>
            </div>
          </div>

          {/* Add Quick Action Bar */}
          {!isFormOpen && (
            <div className="flex gap-2">
              <button
                onClick={() => handleOpenAdd('walk')}
                className="flex-1 py-2.5 px-3 rounded-xl bg-white border border-[#EAEAE7] hover:border-[#0B8062]/50 text-[#171717] text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer shadow-xs"
              >
                <Footprints className="w-4 h-4 text-[#0B8062]" />
                <span>Log Walk / Steps</span>
              </button>
              <button
                onClick={() => handleOpenAdd('strength')}
                className="flex-1 py-2.5 px-3 rounded-xl bg-white border border-[#EAEAE7] hover:border-[#0B8062]/50 text-[#171717] text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer shadow-xs"
              >
                <Dumbbell className="w-4 h-4 text-[#0B8062]" />
                <span>Log Strength Workout</span>
              </button>
            </div>
          )}

          {/* Logging Form (Add / Edit) */}
          {isFormOpen && (
            <form
              onSubmit={handleSubmitForm}
              className="bg-white border border-[#EAEAE7] rounded-2xl p-5 space-y-4 shadow-[0_1px_3px_rgba(0,0,0,0.02)]"
            >
              <div className="flex items-center justify-between border-b border-[#EAEAE7] pb-3">
                <h3 className="text-sm font-bold text-[#171717] flex items-center gap-2">
                  {editingWorkoutId ? <Edit2 className="w-4 h-4 text-[#0B8062]" /> : <Plus className="w-4 h-4 text-[#0B8062]" />}
                  <span>{editingWorkoutId ? 'Edit Activity Session' : 'Record New Session'}</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  aria-label="Close workout form"
                  className="text-[#6B6B6B] hover:text-[#171717] p-2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Workout Type Selector */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { id: 'walk', label: 'Walk / Steps', icon: <Footprints className="w-3.5 h-3.5" /> },
                  { id: 'strength', label: 'Strength', icon: <Dumbbell className="w-3.5 h-3.5" /> },
                  { id: 'cardio', label: 'Cardio / Run', icon: <Activity className="w-3.5 h-3.5" /> },
                  { id: 'calisthenics', label: 'Bodyweight', icon: <Activity className="w-3.5 h-3.5" /> },
                ].map((t) => (
                  <button
                    type="button"
                    key={t.id}
                    onClick={() => {
                      setWorkoutType(t.id as WorkoutType);
                      if (t.id === 'walk' && !workoutTitle.includes('Session')) {
                        setWorkoutTitle('Morning / Evening Walk');
                      }
                    }}
                    className={`py-2 px-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                      workoutType === t.id
                        ? 'bg-[#0B8062] text-white shadow-xs'
                        : 'bg-[#F5F5F3] border border-[#EAEAE7] text-[#6B6B6B] hover:text-[#171717]'
                    }`}
                  >
                    {t.icon}
                    <span>{t.label}</span>
                  </button>
                ))}
              </div>

              {/* Title & Duration */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#171717] mb-1">
                    Activity Title
                  </label>
                  <input
                    type="text"
                    value={workoutTitle}
                    onChange={(e) => setWorkoutTitle(e.target.value)}
                    placeholder="e.g. Upper Body Push, Brisk Park Walk"
                    className="w-full bg-[#F5F5F3] border border-[#EAEAE7] rounded-xl px-3 py-2 text-xs text-[#171717] focus:outline-none focus:border-[#0B8062] focus:bg-white transition"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#171717] mb-1">
                    Duration (Minutes)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="600"
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(e.target.value)}
                    className="w-full bg-[#F5F5F3] border border-[#EAEAE7] rounded-xl px-3 py-2 text-xs text-[#171717] focus:outline-none focus:border-[#0B8062] focus:bg-white transition tabular-nums"
                    required
                  />
                </div>
              </div>

              {/* Steps & Distance (Special input for walk/cardio) */}
              {(workoutType === 'walk' || workoutType === 'cardio') && (
                <div className="grid grid-cols-2 gap-3 p-3 bg-[#F5F5F3] rounded-xl border border-[#EAEAE7]">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#171717] mb-1">
                      Reported Steps
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={stepsInput}
                      onChange={(e) => setStepsInput(e.target.value)}
                      placeholder="e.g. 5400"
                      className="w-full bg-white border border-[#EAEAE7] rounded-lg px-3 py-1.5 text-xs text-[#171717] tabular-nums focus:outline-none focus:border-[#0B8062]"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-semibold text-[#171717]">Distance</label>
                      <button
                        type="button"
                        onClick={() => setDistanceUnit(distanceUnit === 'km' ? 'miles' : 'km')}
                        className="text-[10px] font-bold text-[#0B8062] cursor-pointer"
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
                      className="w-full bg-white border border-[#EAEAE7] rounded-lg px-3 py-1.5 text-xs text-[#171717] tabular-nums focus:outline-none focus:border-[#0B8062]"
                    />
                  </div>
                </div>
              )}

              {/* Strength Exercises Section */}
              {(workoutType === 'strength' || workoutType === 'calisthenics') && (
                <div className="space-y-3 pt-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#171717]">
                      Exercises &amp; Working Sets
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-[#6B6B6B]">Weight:</span>
                      <button
                        type="button"
                        onClick={() => setWeightUnit('kg')}
                        className={`px-2 py-0.5 text-[10px] font-bold rounded cursor-pointer ${weightUnit === 'kg' ? 'bg-[#0B8062] text-white' : 'bg-[#F5F5F3] text-[#6B6B6B]'}`}
                      >
                        kg
                      </button>
                      <button
                        type="button"
                        onClick={() => setWeightUnit('lbs')}
                        className={`px-2 py-0.5 text-[10px] font-bold rounded cursor-pointer ${weightUnit === 'lbs' ? 'bg-[#0B8062] text-white' : 'bg-[#F5F5F3] text-[#6B6B6B]'}`}
                      >
                        lbs
                      </button>
                    </div>
                  </div>

                  {exercises.map((ex) => (
                    <div key={ex.id} className="bg-[#F5F5F3] border border-[#EAEAE7] rounded-xl p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <input
                          type="text"
                          value={ex.name}
                          onChange={(e) => handleUpdateExerciseName(ex.id, e.target.value)}
                          placeholder="Exercise name (e.g. Dumbbell Bench Press)"
                          className="bg-transparent text-xs font-bold text-[#171717] border-b border-dashed border-[#EAEAE7] focus:outline-none focus:border-[#0B8062] flex-1 py-1"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveExercise(ex.id)}
                          className="text-[#9CA3AF] hover:text-[#D64545] p-1 cursor-pointer"
                          title="Remove exercise"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* Sets list */}
                      <div className="space-y-1.5 pt-1">
                        {ex.sets.map((set, setIdx) => (
                          <div key={setIdx} className="flex items-center gap-2 text-xs text-[#171717]">
                            <span className="w-12 font-mono text-[11px] text-[#6B6B6B]">Set {set.setNumber}</span>
                            <input
                              type="number"
                              min="1"
                              value={set.reps}
                              onChange={(e) => handleUpdateSet(ex.id, setIdx, 'reps', e.target.value)}
                              className="w-14 bg-white border border-[#EAEAE7] rounded px-2 py-1 text-[#171717] text-center tabular-nums text-xs focus:outline-none focus:border-[#0B8062]"
                              placeholder="Reps"
                            />
                            <span className="text-[10px] text-[#6B6B6B]">reps @</span>
                            <input
                              type="number"
                              step="any"
                              min="0"
                              value={set.weightReported !== undefined ? set.weightReported : set.weightKg}
                              onChange={(e) => handleUpdateSet(ex.id, setIdx, 'weight', e.target.value)}
                              className="w-16 bg-white border border-[#EAEAE7] rounded px-2 py-1 text-[#171717] text-center tabular-nums text-xs focus:outline-none focus:border-[#0B8062]"
                              placeholder={weightUnit}
                            />
                            <span className="text-[10px] text-[#6B6B6B]">{weightUnit}</span>

                            <label className="flex items-center gap-1 ml-auto text-[10px] text-[#6B6B6B] cursor-pointer">
                              <input
                                type="checkbox"
                                checked={set.completed}
                                onChange={(e) => handleUpdateSet(ex.id, setIdx, 'completed', e.target.checked)}
                                className="accent-[#0B8062] rounded"
                              />
                              <span>Done</span>
                            </label>

                            <button
                              type="button"
                              onClick={() => handleRemoveSet(ex.id, setIdx)}
                              className="text-[#9CA3AF] hover:text-[#D64545] ml-1 px-1 cursor-pointer"
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleAddSet(ex.id)}
                        className="text-[11px] font-medium text-[#0B8062] hover:text-[#096e54] pt-1 cursor-pointer"
                      >
                        + Add Set
                      </button>
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={handleAddExercise}
                    className="w-full py-2 rounded-xl border border-dashed border-[#EAEAE7] hover:border-[#0B8062] text-xs font-semibold text-[#6B6B6B] hover:text-[#171717] transition cursor-pointer"
                  >
                    + Add Another Exercise
                  </button>
                </div>
              )}

              {/* Effort & Notes */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#EAEAE7]">
                <div>
                  <label className="block text-xs font-semibold text-[#171717] mb-1">
                    Perceived Exertion (RPE 1–10): {perceivedEffort}
                  </label>
                  <input
                    type="range"
                    min="1"
                    max="10"
                    value={perceivedEffort}
                    onChange={(e) => setPerceivedEffort(Number(e.target.value))}
                    className="w-full accent-[#0B8062]"
                  />
                  <div className="flex justify-between text-[10px] text-[#6B6B6B]">
                    <span>1 (Very Light)</span>
                    <span>7 (Moderate)</span>
                    <span>10 (Max Effort)</span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#171717] mb-1">
                    Performance Notes
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Energy, joint comfort, recovery feel..."
                    className="w-full bg-[#F5F5F3] border border-[#EAEAE7] rounded-xl px-3 py-2 text-xs text-[#171717] focus:outline-none focus:border-[#0B8062] focus:bg-white transition"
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
                  className="flex-1 py-2.5 rounded-xl bg-[#F5F5F3] hover:bg-[#EAEAE7] text-[#171717] text-xs font-semibold transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-[#0B8062] hover:bg-[#096e54] text-white font-semibold text-xs active:scale-[0.98] transition shadow-xs min-h-[44px] cursor-pointer"
                >
                  {editingWorkoutId ? 'Update Session' : 'Save Session'}
                </button>
              </div>
            </form>
          )}

          {/* Logged Workouts List for Selected Date */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#171717]">
              Logged Sessions for Date ({dayWorkouts.length})
            </h3>

            {dayWorkouts.length === 0 ? (
              <div className="bg-white border border-[#EAEAE7] rounded-2xl p-8 text-center shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
                <Activity className="w-8 h-8 text-[#9CA3AF] mx-auto mb-2 opacity-50" />
                <p className="text-xs text-[#171717] font-medium">
                  Workouts: Not logged for this date.
                </p>
                <p className="text-[11px] text-[#6B6B6B] mt-1 mb-4">
                  No movement or workout activities recorded yet.
                </p>
                <button
                  onClick={() => handleOpenAdd('strength')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B8062] hover:bg-[#096e54] text-white text-xs font-semibold transition cursor-pointer shadow-xs"
                >
                  <Plus className="w-3.5 h-3.5 text-white" />
                  <span>Log Activity Session</span>
                </button>
              </div>
            ) : (
              dayWorkouts.map((wo) => (
                <div key={wo.id} className="bg-white border border-[#EAEAE7] rounded-2xl p-4 space-y-3 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#E4F6EF] flex items-center justify-center text-[#0B8062]">
                        {wo.workoutType === 'walk' ? (
                          <Footprints className="w-5 h-5 text-[#0B8062]" />
                        ) : (
                          <Dumbbell className="w-5 h-5 text-[#0B8062]" />
                        )}
                      </div>
                      <div>
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-[#0B8062] block">
                          {wo.workoutType} · {wo.durationMinutes} mins
                        </span>
                        <h4 className="text-sm font-bold text-[#171717]">
                          {wo.title}
                        </h4>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleOpenEdit(wo)}
                        className="p-1.5 text-[#6B6B6B] hover:text-[#171717] rounded-lg hover:bg-[#F5F5F3] transition cursor-pointer"
                        title="Edit workout"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onDeleteWorkout(wo.id)}
                        className="p-1.5 text-[#9CA3AF] hover:text-[#D64545] rounded-lg hover:bg-red-50 transition cursor-pointer"
                        title="Delete workout"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Reported Steps / Distance */}
                  {(wo.stepsReported || wo.distanceKm || wo.distanceReported) && (
                    <div className="flex flex-wrap items-center gap-4 text-xs text-[#171717] pt-1 border-t border-[#EAEAE7]">
                      {wo.stepsReported && (
                        <span className="tabular-nums">
                          <Footprints className="w-3.5 h-3.5 inline mr-1 text-[#0B8062]" />
                          {wo.stepsReported.toLocaleString()} steps (user-reported)
                        </span>
                      )}
                      {(wo.distanceReported || wo.distanceKm) && (
                        <span className="tabular-nums text-[#6B6B6B]">
                          Distance: {wo.distanceReported || wo.distanceKm} {wo.distanceUnit || 'km'}
                        </span>
                      )}
                      {wo.perceivedEffort && (
                        <span className="text-[#6B6B6B] text-[11px]">
                          RPE: {wo.perceivedEffort}/10
                        </span>
                      )}
                    </div>
                  )}

                  {/* Exercises with Progressive Overload Analysis */}
                  {wo.exercises && wo.exercises.length > 0 && (
                    <div className="bg-[#F5F5F3] rounded-xl p-3 space-y-3 border border-[#EAEAE7]">
                      <span className="text-[10px] text-[#6B6B6B] uppercase tracking-wider block font-semibold">
                        Exercises &amp; Progressive Overload Check:
                      </span>
                      {wo.exercises.map((ex, i) => {
                        const overloadResult = analyzeProgressiveOverload(ex, wo.date, workouts);
                        return (
                          <div key={i} className="text-xs space-y-1 border-b border-[#EAEAE7] pb-2 last:border-b-0 last:pb-0">
                            <div className="flex items-center justify-between">
                              <span className="font-semibold text-[#171717]">{ex.name}</span>
                              <span className="text-[10px] text-[#6B6B6B]">
                                {ex.sets.map((s) => `${s.reps}r @ ${s.weightReported || s.weightKg || 0}${s.weightUnit || 'kg'}`).join(' · ')}
                              </span>
                            </div>

                            {/* Honest Overload Badge */}
                            {overloadResult.hasPriorData ? (
                              <div className={`p-2 rounded-lg text-[11px] ${
                                overloadResult.overloadStatus === 'overload_achieved'
                                  ? 'bg-[#E4F6EF] border border-[#19B58A]/30 text-[#0B8062]'
                                  : overloadResult.overloadStatus === 'matched'
                                  ? 'bg-white border border-[#EAEAE7] text-[#171717]'
                                  : 'bg-amber-50 border border-amber-200 text-amber-800'
                              }`}>
                                <div className="font-semibold flex items-center gap-1">
                                  <Sparkles className="w-3 h-3 text-[#0B8062]" />
                                  <span>{overloadResult.headline}</span>
                                </div>
                                <p className="text-[10px] opacity-90 mt-0.5">{overloadResult.comparisonDetails}</p>
                                <p className="text-[10px] italic mt-1 opacity-80">{overloadResult.suggestion}</p>
                              </div>
                            ) : (
                              <div className="p-2 rounded-lg text-[10px] bg-white border border-[#EAEAE7] text-[#6B6B6B]">
                                <span className="font-semibold text-[#171717]">Baseline Session:</span> No earlier comparable session recorded. {overloadResult.suggestion}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {wo.notes && (
                    <p className="text-[11px] text-[#6B6B6B] italic">
                      "{wo.notes}"
                    </p>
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
          <div className="bg-white border border-[#EAEAE7] rounded-2xl p-4 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#171717] mb-1">
              Movement History Timeline
            </h3>
            <p className="text-[11px] text-[#6B6B6B]">
              Aggregated from self-reported walking, steps, and workout sessions across dates.
            </p>
          </div>

          {workouts.length === 0 ? (
            <div className="bg-white border border-[#EAEAE7] rounded-2xl p-8 text-center text-[#6B6B6B] text-xs shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
              No movement sessions recorded yet across any dates.
            </div>
          ) : (
            <div className="space-y-3">
              {Array.from(new Set(workouts.map((w) => w.date)))
                .sort((a, b) => b.localeCompare(a))
                .map((d) => {
                  const dayWs = workouts.filter((w) => w.date === d);
                  const dayMinutes = dayWs.reduce((acc, w) => acc + (w.durationMinutes || 0), 0);
                  const daySteps = dayWs.reduce((acc, w) => acc + (w.stepsReported || 0), 0);

                  return (
                    <div
                      key={d}
                      onClick={() => {
                        onSelectDate(d);
                        setActiveSubView('log');
                      }}
                      className="bg-white border border-[#EAEAE7] hover:border-[#0B8062]/40 rounded-2xl p-4 cursor-pointer transition shadow-[0_1px_3px_rgba(0,0,0,0.02)]"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-[#171717] flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-[#0B8062]" />
                          <span>{d}</span>
                        </span>
                        <span className="text-[11px] text-[#6B6B6B]">
                          {dayWs.length} session(s) · {dayMinutes}m active
                        </span>
                      </div>

                      <div className="flex items-center gap-4 text-xs text-[#171717]">
                        {daySteps > 0 && (
                          <span className="tabular-nums">
                            <Footprints className="w-3.5 h-3.5 inline mr-1 text-[#0B8062]" />
                            {daySteps.toLocaleString()} steps
                          </span>
                        )}
                        <span className="text-[#6B6B6B]">
                          {dayWs.map((w) => w.title).join(', ')}
                        </span>
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      )}

      {/* View 3: Progressive Overload Tracker */}
      {activeSubView === 'overload' && (
        <div className="space-y-4">
          <div className="bg-white border border-[#EAEAE7] rounded-2xl p-4 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#171717] mb-1 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#0B8062]" />
              <span>Progressive Overload Analyzer</span>
            </h3>
            <p className="text-[11px] text-[#6B6B6B] leading-relaxed">
              Analyzes genuine volume and load increments strictly against earlier recorded sessions. Never invents progressions or recommends excessive volume.
            </p>

            {allHistoricalExercises.length > 0 && (
              <div className="mt-3">
                <label className="block text-[11px] font-semibold text-[#171717] mb-1">
                  Select Exercise to Inspect
                </label>
                <select
                  value={selectedExerciseForHistory}
                  onChange={(e) => setSelectedExerciseForHistory(e.target.value)}
                  className="w-full bg-[#F5F5F3] border border-[#EAEAE7] rounded-xl px-3 py-2 text-xs text-[#171717] focus:outline-none focus:border-[#0B8062] focus:bg-white transition"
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
            <div className="bg-white border border-[#EAEAE7] rounded-2xl p-8 text-center text-[#6B6B6B] text-xs shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
              No strength exercises recorded yet. Log a workout with exercises to begin tracking progression.
            </div>
          ) : (
            <div className="space-y-3">
              <h4 className="text-xs font-bold text-[#171717] uppercase tracking-wider">
                Session History for "{selectedExerciseForHistory}"
              </h4>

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
                    <div key={wo.id} className="bg-white border border-[#EAEAE7] rounded-2xl p-4 space-y-2 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#171717]">{wo.date}</span>
                        <span className="text-[11px] text-[#0B8062] font-semibold">{wo.title}</span>
                      </div>

                      <div className="text-xs text-[#171717]">
                        {targetEx.sets
                          .map((s) => `${s.reps}r @ ${s.weightReported || s.weightKg || 0}${s.weightUnit || 'kg'}`)
                          .join(' · ')}
                      </div>

                      <div className={`p-2.5 rounded-xl text-[11px] ${
                        result.overloadStatus === 'overload_achieved'
                          ? 'bg-[#E4F6EF] border border-[#19B58A]/30 text-[#0B8062]'
                          : result.overloadStatus === 'matched'
                          ? 'bg-[#F5F5F3] border border-[#EAEAE7] text-[#171717]'
                          : result.overloadStatus === 'first_session'
                          ? 'bg-[#F5F5F3] border border-[#EAEAE7] text-[#6B6B6B]'
                          : 'bg-amber-50 border border-amber-200 text-amber-800'
                      }`}>
                        <div className="font-semibold flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-[#0B8062]" />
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
    </div>
  );
};

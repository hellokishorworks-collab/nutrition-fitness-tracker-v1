import React, { useMemo, useState } from 'react';
import { MealEntry, MealType, SavedMealTemplate } from '../../types';
import { DateNavigator } from '../common/DateNavigator';
import { getMealConfidenceStatus } from '../common/NutritionConfidenceBadge';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { WellnessPageHeader } from '../common/BotanicalArt';
import { getIllustrativeMealPhoto } from '../../config/assets';
import { formatKcal, formatGrams } from '../../utils/nutritionCalculations';
import { NEPAL_TIMEZONE, formatDisplayDate, getPastDates } from '../../utils/nepalTime';
import { Plus, ChevronRight, Trash2, Bookmark, Search, CalendarDays, History } from 'lucide-react';

interface DiaryHistoryScreenProps {
  selectedDate: string;
  onSelectDate: (date: string) => void;
  timezone?: string;
  meals: MealEntry[];
  savedMeals?: SavedMealTemplate[];
  onOpenMealDetails: (meal: MealEntry) => void;
  onOpenAddFood: (mealType?: MealType) => void;
  onLogSavedMealToDate?: (template: SavedMealTemplate) => void;
  onDeleteSavedMeal?: (id: string) => void;
  onOpenSavedMeals?: () => void;
  onDeleteMeal: (mealId: string) => void;
}

const MEAL_TYPES: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];
const MEAL_DOT_COLOR: Record<MealType, string> = {
  breakfast: 'var(--macro-protein)',
  lunch: 'var(--macro-carbs)',
  dinner: 'var(--macro-fat)',
  snack: 'var(--macro-fiber)',
};

export const DiaryHistoryScreen: React.FC<DiaryHistoryScreenProps> = ({
  selectedDate,
  onSelectDate,
  timezone = NEPAL_TIMEZONE,
  meals,
  savedMeals = [],
  onOpenMealDetails,
  onOpenAddFood,
  onLogSavedMealToDate,
  onDeleteSavedMeal,
  onOpenSavedMeals,
  onDeleteMeal,
}) => {
  const [subTab, setSubTab] = useState<'history' | 'saved'>('history');
  const [viewMode, setViewMode] = useState<'day' | 'recent'>('day');
  const [searchQuery, setSearchQuery] = useState('');
  const [mealTypeFilter, setMealTypeFilter] = useState<'all' | MealType>('all');
  const [mealPendingDelete, setMealPendingDelete] = useState<MealEntry | null>(null);
  const [templatePendingDelete, setTemplatePendingDelete] = useState<SavedMealTemplate | null>(null);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const matchesFilters = (meal: MealEntry) => {
    if (mealTypeFilter !== 'all' && meal.mealType !== mealTypeFilter) return false;
    if (!normalizedQuery) return true;
    return (
      meal.title.toLowerCase().includes(normalizedQuery) ||
      meal.foodItems.some((item) => item.name.toLowerCase().includes(normalizedQuery)) ||
      (meal.notes && meal.notes.toLowerCase().includes(normalizedQuery))
    );
  };

  const dayMeals = useMemo(() => meals.filter((m) => m.date === selectedDate), [meals, selectedDate]);
  const filteredDayMeals = useMemo(() => dayMeals.filter(matchesFilters), [dayMeals, mealTypeFilter, normalizedQuery]);

  const recent14Dates = useMemo(() => new Set(getPastDates(14, timezone)), [timezone]);
  const recentGroupedByDate = useMemo(() => {
    const filtered = meals.filter((m) => recent14Dates.has(m.date) && matchesFilters(m));
    const map = new Map<string, MealEntry[]>();
    filtered.forEach((meal) => {
      const list = map.get(meal.date) || [];
      list.push(meal);
      map.set(meal.date, list);
    });
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [meals, recent14Dates, mealTypeFilter, normalizedQuery]);

  const totalCalories = dayMeals.reduce((acc, m) => acc + (m.totalCalories || 0), 0);
  const totalProtein = dayMeals.reduce((acc, m) => acc + (m.totalProtein || 0), 0);
  const totalCarbs = dayMeals.reduce((acc, m) => acc + (m.totalCarbs || 0), 0);
  const totalFat = dayMeals.reduce((acc, m) => acc + (m.totalFat || 0), 0);

  const filteredSavedMeals = useMemo(() => {
    return savedMeals.filter((t) => {
      if (mealTypeFilter !== 'all' && t.mealType !== mealTypeFilter) return false;
      if (!normalizedQuery) return true;
      return (
        t.title.toLowerCase().includes(normalizedQuery) ||
        t.foodItems.some((item) => item.name.toLowerCase().includes(normalizedQuery))
      );
    });
  }, [savedMeals, mealTypeFilter, normalizedQuery]);

  const visibleMealTypes = mealTypeFilter === 'all' ? MEAL_TYPES : [mealTypeFilter];

  const renderMealRow = (meal: MealEntry) => {
    const conf = getMealConfidenceStatus(meal);
    const thumbSrc = meal.photoUrl || getIllustrativeMealPhoto(meal.mealType, meal.title);
    return (
      <div
        key={meal.id}
        className="bg-subtle border border-line rounded-2xl p-3 flex items-center justify-between gap-3 group hover:border-accent/40 transition"
      >
        <button
          type="button"
          onClick={() => onOpenMealDetails(meal)}
          className="flex items-center gap-3 flex-1 cursor-pointer min-w-0 text-left rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <div className="w-11 h-11 rounded-full overflow-hidden shrink-0 ring-2 ring-card shadow-xs bg-card">
            <img
              src={thumbSrc}
              alt={meal.photoUrl ? `${meal.title} photo` : `Illustrative ${meal.mealType} meal`}
              loading="lazy"
              width={44}
              height={44}
              className="w-full h-full object-cover"
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-xs sm:text-[13px] font-semibold text-ink group-hover:text-accent-text transition truncate">
                {meal.title}
              </span>
              {conf.label && (
                <span
                  className={`text-[9px] font-semibold px-1.5 py-0.5 rounded-full shrink-0 border ${
                    conf.hasAmbiguous
                      ? 'bg-danger-soft text-danger-text border-line'
                      : 'bg-warn-soft text-warn-text border-warn-line'
                  }`}
                >
                  {conf.label}
                </span>
              )}
            </div>
            <p className="text-[11px] text-ink-muted truncate mt-0.5">
              {meal.foodItems.map((i) => `${i.name} (${i.quantity}×)`).join(', ')}
            </p>
            <p className="text-[10px] text-ink-muted tabular-nums mt-0.5">
              P {formatGrams(meal.totalProtein)}g · C {formatGrams(meal.totalCarbs)}g · F{' '}
              {formatGrams(meal.totalFat)}g
            </p>
          </div>
        </button>

        <div className="flex items-center gap-1 shrink-0">
          <span className="text-xs font-bold text-accent-text tabular-nums mr-1">
            {formatKcal(meal.totalCalories)} cal
          </span>
          <button
            type="button"
            onClick={() => setMealPendingDelete(meal)}
            aria-label={`Delete ${meal.title}`}
            className="p-2 text-ink-muted hover:text-danger-text rounded-lg hover:bg-card transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger"
            title="Delete meal"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onOpenMealDetails(meal)}
            aria-label={`View details for ${meal.title}`}
            className="p-2 text-ink-muted hover:text-ink rounded-lg hover:bg-card transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-4 pb-safe-nav space-y-4 animate-fade-in">
      {/* Editorial Botanical Header + History / Saved Meals Switcher */}
      <WellnessPageHeader
        title="Food Diary"
        subtitle="Search past logs, review daily meals, or reuse saved templates."
        rightSlot={
          <div
            className="inline-flex bg-subtle p-1 rounded-full border border-line text-xs"
            role="tablist"
            aria-label="Diary section"
          >
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'history'}
              onClick={() => setSubTab('history')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full font-semibold transition cursor-pointer ${
                subTab === 'history' ? 'bg-card text-ink shadow-2xs' : 'text-ink-muted hover:text-ink'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>History</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'saved'}
              onClick={() => {
                if (!onLogSavedMealToDate && onOpenSavedMeals) {
                  onOpenSavedMeals();
                } else {
                  setSubTab('saved');
                }
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full font-semibold transition cursor-pointer ${
                subTab === 'saved' ? 'bg-card text-ink shadow-2xs' : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" />
              <span>Saved ({savedMeals.length})</span>
            </button>
          </div>
        }
      />

      {/* Search & Meal-Type Filter Bar */}
      <div className="kio-card rounded-2xl p-3.5 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              subTab === 'history'
                ? 'Search meals or foods (e.g. Dal Bhat, Eggs, Momo)...'
                : 'Filter saved meal templates...'
            }
            aria-label="Search diary"
            className="w-full bg-subtle border border-line rounded-xl pl-9 pr-3 py-2 text-xs sm:text-sm text-ink placeholder:text-ink-muted/70 focus:outline-none focus:border-accent focus:bg-card transition"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
            {(['all', ...MEAL_TYPES] as const).map((filterId) => (
              <button
                key={filterId}
                type="button"
                aria-pressed={mealTypeFilter === filterId}
                onClick={() => setMealTypeFilter(filterId)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold capitalize transition cursor-pointer whitespace-nowrap ${
                  mealTypeFilter === filterId
                    ? 'bg-accent text-white'
                    : 'bg-subtle border border-line text-ink-muted hover:text-ink'
                }`}
              >
                {filterId}
              </button>
            ))}
          </div>

          {subTab === 'history' && (
            <div className="inline-flex bg-subtle p-0.5 rounded-lg border border-line text-[11px]">
              <button
                type="button"
                aria-pressed={viewMode === 'day'}
                onClick={() => setViewMode('day')}
                className={`px-2.5 py-1 rounded-md font-semibold transition cursor-pointer ${
                  viewMode === 'day' ? 'bg-card text-ink shadow-2xs' : 'text-ink-muted hover:text-ink'
                }`}
              >
                Selected Day
              </button>
              <button
                type="button"
                aria-pressed={viewMode === 'recent'}
                onClick={() => setViewMode('recent')}
                className={`px-2.5 py-1 rounded-md font-semibold transition cursor-pointer ${
                  viewMode === 'recent' ? 'bg-card text-ink shadow-2xs' : 'text-ink-muted hover:text-ink'
                }`}
              >
                Recent 14 Days
              </button>
            </div>
          )}
        </div>
      </div>

      {/* TAB 1: MEAL HISTORY */}
      {subTab === 'history' && viewMode === 'day' && (
        <>
          <DateNavigator selectedDate={selectedDate} onSelectDate={onSelectDate} timezone={timezone} />

          {/* Daily Diary Summary Strip */}
          <div className="kio-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted block">
                Logged Intake for Date
              </span>
              <span className="text-xl sm:text-2xl font-bold text-ink tabular-nums">
                {formatKcal(totalCalories)}{' '}
                <span className="text-xs font-normal text-ink-muted">kcal total</span>
              </span>
            </div>
            <div className="text-right text-xs text-ink-muted tabular-nums">
              <p>
                Protein: <span className="text-ink font-semibold">{formatGrams(totalProtein)}g</span>
              </p>
              <p className="mt-0.5">
                Carbs: <span className="text-ink font-semibold">{formatGrams(totalCarbs)}g</span> · Fat:{' '}
                <span className="text-ink font-semibold">{formatGrams(totalFat)}g</span>
              </p>
            </div>
          </div>

          {/* Meals Grouped by Type */}
          <div className="space-y-3.5">
            {visibleMealTypes.map((type) => {
              const typeMeals = filteredDayMeals.filter((m) => m.mealType === type);
              const typeCalories = typeMeals.reduce((acc, m) => acc + (m.totalCalories || 0), 0);

              return (
                <section key={type} className="kio-card rounded-2xl p-4">
                  <div className="flex items-center justify-between border-b border-line pb-2 mb-3">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: MEAL_DOT_COLOR[type] }}
                        aria-hidden="true"
                      />
                      <h2 className="text-xs font-bold uppercase tracking-wider text-ink capitalize">
                        {type}
                      </h2>
                    </div>
                    <span className="text-xs font-semibold text-ink-muted tabular-nums">
                      {typeMeals.length > 0 ? `${formatKcal(typeCalories)} kcal` : 'Not logged'}
                    </span>
                  </div>

                  {typeMeals.length === 0 ? (
                    <div className="flex items-center justify-between gap-3 py-1">
                      <p className="text-xs text-ink-muted">
                        {normalizedQuery
                          ? `No ${type} matches "${searchQuery.trim()}".`
                          : `No ${type} logged for this date.`}
                      </p>
                      <button
                        type="button"
                        onClick={() => onOpenAddFood(type)}
                        className="inline-flex items-center gap-1.5 text-xs text-accent-text font-semibold cursor-pointer px-3 py-1.5 rounded-lg bg-accent-soft hover:opacity-90 transition shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Log {type}</span>
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2">{typeMeals.map(renderMealRow)}</div>
                  )}
                </section>
              );
            })}
          </div>
        </>
      )}

      {/* TAB 1B: RECENT 14 DAYS TIMELINE */}
      {subTab === 'history' && viewMode === 'recent' && (
        <div className="space-y-3.5">
          {recentGroupedByDate.length === 0 ? (
            <div className="kio-card rounded-2xl p-8 text-center">
              <CalendarDays className="w-7 h-7 text-ink-muted mx-auto mb-2 stroke-[1.6]" />
              <p className="text-sm font-semibold text-ink">No matching meals in the past 14 days</p>
              <p className="text-xs text-ink-muted mt-1">
                Try clearing your search or meal filter, or switch back to Selected Day.
              </p>
            </div>
          ) : (
            recentGroupedByDate.map(([dateKey, dateMeals]) => {
              const dateCalories = dateMeals.reduce((acc, m) => acc + (m.totalCalories || 0), 0);
              return (
                <section key={dateKey} className="kio-card rounded-2xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between border-b border-line pb-2">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectDate(dateKey);
                        setViewMode('day');
                      }}
                      className="text-xs font-bold text-ink hover:text-accent-text transition cursor-pointer flex items-center gap-1.5"
                    >
                      <CalendarDays className="w-3.5 h-3.5 text-accent-text" />
                      <span>{formatDisplayDate(dateKey, timezone)}</span>
                    </button>
                    <span className="text-xs font-semibold text-ink-muted tabular-nums">
                      {dateMeals.length} meal{dateMeals.length > 1 ? 's' : ''} · {formatKcal(dateCalories)} kcal
                    </span>
                  </div>
                  <div className="space-y-2">{dateMeals.map(renderMealRow)}</div>
                </section>
              );
            })
          )}
        </div>
      )}

      {/* TAB 2: SAVED MEALS */}
      {subTab === 'saved' && (
        <div className="space-y-3">
          {filteredSavedMeals.length === 0 ? (
            <div className="kio-card rounded-2xl p-8 text-center">
              <Bookmark className="w-8 h-8 text-ink-muted mx-auto mb-2 stroke-[1.5]" />
              <p className="text-sm font-semibold text-ink">
                {savedMeals.length === 0 ? 'No saved meals yet' : 'No matching saved meals'}
              </p>
              <p className="text-xs text-ink-muted mt-1 max-w-xs mx-auto">
                {savedMeals.length === 0
                  ? 'Open any logged meal and tap "Save as Template" to reuse it in one tap.'
                  : 'Try clearing your search or meal-type filter.'}
              </p>
            </div>
          ) : (
            filteredSavedMeals.map((template) => (
              <div
                key={template.id}
                className="kio-card hover:border-accent/40 rounded-2xl p-4 transition space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="text-[10px] uppercase font-semibold text-accent-text block tracking-wider">
                      {template.mealType} · Used {template.frequencyUsed}×
                    </span>
                    <h2 className="text-sm font-semibold text-ink mt-0.5 truncate">
                      {template.title}
                    </h2>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-sm font-bold text-ink tabular-nums">
                      {formatKcal(template.totalCalories)} kcal
                    </span>
                    {onDeleteSavedMeal && (
                      <button
                        type="button"
                        onClick={() => setTemplatePendingDelete(template)}
                        className="p-2 text-ink-muted hover:text-danger-text rounded-lg hover:bg-subtle transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger"
                        aria-label={`Delete saved meal ${template.title}`}
                        title="Delete template"
                      >
                        <Trash2 className="w-3.5 h-3.5 stroke-[1.85]" />
                      </button>
                    )}
                  </div>
                </div>

                <p className="text-xs text-ink-muted line-clamp-2">
                  {template.foodItems.map((i) => `${i.name} (${i.quantity}×)`).join(' · ')}
                </p>

                <div className="flex items-center justify-between pt-2.5 border-t border-line gap-2">
                  <span className="text-[11px] text-ink-muted tabular-nums">
                    P {formatGrams(template.totalProtein)}g · C {formatGrams(template.totalCarbs)}g · F{' '}
                    {formatGrams(template.totalFat)}g
                  </span>

                  {onLogSavedMealToDate && (
                    <button
                      type="button"
                      onClick={() => onLogSavedMealToDate(template)}
                      className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-accent hover:bg-accent-hover rounded-xl active:scale-95 transition cursor-pointer shadow-xs min-h-[38px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      <Plus className="w-3.5 h-3.5 stroke-[2]" />
                      <span>Log to {selectedDate.slice(5)}</span>
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Accessible Delete Confirmation Dialog (Meal) */}
      <ConfirmDialog
        isOpen={mealPendingDelete !== null}
        title="Delete this meal?"
        description={
          mealPendingDelete
            ? `Remove "${mealPendingDelete.title}" (${formatKcal(mealPendingDelete.totalCalories)} kcal) from your diary?`
            : ''
        }
        confirmLabel="Delete Meal"
        cancelLabel="Keep"
        destructive
        onConfirm={() => {
          if (mealPendingDelete) {
            onDeleteMeal(mealPendingDelete.id);
          }
          setMealPendingDelete(null);
        }}
        onCancel={() => setMealPendingDelete(null)}
      />

      {/* Accessible Delete Confirmation Dialog (Saved Meal) */}
      <ConfirmDialog
        isOpen={templatePendingDelete !== null}
        title="Delete saved meal?"
        description={
          templatePendingDelete
            ? `Remove "${templatePendingDelete.title}" from your quick templates? Existing diary entries will not be affected.`
            : ''
        }
        confirmLabel="Delete Template"
        cancelLabel="Keep"
        destructive
        onConfirm={() => {
          if (templatePendingDelete && onDeleteSavedMeal) {
            onDeleteSavedMeal(templatePendingDelete.id);
          }
          setTemplatePendingDelete(null);
        }}
        onCancel={() => setTemplatePendingDelete(null)}
      />
    </div>
  );
};

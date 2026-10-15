import React from 'react';
import { MealEntry } from '../../types';
import { DateNavigator } from '../common/DateNavigator';
import { formatKcal, formatGrams } from '../../utils/nutritionCalculations';
import { Plus, ChevronRight, Trash2, Utensils } from 'lucide-react';

interface DiaryHistoryScreenProps {
  selectedDate: string;
  onSelectDate: (date: string) => void;
  meals: MealEntry[];
  onOpenMealDetails: (meal: MealEntry) => void;
  onOpenAddFood: () => void;
  onDeleteMeal: (mealId: string) => void;
}

export const DiaryHistoryScreen: React.FC<DiaryHistoryScreenProps> = ({
  selectedDate,
  onSelectDate,
  meals,
  onOpenMealDetails,
  onOpenAddFood,
  onDeleteMeal,
}) => {
  const dayMeals = meals.filter((m) => m.date === selectedDate);
  const totalCalories = dayMeals.reduce((acc, m) => acc + (m.totalCalories || 0), 0);
  const totalProtein = dayMeals.reduce((acc, m) => acc + (m.totalProtein || 0), 0);
  const totalCarbs = dayMeals.reduce((acc, m) => acc + (m.totalCarbs || 0), 0);
  const totalFat = dayMeals.reduce((acc, m) => acc + (m.totalFat || 0), 0);

  // Group by meal type
  const mealTypes: Array<MealEntry['mealType']> = ['breakfast', 'lunch', 'dinner', 'snack'];

  return (
    <div className="max-w-2xl mx-auto px-4 py-4 pb-28">
      {/* Date Switcher */}
      <DateNavigator selectedDate={selectedDate} onSelectDate={onSelectDate} />

      {/* Daily Diary Summary Strip */}
      <div className="bg-white border border-[#EAEAE7] rounded-2xl p-4 mb-5 shadow-[0_1px_3px_rgba(0,0,0,0.02)] flex items-center justify-between">
        <div>
          <span className="text-[11px] font-medium uppercase tracking-wider text-[#777777] block">
            Logged Intake for Date
          </span>
          <span className="text-xl sm:text-2xl font-bold text-[#171717] tabular-nums">
            {formatKcal(totalCalories)}{' '}
            <span className="text-xs font-normal text-[#777777]">kcal total</span>
          </span>
        </div>
        <div className="text-right text-xs text-[#777777] tabular-nums">
          <p>
            Protein: <span className="text-[#171717] font-semibold">{formatGrams(totalProtein)}g</span>
          </p>
          <p className="mt-0.5">
            Carbs: <span className="text-[#171717] font-semibold">{formatGrams(totalCarbs)}g</span> · Fat:{' '}
            <span className="text-[#171717] font-semibold">{formatGrams(totalFat)}g</span>
          </p>
        </div>
      </div>

      {/* Meals Grouped by Type */}
      <div className="space-y-4">
        {mealTypes.map((type) => {
          const typeMeals = dayMeals.filter((m) => m.mealType === type);
          const typeCalories = typeMeals.reduce((acc, m) => acc + (m.totalCalories || 0), 0);

          return (
            <div
              key={type}
              className="bg-white border border-[#EAEAE7] rounded-2xl p-4 shadow-[0_1px_3px_rgba(0,0,0,0.02)]"
            >
              <div className="flex items-center justify-between border-b border-[#EAEAE7] pb-2 mb-3">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#19B58A]" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#171717] capitalize">
                    {type}
                  </h3>
                </div>
                <span className="text-xs font-semibold text-[#777777] tabular-nums">
                  {typeMeals.length > 0 ? `${formatKcal(typeCalories)} kcal` : 'Not logged'}
                </span>
              </div>

              {typeMeals.length === 0 ? (
                <div className="py-2 text-center">
                  <p className="text-xs text-[#999999] mb-2">No {type} logged for this date.</p>
                  <button
                    onClick={onOpenAddFood}
                    className="inline-flex items-center gap-1.5 text-xs text-[#19B58A] hover:text-[#159a75] font-semibold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Log {type}</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  {typeMeals.map((meal) => (
                    <div
                      key={meal.id}
                      className="bg-[#F5F5F3] border border-[#EAEAE7] rounded-xl p-3 flex items-center justify-between gap-3 group hover:border-[#19B58A]/40 transition"
                    >
                      <div
                        onClick={() => onOpenMealDetails(meal)}
                        className="flex-1 cursor-pointer min-w-0"
                      >
                        <h4 className="text-xs font-semibold text-[#171717] group-hover:text-[#19B58A] transition truncate">
                          {meal.title}
                        </h4>
                        <p className="text-[11px] text-[#777777] truncate mt-0.5">
                          {meal.foodItems.map((i) => `${i.name} (${i.quantity}x)`).join(', ')}
                        </p>
                        <p className="text-[10px] text-[#999999] tabular-nums mt-1">
                          P: {formatGrams(meal.totalProtein)}g · C: {formatGrams(meal.totalCarbs)}g · F:{' '}
                          {formatGrams(meal.totalFat)}g
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs font-semibold text-[#171717] tabular-nums">
                          ~{formatKcal(meal.totalCalories)} kcal
                        </span>
                        <button
                          onClick={() => {
                            if (window.confirm(`Delete "${meal.title}"?`)) {
                              onDeleteMeal(meal.id);
                            }
                          }}
                          className="p-1.5 text-[#999999] hover:text-[#DC2626] rounded-lg hover:bg-white transition cursor-pointer"
                          title="Delete meal"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => onOpenMealDetails(meal)}
                          className="p-1.5 text-[#777777] hover:text-[#171717] rounded-lg hover:bg-white transition cursor-pointer"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

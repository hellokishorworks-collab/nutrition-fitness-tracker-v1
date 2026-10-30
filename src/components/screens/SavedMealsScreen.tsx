import React from 'react';
import { SavedMealTemplate, MealEntry } from '../../types';
import { formatKcal, formatGrams } from '../../utils/nutritionCalculations';
import { Bookmark, Plus, Trash2, ArrowRight } from 'lucide-react';

interface SavedMealsScreenProps {
  savedMeals: SavedMealTemplate[];
  onLogSavedMealToDate: (template: SavedMealTemplate) => void;
  onDeleteSavedMeal: (id: string) => void;
  selectedDate: string;
}

export const SavedMealsScreen: React.FC<SavedMealsScreenProps> = ({
  savedMeals,
  onLogSavedMealToDate,
  onDeleteSavedMeal,
  selectedDate,
}) => {
  return (
    <div className="max-w-2xl mx-auto px-4 py-4 pb-28">
      <div className="mb-5">
        <h2 className="text-xl md:text-2xl font-bold text-[#171717] tracking-tight">
          Saved Meals &amp; Templates
        </h2>
        <p className="text-xs text-[#6B6B6B] mt-1">
          One-tap logging for meals you eat frequently. Logs directly to {selectedDate}.
        </p>
      </div>

      {savedMeals.length === 0 ? (
        <div className="bg-white border border-[#EAEAE7] rounded-2xl p-8 text-center shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
          <Bookmark className="w-8 h-8 text-[#9CA3AF] mx-auto mb-2" />
          <p className="text-sm font-semibold text-[#171717]">No saved meals yet</p>
          <p className="text-xs text-[#6B6B6B] mt-1">
            When reviewing any logged meal, tap "Save as Template" to add it here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {savedMeals.map((template) => (
            <div
              key={template.id}
              className="bg-white border border-[#EAEAE7] hover:border-[#0B8062]/40 rounded-2xl p-4 transition shadow-[0_1px_3px_rgba(0,0,0,0.02)] space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-[10px] uppercase font-bold text-[#0B8062] block">
                    {template.mealType} · Used {template.frequencyUsed} times
                  </span>
                  <h4 className="text-sm font-bold text-[#171717] mt-0.5">
                    {template.title}
                  </h4>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-[#171717] tabular-nums">
                    ~{formatKcal(template.totalCalories)} kcal
                  </span>
                  <button
                    onClick={() => onDeleteSavedMeal(template.id)}
                    className="p-1.5 text-[#9CA3AF] hover:text-[#D64545] transition cursor-pointer"
                    title="Delete saved template"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Items summary */}
              <div className="text-xs text-[#6B6B6B] line-clamp-2">
                {template.foodItems.map(i => `${i.name} (${i.quantity}x)`).join(' · ')}
              </div>

              {/* Macros bar & Quick Log CTA */}
              <div className="flex items-center justify-between pt-2 border-t border-[#EAEAE7]">
                <span className="text-[11px] text-[#6B6B6B] tabular-nums">
                  P: {formatGrams(template.totalProtein)}g · C: {formatGrams(template.totalCarbs)}g · F: {formatGrams(template.totalFat)}g
                </span>

                <button
                  onClick={() => onLogSavedMealToDate(template)}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0B8062] hover:bg-[#096e54] rounded-xl active:scale-95 transition cursor-pointer shadow-xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Log to {selectedDate.slice(5)}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

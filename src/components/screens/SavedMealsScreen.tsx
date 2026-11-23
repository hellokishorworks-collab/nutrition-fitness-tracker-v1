import React, { useMemo, useState } from 'react';
import { SavedMealTemplate } from '../../types';
import { formatKcal, formatGrams } from '../../utils/nutritionCalculations';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { WellnessPageHeader } from '../common/BotanicalArt';
import { getIllustrativeMealPhoto } from '../../config/assets';
import { Bookmark, Plus, Search, Trash2 } from 'lucide-react';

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
  const [searchQuery, setSearchQuery] = useState('');
  const [templatePendingDelete, setTemplatePendingDelete] = useState<SavedMealTemplate | null>(null);

  const filteredTemplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return savedMeals;
    return savedMeals.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.mealType.toLowerCase().includes(q) ||
        t.foodItems.some((item) => item.name.toLowerCase().includes(q))
    );
  }, [savedMeals, searchQuery]);

  return (
    <div className="max-w-2xl mx-auto px-4 py-4 pb-safe-nav space-y-4 animate-fade-in">
      <WellnessPageHeader
        title="Saved Meals"
        subtitle={`One-tap logging for frequent meals. Logs directly to ${selectedDate}.`}
      />

      {savedMeals.length > 0 && (
        <div className="kio-card p-3">
          <div className="relative">
            <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search saved meal templates..."
              aria-label="Search saved meal templates"
              className="w-full bg-subtle border border-line rounded-xl pl-9 pr-3 py-2 text-xs sm:text-sm text-ink placeholder:text-ink-muted/70 focus:outline-none focus:border-accent focus:bg-card transition"
            />
          </div>
        </div>
      )}

      {filteredTemplates.length === 0 ? (
        <div className="kio-card p-8 text-center">
          <Bookmark className="w-8 h-8 text-ink-muted mx-auto mb-2 stroke-[1.5]" />
          <p className="text-sm font-semibold text-ink">
            {savedMeals.length === 0 ? 'No saved meals yet' : 'No matching saved meals'}
          </p>
          <p className="text-xs text-ink-muted mt-1 max-w-xs mx-auto">
            {savedMeals.length === 0
              ? 'Open any logged meal and tap "Save as Template" to reuse it in one tap.'
              : 'Try clearing your search query.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredTemplates.map((template) => (
            <div
              key={template.id}
              className="kio-card-interactive p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={getIllustrativeMealPhoto(template.mealType, template.title)}
                    alt={`Illustrative ${template.mealType} dish`}
                    loading="lazy"
                    width={46}
                    height={46}
                    className="w-11 h-11 rounded-full object-cover ring-2 ring-card shadow-xs shrink-0"
                  />
                  <div className="min-w-0">
                    <span className="text-[10px] uppercase font-semibold text-accent-text block tracking-wider">
                      {template.mealType} · Used {template.frequencyUsed}×
                    </span>
                    <h2 className="text-sm font-bold text-ink mt-0.5 truncate">
                      {template.title}
                    </h2>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-sm font-bold text-accent-text tabular-nums">
                    {formatKcal(template.totalCalories)} cal
                  </span>
                  <button
                    type="button"
                    onClick={() => setTemplatePendingDelete(template)}
                    className="p-2 text-ink-muted hover:text-danger-text rounded-lg hover:bg-subtle transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger"
                    aria-label={`Delete saved meal ${template.title}`}
                    title="Delete template"
                  >
                    <Trash2 className="w-3.5 h-3.5 stroke-[1.85]" />
                  </button>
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

                <button
                  type="button"
                  onClick={() => onLogSavedMealToDate(template)}
                  className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-full kio-cta-primary cursor-pointer min-h-[38px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[2.2]" />
                  <span>Log to {selectedDate.slice(5)}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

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
          if (templatePendingDelete) {
            onDeleteSavedMeal(templatePendingDelete.id);
          }
          setTemplatePendingDelete(null);
        }}
        onCancel={() => setTemplatePendingDelete(null)}
      />
    </div>
  );
};

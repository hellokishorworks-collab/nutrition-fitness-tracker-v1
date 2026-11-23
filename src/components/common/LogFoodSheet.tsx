import React, { useEffect, useId, useRef } from 'react';
import { Camera, Mic, Search, Tag, Bookmark, X, ChevronRight } from 'lucide-react';
import type { MealType } from '../../types';

interface LogFoodSheetProps {
  isOpen: boolean;
  onClose: () => void;
  defaultMealType?: MealType;
  onChooseScan: () => void;
  onChooseDescribe: () => void;
  onChooseSearch: () => void;
  onChooseLabel: () => void;
  onChooseSavedMeals: () => void;
}

/**
 * Unified camera-first Log Food entry hub using native HTML <dialog>.
 * Consolidates all food logging paths into one clear primary action without competing buttons.
 */
export const LogFoodSheet: React.FC<LogFoodSheetProps> = ({
  isOpen,
  onClose,
  onChooseScan,
  onChooseDescribe,
  onChooseSearch,
  onChooseLabel,
  onChooseSavedMeals,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) {
      dialog.returnValue = '';
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      if (isOpen) onClose();
    };
    dialog.addEventListener('close', handleClose);

    // Bounding-box light-dismiss fallback when closedby="any" is unsupported
    let cleanupPointer: (() => void) | undefined;
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const isOutside = (e: PointerEvent) => {
        const rect = dialog.getBoundingClientRect();
        return (
          e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom
        );
      };
      let pressedOutside = false;
      const onDown = (e: PointerEvent) => {
        pressedOutside = isOutside(e);
      };
      const onUp = (e: PointerEvent) => {
        if (pressedOutside && isOutside(e) && dialog.open) dialog.close();
        pressedOutside = false;
      };
      dialog.addEventListener('pointerdown', onDown);
      dialog.addEventListener('pointerup', onUp);
      cleanupPointer = () => {
        dialog.removeEventListener('pointerdown', onDown);
        dialog.removeEventListener('pointerup', onUp);
      };
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
      cleanupPointer?.();
    };
  }, [isOpen, onClose]);

  const runAction = (action: () => void) => {
    onClose();
    action();
  };

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby={titleId}
      className="m-auto w-[calc(100%-1.5rem)] max-w-sm rounded-3xl bg-card border border-line p-5 shadow-2xl text-left text-ink"
    >
      <div className="space-y-3.5">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h2 id={titleId} className="font-serif-display text-lg font-bold text-ink tracking-tight">
              Log Food
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Choose the fastest way to record your meal.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Log Food menu"
            className="w-9 h-9 rounded-full bg-subtle hover:bg-elevated text-ink-muted hover:text-ink flex items-center justify-center transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <X className="w-4 h-4 stroke-[2]" />
          </button>
        </div>

        {/* Primary Action: Scan Meal Photo */}
        <button
          type="button"
          onClick={() => runAction(onChooseScan)}
          className="w-full flex items-center justify-between p-4 rounded-2xl kio-cta-primary cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <Camera className="w-5 h-5 stroke-[2]" />
            </div>
            <div className="text-left">
              <span className="text-sm font-bold block leading-tight">Scan a Meal</span>
              <span className="text-xs text-white/85 block mt-0.5">
                Camera or photo library · AI breakdown
              </span>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-white/80 shrink-0" />
        </button>

        {/* Secondary Primary Methods: Describe/Speak & Search */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => runAction(onChooseDescribe)}
            className="flex flex-col items-start gap-2 p-3.5 rounded-xl bg-subtle hover:bg-elevated border border-line text-left transition cursor-pointer min-h-[84px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <div className="w-8 h-8 rounded-lg bg-accent-soft text-accent-text flex items-center justify-center">
              <Mic className="w-4 h-4 stroke-[2]" />
            </div>
            <div>
              <span className="text-xs font-semibold text-ink block">Describe or Speak</span>
              <span className="text-[11px] text-ink-muted block">English or Nepali</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => runAction(onChooseSearch)}
            className="flex flex-col items-start gap-2 p-3.5 rounded-xl bg-subtle hover:bg-elevated border border-line text-left transition cursor-pointer min-h-[84px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <div className="w-8 h-8 rounded-lg bg-accent-soft text-accent-text flex items-center justify-center">
              <Search className="w-4 h-4 stroke-[2]" />
            </div>
            <div>
              <span className="text-xs font-semibold text-ink block">Search Foods</span>
              <span className="text-[11px] text-ink-muted block">79 verified staples</span>
            </div>
          </button>
        </div>

        {/* Less Frequent Options */}
        <div className="pt-2.5 border-t border-line flex items-center gap-2">
          <button
            type="button"
            onClick={() => runAction(onChooseSavedMeals)}
            className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-card hover:bg-subtle border border-line text-xs font-medium text-ink transition cursor-pointer min-h-[42px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <Bookmark className="w-3.5 h-3.5 text-ink-muted stroke-[1.85]" />
            <span>Saved Meals</span>
          </button>

          <button
            type="button"
            onClick={() => runAction(onChooseLabel)}
            className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-card hover:bg-subtle border border-line text-xs font-medium text-ink transition cursor-pointer min-h-[42px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <Tag className="w-3.5 h-3.5 text-ink-muted stroke-[1.85]" />
            <span>Nutrition Label</span>
          </button>
        </div>
      </div>
    </dialog>
  );
};

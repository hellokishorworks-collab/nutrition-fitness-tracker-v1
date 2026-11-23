import React, { useState, useRef, useEffect, useId } from 'react';
import {
  Camera,
  X,
  Info,
  Image as ImageIcon,
  RefreshCw,
  AlertTriangle,
  Mic,
} from 'lucide-react';
import { MealType } from '../../types';
import { optimizeFoodImage } from '../../utils/imageOptimizer';
import { SAMPLE_MEAL_PHOTOS } from '../../data/sampleMeals';

interface ScanFoodModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPhotoSelected: (photoSrc: string, mealType: MealType) => void;
  defaultMealType?: MealType;
  onSwitchToVoice?: () => void;
}

/**
 * Native HTML <dialog> camera-first capture sheet.
 * Honest framing (no fake live camera feed), instant Esc & backdrop light-dismiss.
 */
export const ScanFoodModal: React.FC<ScanFoodModalProps> = ({
  isOpen,
  onClose,
  onPhotoSelected,
  defaultMealType = 'lunch',
  onSwitchToVoice,
}) => {
  const [mealType, setMealType] = useState<MealType>(defaultMealType);
  const [showGuide, setShowGuide] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dialogRef = useRef<HTMLDialogElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const defaultSample = SAMPLE_MEAL_PHOTOS[0];

  useEffect(() => {
    if (defaultMealType) setMealType(defaultMealType);
  }, [defaultMealType]);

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

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessing(true);
    setError(null);
    try {
      const optimized = await optimizeFoodImage(file, 1280, 0.82);
      onPhotoSelected(optimized.dataUrl, mealType);
      onClose();
    } catch (err: unknown) {
      console.error('Scan photo error:', err);
      setError(err instanceof Error ? err.message : 'Unable to prepare selected photo.');
    } finally {
      setIsProcessing(false);
      e.target.value = '';
    }
  };

  const handleSelectSample = (samplePath: string) => {
    onPhotoSelected(samplePath, mealType);
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby={titleId}
      className="m-auto w-[calc(100%-1.5rem)] max-w-sm rounded-3xl bg-card border border-line p-0 shadow-2xl text-ink overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-line">
        <div>
          <h2 id={titleId} className="font-serif-display text-base font-bold text-ink">
            Scan a Meal
          </h2>
          <p className="text-[11px] text-ink-muted">Photos are analyzed in memory and never stored.</p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setShowGuide((prev) => !prev)}
            aria-expanded={showGuide}
            aria-label="Photo tips"
            className={`w-9 h-9 rounded-xl flex items-center justify-center transition cursor-pointer ${
              showGuide ? 'bg-accent-soft text-accent-text' : 'text-ink-muted hover:text-ink hover:bg-subtle'
            }`}
          >
            <Info className="w-4 h-4 stroke-[1.85]" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close scanner"
            className="w-9 h-9 rounded-xl text-ink-muted hover:text-ink hover:bg-subtle flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-4 h-4 stroke-[2]" />
          </button>
        </div>
      </div>

      <div className="p-4 space-y-4">
        {/* Meal Type Selector */}
        <div className="grid grid-cols-4 gap-1 p-1 bg-subtle rounded-xl border border-line">
          {(['breakfast', 'lunch', 'dinner', 'snack'] as MealType[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setMealType(t)}
              aria-pressed={mealType === t}
              className={`py-1.5 text-xs font-semibold rounded-lg capitalize transition cursor-pointer ${
                mealType === t ? 'bg-card text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {/* Optional Tips */}
        {showGuide && (
          <div className="bg-subtle border border-line rounded-xl p-3 text-xs text-ink-muted space-y-1 animate-fade-in">
            <p className="font-semibold text-ink text-[11px]">For the cleanest estimate:</p>
            <p>• Shoot from above in even light with bowls separated.</p>
            <p>• You can edit portions, grams, and cooking oil before saving.</p>
          </div>
        )}

        {error && (
          <div className="p-3 bg-danger-soft border border-line rounded-xl text-xs text-danger-text flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {isProcessing ? (
          <div className="py-8 text-center space-y-2">
            <RefreshCw className="w-6 h-6 text-accent-text animate-spin mx-auto" />
            <p className="text-xs font-semibold text-ink">Optimizing photo...</p>
          </div>
        ) : (
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              className="w-full flex items-center justify-center gap-2.5 py-3.5 px-4 rounded-full kio-cta-primary font-semibold text-sm min-h-[48px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <Camera className="w-5 h-5 stroke-[2]" />
              <span>Take Photo</span>
            </button>

            <button
              type="button"
              onClick={() => galleryInputRef.current?.click()}
              className="w-full flex items-center justify-center gap-2.5 py-3 px-4 rounded-full bg-subtle hover:bg-elevated border border-line text-ink font-semibold text-xs transition min-h-[44px] cursor-pointer"
            >
              <ImageIcon className="w-4 h-4 text-ink-muted stroke-[1.85]" />
              <span>Choose from Photo Library</span>
            </button>

            {/* Sample Plate Tryout */}
            <div className="pt-2.5 border-t border-line flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => handleSelectSample(defaultSample.serverPath)}
                className="flex items-center gap-2.5 text-left hover:bg-subtle px-2 py-1.5 rounded-xl transition cursor-pointer flex-1 min-w-0"
              >
                <img
                  src={defaultSample.previewUrl}
                  alt={defaultSample.title}
                  className="w-9 h-9 rounded-lg object-cover border border-line shrink-0"
                />
                <span className="min-w-0">
                  <span className="text-xs font-semibold text-ink block truncate">
                    Try Sample Plate
                  </span>
                  <span className="text-[11px] text-ink-muted block truncate">
                    Dal Bhat Thali
                  </span>
                </span>
              </button>

              {onSwitchToVoice && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onSwitchToVoice();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-subtle hover:bg-elevated text-xs font-semibold text-ink transition cursor-pointer shrink-0"
                >
                  <Mic className="w-3.5 h-3.5 text-accent-text" />
                  <span>Speak</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileChange}
        className="hidden"
        aria-label="Capture photo with camera"
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
        aria-label="Choose photo from library"
      />
    </dialog>
  );
};

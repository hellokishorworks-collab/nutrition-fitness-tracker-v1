import React, { useState, useRef, useEffect } from 'react';
import {
  Camera,
  X,
  Info,
  Image as ImageIcon,
  Check,
  RefreshCw,
  AlertTriangle,
  Sparkles,
  ChevronRight,
  Sun,
  Maximize2,
  Mic,
} from 'lucide-react';
import { MealType } from '../../types';
import { optimizeFoodImage } from '../../utils/imageOptimizer';

interface ScanFoodModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPhotoSelected: (photoSrc: string, mealType: MealType) => void;
  defaultMealType?: MealType;
  onSwitchToVoice?: () => void;
}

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

  // Hidden inputs for camera capture & photo library
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (defaultMealType) {
      setMealType(defaultMealType);
    }
  }, [defaultMealType]);

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessing(true);
    setError(null);

    try {
      const optimized = await optimizeFoodImage(file, 1280, 0.82);
      onPhotoSelected(optimized.dataUrl, mealType);
      onClose();
    } catch (err: any) {
      console.error('Scan photo error:', err);
      setError(err.message || 'Unable to optimize selected photo.');
    } finally {
      setIsProcessing(false);
      e.target.value = '';
    }
  };

  const handleSelectSample = (sampleUrl: string) => {
    onPhotoSelected(sampleUrl, mealType);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-3 sm:p-5 animate-fade-in"
    >
      <div className="w-full max-w-sm bg-[#171717] rounded-3xl overflow-hidden shadow-2xl border border-white/10 flex flex-col max-h-[95vh]">
        {/* Top Header Bar */}
        <div className="flex items-center justify-between px-4 py-3 bg-black/40">
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition cursor-pointer"
            aria-label="Close scanner"
          >
            <X className="w-5 h-5" />
          </button>

          {/* Meal Type Capsule */}
          <div className="flex items-center bg-white/10 rounded-full p-0.5">
            {(['breakfast', 'lunch', 'dinner', 'snack'] as MealType[]).map((t) => (
              <button
                key={t}
                onClick={() => setMealType(t)}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-full capitalize transition cursor-pointer ${
                  mealType === t ? 'bg-[#0B8062] text-white shadow-xs' : 'text-white/60 hover:text-white'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <button
            onClick={() => setShowGuide(!showGuide)}
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition cursor-pointer"
            aria-label="Scanning tips"
          >
            <Info className="w-4 h-4" />
          </button>
        </div>

        {/* Camera Viewfinder Area */}
        <div className="relative flex-1 min-h-[320px] bg-neutral-900 flex flex-col items-center justify-center overflow-hidden">
          {/* Subtle background preview graphic */}
          <div className="absolute inset-0 opacity-40 bg-cover bg-center" style={{ backgroundImage: `url('/src/assets/images/dal_bhat_thali_1791957181433.jpg')` }} />
          <div className="absolute inset-0 bg-black/40" />

          {/* Viewfinder Target Framing Brackets (matches reference UI) */}
          <div className="relative w-64 h-64 z-10 pointer-events-none flex items-center justify-center">
            {/* Top-Left */}
            <div className="absolute top-0 left-0 w-10 h-10 border-t-3 border-l-3 border-white rounded-tl-2xl shadow-sm" />
            {/* Top-Right */}
            <div className="absolute top-0 right-0 w-10 h-10 border-t-3 border-r-3 border-white rounded-tr-2xl shadow-sm" />
            {/* Bottom-Left */}
            <div className="absolute bottom-0 left-0 w-10 h-10 border-b-3 border-l-3 border-white rounded-bl-2xl shadow-sm" />
            {/* Bottom-Right */}
            <div className="absolute bottom-0 right-0 w-10 h-10 border-b-3 border-r-3 border-white rounded-br-2xl shadow-sm" />

            {/* Central Focal Aim */}
            <div className="text-center px-4">
              <Camera className="w-8 h-8 text-white/70 mx-auto mb-2 animate-pulse" />
              <p className="text-xs text-white/90 font-medium drop-shadow-md">
                Align plate inside the frame
              </p>
              <span className="text-[10px] text-white/60 block mt-0.5">
                Nepali &amp; global food AI detection
              </span>
            </div>
          </div>

          {/* Processing Spinner Overlay */}
          {isProcessing && (
            <div className="absolute inset-0 z-20 bg-black/75 backdrop-blur-xs flex flex-col items-center justify-center text-center p-4">
              <RefreshCw className="w-8 h-8 text-[#0B8062] animate-spin mb-3" />
              <p className="text-sm font-semibold text-white">Preparing photograph...</p>
              <p className="text-xs text-white/60 mt-1">Calibrating resolution for Gemini AI</p>
            </div>
          )}

          {/* Tips Overlay if toggled */}
          {showGuide && (
            <div className="absolute inset-x-3 bottom-3 z-20 bg-white text-[#171717] rounded-2xl p-4 shadow-xl border border-white/20 animate-fade-in text-left">
              <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-[#EAEAE7]">
                <h5 className="text-xs font-bold text-[#171717] uppercase tracking-wider">
                  Ready to Scan Your Meal?
                </h5>
                <button
                  onClick={() => setShowGuide(false)}
                  className="text-xs text-[#6B6B6B] hover:text-[#171717]"
                >
                  Close
                </button>
              </div>
              <ul className="text-xs space-y-1.5 text-[#6B6B6B]">
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#0B8062]" />
                  <span>Center the meal within the viewfinder.</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#0B8062]" />
                  <span>Ensure good, even lighting conditions.</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#0B8062]" />
                  <span>Keep food items visible and unobstructed.</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#0B8062]" />
                  <span>Include all side dishes, dal, and pickles.</span>
                </li>
              </ul>
            </div>
          )}
        </div>

        {/* Error notification if any */}
        {error && (
          <div className="px-4 py-2 bg-red-950/80 border-t border-red-800 text-red-200 text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
            <span className="truncate">{error}</span>
          </div>
        )}

        {/* Shutter & Controls Bottom Bar (matches reference screen 3) */}
        <div className="bg-black/90 px-6 py-5 flex items-center justify-between border-t border-white/10">
          {/* Gallery Picker Button */}
          <button
            onClick={() => galleryInputRef.current?.click()}
            className="flex flex-col items-center gap-1 text-white/80 hover:text-white transition cursor-pointer"
            aria-label="Select photo from library"
          >
            <div className="w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition">
              <ImageIcon className="w-5 h-5" />
            </div>
            <span className="text-[10px] text-white/60">Gallery</span>
          </button>

          {/* Primary Shutter Button */}
          <button
            onClick={() => cameraInputRef.current?.click()}
            className="w-18 h-18 rounded-full border-4 border-white/80 p-1 flex items-center justify-center active:scale-95 transition cursor-pointer shadow-lg hover:border-white"
            aria-label="Capture photo"
          >
            <div className="w-full h-full rounded-full bg-white hover:bg-neutral-100 transition shadow-inner" />
          </button>

          {/* Quick Demo Sample Picker */}
          <button
            onClick={() => handleSelectSample('/src/assets/images/dal_bhat_thali_1791957181433.jpg')}
            className="flex flex-col items-center gap-1 text-white/80 hover:text-white transition cursor-pointer"
            aria-label="Try with sample meal"
          >
            <div className="w-11 h-11 rounded-full overflow-hidden border-2 border-white/30 hover:border-white transition">
              <img
                src="/src/assets/images/dal_bhat_thali_1791957181433.jpg"
                alt="Sample Dal Bhat"
                className="w-full h-full object-cover"
              />
            </div>
            <span className="text-[10px] text-white/60">Sample</span>
          </button>
        </div>

        {/* Voice Alternative Action */}
        {onSwitchToVoice && (
          <div className="px-4 pb-3 pt-1 text-center bg-black/60 border-t border-white/5">
            <button
              onClick={() => {
                onClose();
                onSwitchToVoice();
              }}
              className="inline-flex items-center gap-1.5 text-xs text-white/70 hover:text-white transition cursor-pointer"
            >
              <Mic className="w-3.5 h-3.5 text-[#0B8062]" />
              <span>Or speak your meal: <strong className="text-white underline font-medium">Voice Entry</strong></span>
            </button>
          </div>
        )}

        {/* Hidden Native File Inputs */}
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
      </div>
    </div>
  );
};

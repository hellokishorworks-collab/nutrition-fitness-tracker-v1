import React, { useState, useEffect } from 'react';
import {
  calculateBmi,
  calculateBmiImperial,
  getBmiClassification,
  getHealthyWeightRange,
  getBmiGaugePercentage,
  cmToInches,
  inchesToCm,
  kgToLbs,
  lbsToKg,
} from '../../utils/bmiCalculations';
import { Scale, Info, Check, ArrowRight, ShieldCheck, ChevronDown, ChevronUp } from 'lucide-react';

interface BmiCalculatorProps {
  initialHeightCm?: number;
  initialWeightKg?: number;
  units?: 'metric' | 'imperial';
  onSaveToProfile?: (weightKg: number, heightCm: number) => void;
  onLogWeightEntry?: (weightKg: number, date?: string) => void;
  variant?: 'full' | 'compact' | 'card';
  title?: string;
  showCalibrationSliders?: boolean;
}

export const BmiCalculator: React.FC<BmiCalculatorProps> = ({
  initialHeightCm = 175,
  initialWeightKg = 70,
  units: defaultUnits = 'metric',
  onSaveToProfile,
  onLogWeightEntry,
  variant = 'card',
  title = 'Your BMI (Body Mass Index)',
  showCalibrationSliders = true,
}) => {
  const [units, setUnits] = useState<'metric' | 'imperial'>(defaultUnits);
  const [standard, setStandard] = useState<'who' | 'asian'>('who');

  // Metric state
  const [heightCm, setHeightCm] = useState<number>(initialHeightCm || 175);
  const [weightKg, setWeightKg] = useState<number>(initialWeightKg || 70);

  // Imperial display state
  const [heightInches, setHeightInches] = useState<number>(cmToInches(initialHeightCm || 175));
  const [weightLbs, setWeightLbs] = useState<number>(kgToLbs(initialWeightKg || 70));

  const [savedSuccess, setSavedSuccess] = useState(false);
  const [showSliders, setShowSliders] = useState(false);
  const [showInfo, setShowInfo] = useState(false);

  // Synchronize when initial props change
  useEffect(() => {
    if (initialHeightCm) {
      setHeightCm(initialHeightCm);
      setHeightInches(cmToInches(initialHeightCm));
    }
    if (initialWeightKg) {
      setWeightKg(initialWeightKg);
      setWeightLbs(kgToLbs(initialWeightKg));
    }
  }, [initialHeightCm, initialWeightKg]);

  // Handle Height Changes
  const handleHeightCmChange = (val: number) => {
    setHeightCm(val);
    setHeightInches(cmToInches(val));
  };

  const handleHeightInchesChange = (val: number) => {
    setHeightInches(val);
    setHeightCm(inchesToCm(val));
  };

  // Handle Weight Changes
  const handleWeightKgChange = (val: number) => {
    setWeightKg(val);
    setWeightLbs(kgToLbs(val));
  };

  const handleWeightLbsChange = (val: number) => {
    setWeightLbs(val);
    setWeightKg(lbsToKg(val));
  };

  // Current BMI (weightKg first, heightCm second)
  const currentBmi = calculateBmi(weightKg, heightCm);
  const classification = currentBmi ? getBmiClassification(currentBmi, standard) : null;
  const healthyRange = heightCm ? getHealthyWeightRange(heightCm) : null;
  const gaugePercent = currentBmi ? getBmiGaugePercentage(currentBmi) : 50;

  // Handle Save (avoid duplicate weight log when onSaveToProfile already persists weight)
  const handleSave = () => {
    if (onSaveToProfile) {
      onSaveToProfile(weightKg, heightCm);
    } else if (onLogWeightEntry) {
      onLogWeightEntry(weightKg);
    }
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2400);
  };

  const feet = Math.floor(heightInches / 12);
  const remainingInches = Math.round(heightInches % 12);

  return (
    <div className="bg-white border border-[#EAEAE7] rounded-3xl p-5 shadow-[0_1px_3px_rgba(0,0,0,0.02)] space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-[#171717] tracking-tight">{title}</h3>

        <div className="flex items-center gap-1.5">
          <div className="flex items-center bg-[#F5F5F3] p-0.5 rounded-lg border border-[#EAEAE7]">
            <button
              type="button"
              onClick={() => setUnits('metric')}
              className={`px-2 py-0.5 text-[11px] font-semibold rounded-md transition cursor-pointer ${
                units === 'metric' ? 'bg-white text-[#171717] shadow-xs' : 'text-[#6B6B6B] hover:text-[#171717]'
              }`}
            >
              Metric
            </button>
            <button
              type="button"
              onClick={() => setUnits('imperial')}
              className={`px-2 py-0.5 text-[11px] font-semibold rounded-md transition cursor-pointer ${
                units === 'imperial' ? 'bg-white text-[#171717] shadow-xs' : 'text-[#6B6B6B] hover:text-[#171717]'
              }`}
            >
              Imperial
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowInfo(!showInfo)}
            className="w-7 h-7 rounded-lg text-[#6B6B6B] hover:text-[#171717] hover:bg-[#F5F5F3] flex items-center justify-center transition cursor-pointer"
            title="Standards Information"
            aria-label="Standards Information"
          >
            <Info className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Info Callout */}
      {showInfo && (
        <div className="p-3 bg-[#F5F5F3] border border-[#EAEAE7] rounded-xl text-xs space-y-2 text-[#171717] animate-fade-in">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-xs">Standard Guidelines</span>
            <div className="flex items-center gap-1 text-[11px]">
              <button
                type="button"
                onClick={() => setStandard('who')}
                className={`px-2 py-0.5 rounded cursor-pointer ${standard === 'who' ? 'bg-[#0B8062] text-white font-semibold' : 'text-[#6B6B6B]'}`}
              >
                WHO Standard
              </button>
              <button
                type="button"
                onClick={() => setStandard('asian')}
                className={`px-2 py-0.5 rounded cursor-pointer ${standard === 'asian' ? 'bg-[#0B8062] text-white font-semibold' : 'text-[#6B6B6B]'}`}
              >
                South Asian
              </button>
            </div>
          </div>
          <p className="text-[11px] text-[#6B6B6B] leading-relaxed">
            BMI evaluates mass relative to stature. South Asian populations recognize a healthy threshold up to 23.0.
          </p>
        </div>
      )}

      {/* Hero Number & Classification Line (Matches Reference Screen 3) */}
      <div className="flex items-baseline gap-2 pt-1">
        <span className="text-3xl sm:text-4xl font-extrabold text-[#171717] tabular-nums tracking-tight">
          {currentBmi ? currentBmi.toFixed(1) : '—'}
        </span>
        <span className="text-xs text-[#6B6B6B] font-medium">Your weight is</span>
        {classification && (
          <span
            className="px-2.5 py-0.5 text-xs font-semibold rounded-full"
            style={{
              backgroundColor: classification.bgColor,
              color: classification.color,
              border: `1px solid ${classification.borderColor}`,
            }}
          >
            {classification.label}
          </span>
        )}
      </div>

      {/* Continuous Gradient Spectrum Bar (Matches Reference Screen 3) */}
      <div className="pt-2">
        <div className="relative w-full h-3.5 rounded-full overflow-hidden bg-gradient-to-r from-[#3B82F6] via-[#10B981] via-[#F59E0B] to-[#EF4444]" />

        {/* Vertical Needle Slider */}
        <div className="relative w-full h-4 -mt-3.5 pointer-events-none">
          <div
            className="absolute top-0 w-1.5 h-5 bg-[#171717] rounded-full shadow-md -translate-x-1/2 border border-white transition-all duration-300"
            style={{ left: `${Math.max(2, Math.min(98, gaugePercent))}%` }}
          />
        </div>

        {/* 4-Item Legend with Color Dots (Matches Reference Screen 3) */}
        <div className="flex items-center justify-between text-[11px] text-[#6B6B6B] pt-2 px-1 flex-wrap gap-1">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#3B82F6]" />
            <span>Underweight</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#10B981]" />
            <span>Healthy</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#F59E0B]" />
            <span>Overweight</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#EF4444]" />
            <span>Obese</span>
          </span>
        </div>
      </div>

      {/* Healthy Weight Benchmark for Height */}
      {healthyRange && (
        <div className="flex items-center justify-between p-3 rounded-2xl bg-[#F5F5F3] border border-[#EAEAE7] text-xs">
          <div>
            <span className="font-semibold text-[#171717] block">
              Healthy Target Range:
            </span>
            <span className="text-[11px] text-[#6B6B6B]">
              For height of {units === 'metric' ? `${heightCm} cm` : `${feet}'${remainingInches}"`} (BMI 18.5 – 24.9)
            </span>
          </div>
          <span className="text-xs font-bold text-[#0B8062] tabular-nums shrink-0 ml-2">
            {units === 'metric'
              ? `${healthyRange.minKg} – ${healthyRange.maxKg} kg`
              : `${healthyRange.minLbs} – ${healthyRange.maxLbs} lbs`}
          </span>
        </div>
      )}

      {/* Toggle Sliders & Calibration */}
      {showCalibrationSliders && (
        <div className="pt-1">
          <button
            type="button"
            onClick={() => setShowSliders(!showSliders)}
            className="flex items-center justify-between w-full text-xs font-semibold text-[#6B6B6B] hover:text-[#171717] py-1 cursor-pointer"
          >
            <span>Adjust Height &amp; Weight Values</span>
            {showSliders ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {showSliders && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2.5 animate-fade-in">
              {/* Height Slider */}
              <div className="space-y-1.5 bg-[#FAFAF9] p-3 rounded-xl border border-[#EAEAE7]">
                <div className="flex items-center justify-between text-xs">
                  <label className="font-semibold text-[#171717]">
                    Height {units === 'metric' ? '(cm)' : '(inches)'}
                  </label>
                  <span className="text-xs font-bold text-[#171717] tabular-nums">
                    {units === 'metric' ? `${heightCm} cm` : `${feet} ft ${remainingInches} in`}
                  </span>
                </div>
                {units === 'metric' ? (
                  <input
                    type="range"
                    min="120"
                    max="220"
                    value={heightCm}
                    onChange={(e) => handleHeightCmChange(Number(e.target.value))}
                    className="w-full accent-[#0B8062] cursor-pointer"
                  />
                ) : (
                  <input
                    type="range"
                    min="48"
                    max="86"
                    value={heightInches}
                    onChange={(e) => handleHeightInchesChange(Number(e.target.value))}
                    className="w-full accent-[#0B8062] cursor-pointer"
                  />
                )}
              </div>

              {/* Weight Slider */}
              <div className="space-y-1.5 bg-[#FAFAF9] p-3 rounded-xl border border-[#EAEAE7]">
                <div className="flex items-center justify-between text-xs">
                  <label className="font-semibold text-[#171717]">
                    Weight {units === 'metric' ? '(kg)' : '(lbs)'}
                  </label>
                  <span className="text-xs font-bold text-[#171717] tabular-nums">
                    {units === 'metric' ? `${weightKg} kg` : `${weightLbs} lbs`}
                  </span>
                </div>
                {units === 'metric' ? (
                  <input
                    type="range"
                    min="35"
                    max="160"
                    step="0.5"
                    value={weightKg}
                    onChange={(e) => handleWeightKgChange(Number(e.target.value))}
                    className="w-full accent-[#0B8062] cursor-pointer"
                  />
                ) : (
                  <input
                    type="range"
                    min="77"
                    max="350"
                    step="1"
                    value={weightLbs}
                    onChange={(e) => handleWeightLbsChange(Number(e.target.value))}
                    className="w-full accent-[#0B8062] cursor-pointer"
                  />
                )}
              </div>

              {/* Save Button */}
              {(onSaveToProfile || onLogWeightEntry) && (
                <div className="sm:col-span-2 pt-1">
                  <button
                    type="button"
                    onClick={handleSave}
                    className="w-full py-2.5 px-4 bg-[#171717] hover:bg-black text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer shadow-xs min-h-[42px]"
                  >
                    {savedSuccess ? (
                      <>
                        <Check className="w-4 h-4 text-[#10B981]" />
                        <span>Profile &amp; History Updated!</span>
                      </>
                    ) : (
                      <>
                        <span>Update Weight in Profile</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Transparency Disclaimer */}
      <div className="flex items-start gap-2 text-[10px] text-[#6B6B6B] pt-1">
        <ShieldCheck className="w-3.5 h-3.5 text-[#0B8062] shrink-0 mt-0.5" />
        <p>
          BMI serves as a screening benchmark of body mass relative to height. It does not measure body fat percentage directly. Use alongside daily whole-food habits and regular physical movement.
        </p>
      </div>
    </div>
  );
};

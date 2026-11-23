import React, { useState, useEffect } from 'react';
import {
  calculateBmi,
  getBmiClassification,
  getHealthyWeightRange,
  getBmiGaugePercentage,
  cmToInches,
  inchesToCm,
  kgToLbs,
  lbsToKg,
} from '../../utils/bmiCalculations';
import { Info, Check, ArrowRight, ShieldCheck, ChevronDown, ChevronUp, ShieldAlert } from 'lucide-react';

interface BmiCalculatorProps {
  initialHeightCm?: number;
  initialWeightKg?: number;
  units?: 'metric' | 'imperial';
  isUnder18?: boolean;
  onSaveToProfile?: (weightKg: number, heightCm: number) => void;
  onLogWeightEntry?: (weightKg: number, date?: string) => void;
  title?: string;
  showCalibrationSliders?: boolean;
}

const CATEGORY_BADGE_CLASSES = {
  underweight: 'bg-subtle text-ink border-line',
  normal: 'bg-accent-soft text-accent-text border-accent/25',
  overweight: 'bg-warn-soft text-warn-text border-warn-line',
  obese: 'bg-danger-soft text-danger-text border-danger/25',
} as const;

export const BmiCalculator: React.FC<BmiCalculatorProps> = ({
  initialHeightCm,
  initialWeightKg,
  units: defaultUnits = 'metric',
  isUnder18 = false,
  onSaveToProfile,
  onLogWeightEntry,
  title = 'Body Mass Index (BMI)',
  showCalibrationSliders = true,
}) => {
  const [units, setUnits] = useState<'metric' | 'imperial'>(defaultUnits);
  const [standard, setStandard] = useState<'who' | 'asian'>('asian');

  const [heightCm, setHeightCm] = useState<number>(initialHeightCm || 170);
  const [weightKg, setWeightKg] = useState<number>(initialWeightKg || 65);
  const [heightInches, setHeightInches] = useState<number>(cmToInches(initialHeightCm || 170));
  const [weightLbs, setWeightLbs] = useState<number>(kgToLbs(initialWeightKg || 65));

  const [savedSuccess, setSavedSuccess] = useState(false);
  const [showSliders, setShowSliders] = useState(false);
  const [showInfo, setShowInfo] = useState(false);

  useEffect(() => {
    setUnits(defaultUnits);
  }, [defaultUnits]);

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

  // Age-appropriate safeguard: never show adult BMI cutoffs or target weights to under-18 users
  if (isUnder18) {
    return (
      <div className="kio-card rounded-2xl p-5 space-y-2.5">
        <div className="flex items-center gap-2 text-warn-text">
          <ShieldAlert className="w-4 h-4 shrink-0 stroke-[2]" />
          <h3 className="text-sm font-semibold text-ink">Youth Growth Guidance</h3>
        </div>
        <p className="text-xs text-ink-muted leading-relaxed">
          Adult BMI categories and target weight corridors are hidden for users under 18. Growing bodies are evaluated with age- and sex-specific growth charts by a qualified pediatrician—focus on regular balanced meals, hydration, and enjoyable movement.
        </p>
      </div>
    );
  }

  const handleHeightCmChange = (val: number) => {
    setHeightCm(val);
    setHeightInches(cmToInches(val));
  };

  const handleHeightInchesChange = (val: number) => {
    setHeightInches(val);
    setHeightCm(inchesToCm(val));
  };

  const handleWeightKgChange = (val: number) => {
    setWeightKg(val);
    setWeightLbs(kgToLbs(val));
  };

  const handleWeightLbsChange = (val: number) => {
    setWeightLbs(val);
    setWeightKg(lbsToKg(val));
  };

  const currentBmi = calculateBmi(weightKg, heightCm);
  const classification = currentBmi ? getBmiClassification(currentBmi, standard) : null;
  const healthyRange = heightCm ? getHealthyWeightRange(heightCm, standard) : null;
  const gaugePercent = currentBmi ? getBmiGaugePercentage(currentBmi) : 50;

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
    <div className="kio-card rounded-2xl p-5 space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-ink tracking-tight">{title}</h3>

        <div className="flex items-center gap-1.5">
          <div className="flex items-center bg-subtle p-0.5 rounded-lg border border-line text-[11px]">
            <button
              type="button"
              onClick={() => setStandard('asian')}
              aria-pressed={standard === 'asian'}
              className={`px-2 py-1 font-semibold rounded-md transition cursor-pointer ${
                standard === 'asian' ? 'bg-card text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
              }`}
            >
              South Asian
            </button>
            <button
              type="button"
              onClick={() => setStandard('who')}
              aria-pressed={standard === 'who'}
              className={`px-2 py-1 font-semibold rounded-md transition cursor-pointer ${
                standard === 'who' ? 'bg-card text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
              }`}
            >
              WHO
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowInfo(!showInfo)}
            aria-expanded={showInfo}
            aria-label="BMI standard information"
            className="w-8 h-8 rounded-lg text-ink-muted hover:text-ink hover:bg-subtle flex items-center justify-center transition cursor-pointer"
          >
            <Info className="w-4 h-4 stroke-[1.85]" />
          </button>
        </div>
      </div>

      {showInfo && (
        <div className="p-3 bg-subtle border border-line rounded-xl text-xs space-y-2 text-ink animate-fade-in">
          <div className="flex items-center justify-between">
            <span className="font-semibold">Display Units</span>
            <div className="flex items-center gap-1 text-[11px]">
              <button
                type="button"
                onClick={() => setUnits('metric')}
                className={`px-2 py-0.5 rounded cursor-pointer ${
                  units === 'metric' ? 'bg-accent text-white font-semibold' : 'text-ink-muted'
                }`}
              >
                Metric
              </button>
              <button
                type="button"
                onClick={() => setUnits('imperial')}
                className={`px-2 py-0.5 rounded cursor-pointer ${
                  units === 'imperial' ? 'bg-accent text-white font-semibold' : 'text-ink-muted'
                }`}
              >
                Imperial
              </button>
            </div>
          </div>
          <p className="text-xs text-ink-muted leading-relaxed">
            South Asian adult consensus uses a healthy reference corridor of 18.5 – 22.9, while standard WHO adult cutoffs use 18.5 – 24.9.
          </p>
        </div>
      )}

      {/* Hero Readout */}
      <div className="flex flex-wrap items-baseline gap-2.5 pt-0.5">
        <span className="text-3xl font-extrabold text-ink tabular-nums tracking-tight">
          {currentBmi ? currentBmi.toFixed(1) : '—'}
        </span>
        <span className="text-xs text-ink-muted font-medium">Reference range:</span>
        {classification && (
          <span
            className={`px-2.5 py-0.5 text-xs font-semibold rounded-full border ${
              CATEGORY_BADGE_CLASSES[classification.category]
            }`}
          >
            {classification.label}
          </span>
        )}
      </div>

      {/* Spectrum Gauge */}
      <div className="pt-1">
        <div
          className="relative w-full h-3 rounded-full overflow-hidden"
          style={{
            background:
              'linear-gradient(90deg, var(--macro-protein) 0%, var(--macro-fiber) 35%, var(--macro-carbs) 70%, var(--macro-fat) 100%)',
          }}
        />
        <div className="relative w-full h-4 -mt-3.5 pointer-events-none">
          <div
            className="absolute top-0 w-1.5 h-5 bg-ink rounded-full shadow-sm -translate-x-1/2 border border-card transition-all duration-300"
            style={{ left: `${Math.max(2, Math.min(98, gaugePercent))}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-[11px] text-ink-muted pt-2 px-0.5 flex-wrap gap-1.5">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--macro-protein)' }} />
            Underweight
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--macro-fiber)' }} />
            Healthy
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--macro-carbs)' }} />
            {standard === 'asian' ? 'Moderate' : 'Overweight'}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--macro-fat)' }} />
            {standard === 'asian' ? 'Higher' : 'Obese'}
          </span>
        </div>
      </div>

      {/* Healthy Reference Corridor (adapts to WHO vs South Asian!) */}
      {healthyRange && (
        <div className="flex items-center justify-between p-3 rounded-xl bg-subtle border border-line text-xs gap-2">
          <div>
            <span className="font-semibold text-ink block">
              Reference Corridor ({standard === 'asian' ? 'South Asian' : 'WHO'})
            </span>
            <span className="text-[11px] text-ink-muted">
              Height {units === 'metric' ? `${heightCm} cm` : `${feet}'${remainingInches}"`} · BMI {healthyRange.rangeLabel}
            </span>
          </div>
          <span className="text-xs font-bold text-accent-text tabular-nums shrink-0">
            {units === 'metric'
              ? `${healthyRange.minKg} – ${healthyRange.maxKg} kg`
              : `${healthyRange.minLbs} – ${healthyRange.maxLbs} lbs`}
          </span>
        </div>
      )}

      {/* Expandable Calibration Sliders */}
      {showCalibrationSliders && (
        <div className="pt-1">
          <button
            type="button"
            onClick={() => setShowSliders(!showSliders)}
            aria-expanded={showSliders}
            className="flex items-center justify-between w-full text-xs font-semibold text-ink-muted hover:text-ink py-1.5 cursor-pointer"
          >
            <span>Adjust Height &amp; Weight</span>
            {showSliders ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {showSliders && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2.5 animate-fade-in">
              <div className="space-y-1.5 bg-subtle p-3 rounded-xl border border-line">
                <div className="flex items-center justify-between text-xs">
                  <label className="font-semibold text-ink">
                    Height {units === 'metric' ? '(cm)' : '(in)'}
                  </label>
                  <span className="font-bold text-ink tabular-nums">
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
                    className="w-full cursor-pointer"
                  />
                ) : (
                  <input
                    type="range"
                    min="48"
                    max="86"
                    value={heightInches}
                    onChange={(e) => handleHeightInchesChange(Number(e.target.value))}
                    className="w-full cursor-pointer"
                  />
                )}
              </div>

              <div className="space-y-1.5 bg-subtle p-3 rounded-xl border border-line">
                <div className="flex items-center justify-between text-xs">
                  <label className="font-semibold text-ink">
                    Weight {units === 'metric' ? '(kg)' : '(lbs)'}
                  </label>
                  <span className="font-bold text-ink tabular-nums">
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
                    className="w-full cursor-pointer"
                  />
                ) : (
                  <input
                    type="range"
                    min="77"
                    max="350"
                    step="1"
                    value={weightLbs}
                    onChange={(e) => handleWeightLbsChange(Number(e.target.value))}
                    className="w-full cursor-pointer"
                  />
                )}
              </div>

              {(onSaveToProfile || onLogWeightEntry) && (
                <div className="sm:col-span-2 pt-1">
                  <button
                    type="button"
                    onClick={handleSave}
                    className="w-full py-2.5 px-4 bg-accent hover:bg-accent-hover text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer min-h-[42px]"
                  >
                    {savedSuccess ? (
                      <>
                        <Check className="w-4 h-4" />
                        <span>Profile &amp; History Updated</span>
                      </>
                    ) : (
                      <>
                        <span>Save Measurements</span>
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

      <div className="flex items-start gap-2 text-[11px] text-ink-muted pt-1">
        <ShieldCheck className="w-3.5 h-3.5 text-accent-text shrink-0 mt-0.5" />
        <p>
          BMI is a general screening indicator and does not measure body composition directly.
        </p>
      </div>
    </div>
  );
};

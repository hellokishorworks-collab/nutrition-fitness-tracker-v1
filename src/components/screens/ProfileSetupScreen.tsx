import React, { useState } from 'react';
import { UserProfile, MeasurementUnit } from '../../types';
import { ShieldAlert, Check, Globe, Scale } from 'lucide-react';
import { WellnessPageHeader } from '../common/BotanicalArt';
import { NEPAL_TIMEZONE } from '../../utils/nepalTime';
import {
  calculateBmi,
  getBmiClassification,
  cmToInches,
  inchesToCm,
  kgToLbs,
  lbsToKg,
} from '../../utils/bmiCalculations';

interface ProfileSetupScreenProps {
  initialProfile: UserProfile;
  onSaveProfile: (profile: UserProfile) => void;
  onCancel?: () => void;
}

export const ProfileSetupScreen: React.FC<ProfileSetupScreenProps> = ({
  initialProfile,
  onSaveProfile,
  onCancel,
}) => {
  const initialUnits: MeasurementUnit = initialProfile.units || 'metric';
  const [displayName, setDisplayName] = useState(initialProfile.displayName);
  const [age, setAge] = useState<number>(initialProfile.age || 26);
  const [isUnder18, setIsUnder18] = useState<boolean>(
    initialProfile.isUnder18 || (initialProfile.age ? initialProfile.age < 18 : false)
  );
  const [units, setUnits] = useState<MeasurementUnit>(initialUnits);
  const [country, setCountry] = useState(initialProfile.country || 'Nepal');
  const [timezone, setTimezone] = useState(initialProfile.timezone || NEPAL_TIMEZONE);
  const [activityLevel, setActivityLevel] = useState(initialProfile.activityLevel || 'moderately_active');
  const [dietaryPrefs, setDietaryPrefs] = useState<string[]>(
    initialProfile.dietaryPreferences || ['South Asian home-cooked']
  );

  const [heightInput, setHeightInput] = useState<string>(() => {
    if (!initialProfile.heightCm) return '';
    return initialUnits === 'imperial'
      ? String(Math.round(cmToInches(initialProfile.heightCm) * 10) / 10)
      : String(initialProfile.heightCm);
  });
  const [weightInput, setWeightInput] = useState<string>(() => {
    if (!initialProfile.weightKg) return '';
    return initialUnits === 'imperial'
      ? String(Math.round(kgToLbs(initialProfile.weightKg) * 10) / 10)
      : String(initialProfile.weightKg);
  });

  const availableDietaryOptions = [
    'South Asian home-cooked',
    'Vegetarian (Shakahari)',
    'High protein focus',
    'Low sodium',
    'Dairy-conscious',
    'Balanced omnivore',
  ];

  const handleToggleDiet = (option: string) => {
    if (dietaryPrefs.includes(option)) {
      setDietaryPrefs(dietaryPrefs.filter((d) => d !== option));
    } else {
      setDietaryPrefs([...dietaryPrefs, option]);
    }
  };

  const handleAgeChange = (val: number) => {
    setAge(val);
    setIsUnder18(val < 18);
  };

  const handleSwitchUnits = (nextUnits: MeasurementUnit) => {
    if (nextUnits === units) return;
    const hVal = parseFloat(heightInput);
    if (!isNaN(hVal) && hVal > 0) {
      const convertedH = nextUnits === 'imperial' ? cmToInches(hVal) : inchesToCm(hVal);
      setHeightInput(String(Math.round(convertedH * 10) / 10));
    }
    const wVal = parseFloat(weightInput);
    if (!isNaN(wVal) && wVal > 0) {
      const convertedW = nextUnits === 'imperial' ? kgToLbs(wVal) : lbsToKg(wVal);
      setWeightInput(String(Math.round(convertedW * 10) / 10));
    }
    setUnits(nextUnits);
  };

  // Canonical metric values for storage & BMI preview
  const canonicalHeightCm = (() => {
    const val = parseFloat(heightInput);
    if (isNaN(val) || val <= 0) return undefined;
    return units === 'imperial' ? Math.round(inchesToCm(val) * 10) / 10 : Math.round(val * 10) / 10;
  })();

  const canonicalWeightKg = (() => {
    const val = parseFloat(weightInput);
    if (isNaN(val) || val <= 0) return undefined;
    return units === 'imperial' ? Math.round(lbsToKg(val) * 10) / 10 : Math.round(val * 10) / 10;
  })();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const updated: UserProfile = {
      ...initialProfile,
      displayName: displayName.trim() || 'User',
      age,
      isUnder18: age < 18,
      ageRange: age < 18 ? 'under_18' : age <= 29 ? '18_29' : age <= 45 ? '30_45' : age <= 59 ? '46_59' : '60_plus',
      units,
      country,
      timezone,
      activityLevel: activityLevel as UserProfile['activityLevel'],
      dietaryPreferences: dietaryPrefs,
      heightCm: canonicalHeightCm,
      weightKg: canonicalWeightKg,
      updatedAt: new Date().toISOString(),
    };
    onSaveProfile(updated);
  };

  return (
    <div className="max-w-xl mx-auto px-4 py-5 pb-safe-nav space-y-4 animate-fade-in">
      <WellnessPageHeader
        title="Personal Profile"
        subtitle="Configure your units, timezone, dietary preferences, and age-appropriate safeguards."
      />

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Name & Basic Info */}
        <div className="kio-card rounded-2xl p-4 md:p-5 space-y-4">
          <div>
            <label htmlFor="profile-name" className="block text-xs font-semibold text-ink mb-1.5">
              Display Name
            </label>
            <input
              id="profile-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full bg-subtle border border-line rounded-xl px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:border-accent focus:bg-card transition"
              placeholder="Your name"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="profile-age" className="block text-xs font-semibold text-ink mb-1.5">
                Age
              </label>
              <input
                id="profile-age"
                type="number"
                min="10"
                max="105"
                value={age}
                onChange={(e) => handleAgeChange(Number(e.target.value))}
                className="w-full bg-subtle border border-line rounded-xl px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:border-accent focus:bg-card transition tabular-nums"
                required
              />
            </div>

            <div>
              <span className="block text-xs font-semibold text-ink mb-1.5">Measurement Units</span>
              <div className="grid grid-cols-2 gap-1 bg-subtle p-1 rounded-xl border border-line">
                <button
                  type="button"
                  aria-pressed={units === 'metric'}
                  onClick={() => handleSwitchUnits('metric')}
                  className={`py-1.5 text-xs font-semibold rounded-lg transition cursor-pointer ${
                    units === 'metric' ? 'bg-card text-ink shadow-2xs' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  Metric
                </button>
                <button
                  type="button"
                  aria-pressed={units === 'imperial'}
                  onClick={() => handleSwitchUnits('imperial')}
                  className={`py-1.5 text-xs font-semibold rounded-lg transition cursor-pointer ${
                    units === 'imperial' ? 'bg-card text-ink shadow-2xs' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  Imperial
                </button>
              </div>
            </div>
          </div>

          {/* Under-18 Safe Habit Policy */}
          {isUnder18 && (
            <div className="bg-warn-soft border border-warn-line rounded-xl p-3.5 flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-warn-text shrink-0 mt-0.5" />
              <div className="text-xs text-warn-text leading-relaxed">
                <strong className="block mb-0.5 font-semibold">Youth &amp; Adolescent Health Shield:</strong>
                For users under 18, Kio Health does not prescribe calorie deficits, restrictive diets, adult BMI cutoffs, or weight-loss targets. The focus stays on balanced nutrition, hydration, and enjoyable movement.
              </div>
            </div>
          )}
        </div>

        {/* Location & Timezone */}
        <div className="kio-card rounded-2xl p-4 md:p-5 space-y-4">
          <h2 className="text-xs font-semibold text-ink-muted uppercase tracking-wider flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5 text-accent-text" />
            <span>Location &amp; Timezone</span>
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="profile-country" className="block text-xs text-ink-muted mb-1">
                Country
              </label>
              <input
                id="profile-country"
                type="text"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full bg-subtle border border-line rounded-xl px-3.5 py-2 text-sm text-ink focus:outline-none focus:border-accent focus:bg-card transition"
              />
            </div>
            <div>
              <label htmlFor="profile-timezone" className="block text-xs text-ink-muted mb-1">
                Default Time Zone
              </label>
              <select
                id="profile-timezone"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="w-full bg-subtle border border-line rounded-xl px-3.5 py-2 text-sm text-ink focus:outline-none focus:border-accent focus:bg-card transition"
              >
                <option value="Asia/Kathmandu">Nepal (UTC+05:45) - Kathmandu</option>
                <option value="Asia/Kolkata">India (UTC+05:30) - IST</option>
                <option value="UTC">Universal Coordinated Time (UTC)</option>
                <option value="America/New_York">US Eastern (UTC-05:00)</option>
                <option value="Europe/London">UK GMT (UTC+00:00)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Dietary Preferences */}
        <div className="kio-card rounded-2xl p-4 md:p-5 space-y-3">
          <h2 className="text-xs font-semibold text-ink-muted uppercase tracking-wider">
            Food Preferences
          </h2>
          <p className="text-xs text-ink-muted">
            Select dietary styles you frequently consume so portions and suggestions fit your cuisine:
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            {availableDietaryOptions.map((opt) => {
              const active = dietaryPrefs.includes(opt);
              return (
                <button
                  type="button"
                  key={opt}
                  aria-pressed={active}
                  onClick={() => handleToggleDiet(opt)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                    active
                      ? 'bg-accent text-white shadow-2xs'
                      : 'bg-subtle border border-line text-ink-muted hover:text-ink'
                  }`}
                >
                  {active && <Check className="w-3.5 h-3.5" />}
                  <span>{opt}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Activity Level & Optional Body Measurements */}
        <div className="kio-card rounded-2xl p-4 md:p-5 space-y-4">
          <h2 className="text-xs font-semibold text-ink-muted uppercase tracking-wider">
            Activity Level
          </h2>
          <div className="grid grid-cols-2 gap-2">
            {[
              { id: 'sedentary', label: 'Desk / Sedentary' },
              { id: 'lightly_active', label: 'Lightly Active' },
              { id: 'moderately_active', label: 'Moderately Active' },
              { id: 'very_active', label: 'Very Active' },
            ].map((lvl) => (
              <button
                type="button"
                key={lvl.id}
                aria-pressed={activityLevel === lvl.id}
                onClick={() => setActivityLevel(lvl.id as UserProfile['activityLevel'])}
                className={`py-2.5 px-3 text-left rounded-xl text-xs font-medium border transition cursor-pointer ${
                  activityLevel === lvl.id
                    ? 'border-accent bg-accent-soft text-accent-text font-semibold'
                    : 'border-line bg-subtle text-ink-muted hover:border-accent/40 hover:text-ink'
                }`}
              >
                {lvl.label}
              </button>
            ))}
          </div>

          <div className="pt-3 border-t border-line">
            <span className="block text-xs font-semibold text-ink mb-1">
              Optional Body Measurements
            </span>
            <p className="text-[11px] text-ink-muted mb-2.5">
              Stored canonically in metric; displayed in your chosen units.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="profile-height" className="block text-[11px] text-ink-muted mb-1">
                  Height ({units === 'metric' ? 'cm' : 'inches'})
                </label>
                <input
                  id="profile-height"
                  type="number"
                  step="0.1"
                  min="0"
                  value={heightInput}
                  onChange={(e) => setHeightInput(e.target.value)}
                  className="w-full bg-subtle border border-line rounded-xl px-3 py-2 text-xs text-ink focus:outline-none focus:border-accent focus:bg-card transition tabular-nums"
                  placeholder={units === 'metric' ? '175' : '69'}
                />
              </div>
              <div>
                <label htmlFor="profile-weight" className="block text-[11px] text-ink-muted mb-1">
                  Weight ({units === 'metric' ? 'kg' : 'lbs'})
                </label>
                <input
                  id="profile-weight"
                  type="number"
                  step="0.1"
                  min="0"
                  value={weightInput}
                  onChange={(e) => setWeightInput(e.target.value)}
                  className="w-full bg-subtle border border-line rounded-xl px-3 py-2 text-xs text-ink focus:outline-none focus:border-accent focus:bg-card transition tabular-nums"
                  placeholder={units === 'metric' ? '70' : '154'}
                />
              </div>
            </div>

            {/* Compact Live BMI Readout (adults only — suppressed under Youth Health Shield) */}
            {!isUnder18 &&
              canonicalWeightKg &&
              canonicalHeightCm &&
              (() => {
                const previewBmi = calculateBmi(canonicalWeightKg, canonicalHeightCm);
                const cls = previewBmi ? getBmiClassification(previewBmi, 'who') : null;
                if (!previewBmi || !cls) return null;
                return (
                  <div className="mt-3 px-3 py-2 rounded-xl bg-accent-soft border border-accent/25 flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5 text-ink font-medium">
                      <Scale className="w-3.5 h-3.5 text-accent-text" />
                      <span>Estimated Adult BMI</span>
                    </span>
                    <span className="font-semibold text-accent-text tabular-nums">
                      {previewBmi.toFixed(1)} · {cls.label}
                    </span>
                  </div>
                );
              })()}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-3 pt-1">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="w-1/3 py-3 rounded-xl bg-card border border-line text-ink-muted font-semibold text-xs hover:text-ink transition cursor-pointer min-h-[44px]"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            className="flex-1 py-3 rounded-xl bg-accent hover:bg-accent-hover text-white font-semibold text-xs active:scale-[0.98] transition shadow-xs cursor-pointer min-h-[44px]"
          >
            Save Profile &amp; Preferences
          </button>
        </div>
      </form>
    </div>
  );
};

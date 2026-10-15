import React, { useState } from 'react';
import { UserProfile, MeasurementUnit } from '../../types';
import { ShieldAlert, Check, Clock, Globe } from 'lucide-react';
import { NEPAL_TIMEZONE } from '../../utils/nepalTime';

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
  const [displayName, setDisplayName] = useState(initialProfile.displayName);
  const [age, setAge] = useState<number>(initialProfile.age || 26);
  const [isUnder18, setIsUnder18] = useState<boolean>(initialProfile.isUnder18 || (initialProfile.age ? initialProfile.age < 18 : false));
  const [units, setUnits] = useState<MeasurementUnit>(initialProfile.units || 'metric');
  const [country, setCountry] = useState(initialProfile.country || 'Nepal');
  const [timezone, setTimezone] = useState(initialProfile.timezone || NEPAL_TIMEZONE);
  const [activityLevel, setActivityLevel] = useState(initialProfile.activityLevel || 'moderately_active');
  const [dietaryPrefs, setDietaryPrefs] = useState<string[]>(initialProfile.dietaryPreferences || ['South Asian home-cooked']);
  const [heightCm, setHeightCm] = useState<string>(initialProfile.heightCm ? String(initialProfile.heightCm) : '175');
  const [weightKg, setWeightKg] = useState<string>(initialProfile.weightKg ? String(initialProfile.weightKg) : '70');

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
      setDietaryPrefs(dietaryPrefs.filter(d => d !== option));
    } else {
      setDietaryPrefs([...dietaryPrefs, option]);
    }
  };

  const handleAgeChange = (val: number) => {
    setAge(val);
    setIsUnder18(val < 18);
  };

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
      heightCm: heightCm ? Number(heightCm) : undefined,
      weightKg: weightKg ? Number(weightKg) : undefined,
      updatedAt: new Date().toISOString(),
    };
    onSaveProfile(updated);
  };

  return (
    <div className="max-w-xl mx-auto px-4 py-6 pb-24">
      <div className="mb-6">
        <h2 className="text-xl md:text-2xl font-bold text-white tracking-tight">
          Personal Profile &amp; Preferences
        </h2>
        <p className="text-xs text-slate-400 mt-1">
          Configure your units, timezone, and age-appropriate nutrition boundaries.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Name & Basic Info */}
        <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4 md:p-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Display Name
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
              placeholder="Your name"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Age
              </label>
              <input
                type="number"
                min="10"
                max="105"
                value={age}
                onChange={(e) => handleAgeChange(Number(e.target.value))}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500 tabular-nums"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Measurement Units
              </label>
              <div className="grid grid-cols-2 gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
                <button
                  type="button"
                  onClick={() => setUnits('metric')}
                  className={`py-1.5 text-xs font-semibold rounded-lg transition ${
                    units === 'metric' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Metric
                </button>
                <button
                  type="button"
                  onClick={() => setUnits('imperial')}
                  className={`py-1.5 text-xs font-semibold rounded-lg transition ${
                    units === 'imperial' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Imperial
                </button>
              </div>
            </div>
          </div>

          {/* Under-18 Safe Habit Policy */}
          {isUnder18 && (
            <div className="bg-amber-950/40 border border-amber-800/60 rounded-xl p-3.5 flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <div className="text-xs text-amber-200/90 leading-relaxed">
                <strong className="text-amber-300 block mb-0.5">Youth &amp; Adolescent Health Shield:</strong>
                For users under 18, this app does not prescribe calorie deficits, restrictive diets, or weight-loss targets. The focus is exclusively on balanced nutrition, regular nourishing meals, hydration, and enjoyable movement.
              </div>
            </div>
          )}
        </div>

        {/* Location & Timezone (Nepal first) */}
        <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4 md:p-5 space-y-4">
          <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5 text-emerald-400" />
            <span>Location &amp; Timezone</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Country</label>
              <input
                type="text"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Default Time Zone</label>
              <select
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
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
        <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4 md:p-5 space-y-3">
          <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
            Food Preferences
          </h3>
          <p className="text-xs text-slate-400">
            Select dietary styles you frequently consume so portions and suggestions fit your cuisine:
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            {availableDietaryOptions.map((opt) => {
              const active = dietaryPrefs.includes(opt);
              return (
                <button
                  type="button"
                  key={opt}
                  onClick={() => handleToggleDiet(opt)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                    active
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-950 border border-slate-800 text-slate-400 hover:text-slate-200'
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
        <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4 md:p-5 space-y-4">
          <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
            Activity Level
          </h3>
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
                onClick={() => setActivityLevel(lvl.id as UserProfile['activityLevel'])}
                className={`py-2 px-3 text-left rounded-xl text-xs font-medium border transition ${
                  activityLevel === lvl.id
                    ? 'border-emerald-500 bg-emerald-950/40 text-emerald-300'
                    : 'border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700'
                }`}
              >
                {lvl.label}
              </button>
            ))}
          </div>

          <div className="pt-2 border-t border-slate-800/80">
            <span className="block text-xs font-semibold text-slate-300 mb-1">
              Optional Body Measurements
            </span>
            <p className="text-[11px] text-slate-400 mb-2">
              Only needed if you wish to monitor personal weight or calculate basal estimates:
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Height ({units === 'metric' ? 'cm' : 'inches'})
                </label>
                <input
                  type="number"
                  value={heightCm}
                  onChange={(e) => setHeightCm(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white tabular-nums"
                  placeholder={units === 'metric' ? '175' : '69'}
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Weight ({units === 'metric' ? 'kg' : 'lbs'})
                </label>
                <input
                  type="number"
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white tabular-nums"
                  placeholder={units === 'metric' ? '70' : '154'}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-3 pt-2">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="w-1/3 py-3 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 font-medium text-xs hover:bg-slate-800 transition min-h-[44px]"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            className="flex-1 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs active:scale-[0.98] transition shadow-md min-h-[44px]"
          >
            Save Profile &amp; Preferences
          </button>
        </div>
      </form>
    </div>
  );
};

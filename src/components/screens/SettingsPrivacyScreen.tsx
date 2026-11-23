import React, { useState, useEffect } from 'react';
import {
  UserProfile,
  UserTargets,
  MealEntry,
  WaterLog,
  WorkoutEntry,
  SavedMealTemplate,
  WeightLog,
} from '../../types';
import {
  Download,
  Trash2,
  Lock,
  Smartphone,
  Cpu,
  Sliders,
  Check,
  RefreshCw,
  LogOut,
  Wifi,
  WifiOff,
  EyeOff,
  TrendingUp,
  Sun,
  Moon,
  Monitor,
  ChevronDown,
  Scale,
  ShieldAlert,
} from 'lucide-react';
import { PWAInstallButton } from '../common/PWAInstallButton';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { WellnessPageHeader } from '../common/BotanicalArt';
import { calculateBmi, getBmiClassification } from '../../utils/bmiCalculations';
import { validateHealthTargetSafety } from '../../utils/nutritionCalculations';
import { BRAND } from '../../config/brand';
import { NEPAL_TIMEZONE } from '../../utils/nepalTime';
import {
  ThemePreference,
  ResolvedTheme,
  getStoredThemePreference,
  getSystemColorScheme,
  applyThemePreference,
  subscribeToThemeChanges,
} from '../../utils/theme';

interface SettingsPrivacyScreenProps {
  profile: UserProfile;
  targets: UserTargets;
  meals: MealEntry[];
  waterLogs: WaterLog[];
  workouts: WorkoutEntry[];
  savedMeals?: SavedMealTemplate[];
  weightLogs?: WeightLog[];
  onUpdateTargets: (targets: UserTargets) => void;
  onOpenProfileSetup: () => void;
  onSaveToProfile?: (weightKg: number, heightCm: number) => void;
  onQuickLogWeight?: (weightKg: number, date?: string) => void;
  onNavigateToSummaries?: () => void;
  onDeleteAllData: () => void;
  onSignOut: () => void;
  isOnline?: boolean;
}

interface ServiceUsageResponse {
  rateLimit: {
    maxRequests: number;
    windowMinutes: number;
    usedInWindow?: number;
    remaining: number;
  };
  clientMaxDimensionPx?: number;
  jpegQuality?: number;
  costControls?: {
    aiModel?: string;
    maxUploadBytes?: number;
  };
}

export const SettingsPrivacyScreen: React.FC<SettingsPrivacyScreenProps> = ({
  profile,
  targets,
  meals,
  waterLogs,
  workouts,
  savedMeals,
  weightLogs = [],
  onUpdateTargets,
  onOpenProfileSetup,
  onNavigateToSummaries,
  onDeleteAllData,
  onSignOut,
  isOnline,
}) => {
  const [themePref, setThemePref] = useState<ThemePreference>(() => getStoredThemePreference());
  const [systemScheme, setSystemScheme] = useState<ResolvedTheme>(() => getSystemColorScheme());

  const [calories, setCalories] = useState(String(targets.dailyCalories || 2200));
  const [protein, setProtein] = useState(String(targets.proteinGrams || 120));
  const [carbs, setCarbs] = useState(String(targets.carbsGrams || 250));
  const [fat, setFat] = useState(String(targets.fatGrams || 65));
  const [fiber, setFiber] = useState(String(targets.fiberGrams || 30));
  const [water, setWater] = useState(String(targets.waterMl || 3000));
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [targetWarning, setTargetWarning] = useState<string | null>(null);

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const [usageInfo, setUsageInfo] = useState<ServiceUsageResponse | null>(null);
  const [isLoadingUsage, setIsLoadingUsage] = useState(false);

  const isUnder18 = Boolean(profile.isUnder18 || (profile.age !== undefined && profile.age < 18));

  useEffect(() => {
    return subscribeToThemeChanges(
      (pref) => setThemePref(pref),
      (sys) => setSystemScheme(sys)
    );
  }, []);

  const handleSelectTheme = (next: ThemePreference) => {
    setThemePref(next);
    applyThemePreference(next);
  };

  useEffect(() => {
    setCalories(String(targets.dailyCalories || 2200));
    setProtein(String(targets.proteinGrams || 120));
    setCarbs(String(targets.carbsGrams || 250));
    setFat(String(targets.fatGrams || 65));
    setFiber(String(targets.fiberGrams || 30));
    setWater(String(targets.waterMl || 3000));
  }, [targets]);

  const fetchServiceUsage = async () => {
    setIsLoadingUsage(true);
    try {
      const res = await fetch('/api/service-usage');
      if (res.ok) {
        const data = await res.json();
        setUsageInfo(data);
      }
    } catch (e) {
      console.warn('Could not fetch usage info:', e);
    } finally {
      setIsLoadingUsage(false);
    }
  };

  useEffect(() => {
    fetchServiceUsage();
  }, []);

  const handleSaveTargets = (e: React.FormEvent) => {
    e.preventDefault();
    const draft: UserTargets = {
      ...targets,
      dailyCalories: Number(calories) || 2200,
      proteinGrams: Number(protein) || 120,
      carbsGrams: Number(carbs) || 250,
      fatGrams: Number(fat) || 65,
      fiberGrams: Number(fiber) || 30,
      waterMl: Number(water) || 3000,
      isCustom: true,
    };

    const safety = validateHealthTargetSafety(profile, draft);
    if (!safety.isAgeSafe) {
      setTargetWarning(
        safety.warnings[0] ||
          'Under 18 health policy: calorie targets cannot be set below 1,800 kcal/day.'
      );
      return;
    }

    setTargetWarning(safety.warnings.length > 0 ? safety.warnings.join(' ') : null);
    onUpdateTargets(draft);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2500);
  };

  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true;

  const handleExportData = () => {
    setIsExporting(true);
    try {
      const payload = {
        exportMetadata: {
          app: BRAND.product,
          exportedAt: new Date().toISOString(),
          timezone: profile.timezone || NEPAL_TIMEZONE,
          authUid: profile.uid,
          version: BRAND.version,
        },
        profile,
        targets,
        meals,
        waterLogs,
        workouts,
        savedMeals: savedMeals || [],
        weightLogs,
      };

      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const downloadAnchor = document.createElement('a');
      downloadAnchor.href = url;
      downloadAnchor.download = `kio_health_backup_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Export error:', err);
    } finally {
      setIsExporting(false);
    }
  };

  const currentBmi =
    !isUnder18 && profile.weightKg && profile.heightCm
      ? calculateBmi(profile.weightKg, profile.heightCm)
      : null;
  const bmiClass = currentBmi ? getBmiClassification(currentBmi, 'who') : null;

  return (
    <div className="max-w-2xl mx-auto px-4 py-4 pb-safe-nav space-y-4 animate-fade-in">
      <WellnessPageHeader
        title="Account & Settings"
        subtitle="Manage your profile, appearance, daily nutrition targets, and personal data."
      />

      {/* 1. Account & Profile Card */}
      <div className="kio-card rounded-2xl p-4 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <span className="text-[10px] uppercase font-semibold text-accent-text block tracking-wider">
            Account
          </span>
          <h2 className="text-base font-semibold text-ink truncate mt-0.5">
            {profile.displayName}
          </h2>
          <p className="text-xs text-ink-muted truncate">
            {profile.email ? `${profile.email} · ` : ''}
            {profile.country} ({profile.timezone || NEPAL_TIMEZONE})
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenProfileSetup}
          aria-label="Edit Profile Details"
          className="px-3.5 py-2 text-xs font-semibold text-ink bg-subtle hover:bg-elevated border border-line rounded-xl transition min-h-[40px] shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          Edit Profile
        </button>
      </div>

      {/* 2. Appearance (System / Light / Dark) */}
      <div className="kio-card rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Appearance
            </h2>
            <p className="text-[11px] text-ink-muted mt-0.5">
              Follows your device by default ({systemScheme === 'dark' ? 'currently dark' : 'currently light'}).
            </p>
          </div>
        </div>

        <div
          className="grid grid-cols-3 gap-1.5 p-1 bg-subtle rounded-xl border border-line"
          role="radiogroup"
          aria-label="Color theme"
        >
          {[
            { id: 'system' as ThemePreference, label: `System (${systemScheme === 'dark' ? 'Dark' : 'Light'})`, shortLabel: 'System', icon: Monitor },
            { id: 'light' as ThemePreference, label: 'Light', shortLabel: 'Light', icon: Sun },
            { id: 'dark' as ThemePreference, label: 'Dark', shortLabel: 'Dark', icon: Moon },
          ].map(({ id, label, shortLabel, icon: Icon }) => {
            const active = themePref === id;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => handleSelectTheme(id)}
                className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-semibold transition cursor-pointer min-h-[40px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                  active ? 'bg-card text-ink shadow-2xs border border-line' : 'text-ink-muted hover:text-ink'
                }`}
              >
                <Icon className="w-3.5 h-3.5 stroke-[1.85] shrink-0" />
                <span className="hidden sm:inline truncate">{label}</span>
                <span className="sm:hidden">{shortLabel}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Compact Body Metrics Summary */}
      <div className="kio-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-accent-soft flex items-center justify-center text-accent-text shrink-0">
            <Scale className="w-4 h-4 stroke-[1.85]" />
          </div>
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted block">
              Body Metrics
            </span>
            <div className="flex items-center gap-2 flex-wrap mt-0.5">
              <span className="text-sm font-semibold text-ink tabular-nums">
                {profile.weightKg ? `${profile.weightKg} kg` : 'Weight not set'}
                {profile.heightCm ? ` · ${profile.heightCm} cm` : ''}
              </span>
              {isUnder18 ? (
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-warn-soft text-warn-text border border-warn-line">
                  Youth Shield Active
                </span>
              ) : (
                currentBmi &&
                bmiClass && (
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-accent-soft text-accent-text tabular-nums">
                    BMI {currentBmi.toFixed(1)} · {bmiClass.label}
                  </span>
                )
              )}
            </div>
          </div>
        </div>

        {onNavigateToSummaries && (
          <button
            type="button"
            onClick={onNavigateToSummaries}
            className="flex items-center gap-1.5 px-3 py-2 bg-subtle hover:bg-elevated border border-line text-ink text-xs font-semibold rounded-xl transition cursor-pointer min-h-[40px] shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <TrendingUp className="w-3.5 h-3.5 text-accent-text" />
            <span>{isUnder18 ? 'Insights' : 'Trends & BMI'}</span>
          </button>
        )}
      </div>

      {/* 4. Daily Nutrition & Hydration Targets */}
      <form onSubmit={handleSaveTargets} className="kio-card rounded-2xl p-4 md:p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-line pb-3">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-accent-text stroke-[1.85]" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Daily Targets
            </h2>
          </div>
          {savedSuccess && (
            <span className="flex items-center gap-1 text-[11px] font-semibold text-accent-text">
              <Check className="w-3.5 h-3.5" />
              <span>Saved</span>
            </span>
          )}
        </div>

        {isUnder18 && (
          <div className="bg-warn-soft border border-warn-line rounded-xl p-3 flex items-start gap-2.5 text-[11px] text-warn-text leading-relaxed">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <p>
              <strong>Youth Health Shield:</strong> Restrictive targets below 1,800 kcal/day are disabled for users under 18. Focus on steady meals, protein, fiber, and hydration.
            </p>
          </div>
        )}

        {targetWarning && (
          <div
            role="alert"
            className="bg-warn-soft border border-warn-line rounded-xl p-3 text-xs text-warn-text leading-relaxed"
          >
            {targetWarning}
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {[
            { label: 'Energy (kcal)', value: calories, onChange: setCalories, step: '10', min: isUnder18 ? '1800' : '1200' },
            { label: 'Protein (g)', value: protein, onChange: setProtein, step: '1', min: '0' },
            { label: 'Carbs (g)', value: carbs, onChange: setCarbs, step: '1', min: '0' },
            { label: 'Fat (g)', value: fat, onChange: setFat, step: '1', min: '0' },
            { label: 'Fiber (g)', value: fiber, onChange: setFiber, step: '1', min: '0' },
            { label: 'Water (ml)', value: water, onChange: setWater, step: '50', min: '500' },
          ].map((field) => (
            <div key={field.label}>
              <label className="block text-[11px] font-medium text-ink-muted mb-1">
                {field.label}
              </label>
              <input
                type="number"
                step={field.step}
                min={field.min}
                value={field.value}
                onChange={(e) => {
                  field.onChange(e.target.value);
                  setTargetWarning(null);
                }}
                className="w-full bg-subtle border border-line rounded-xl px-3 py-2 text-xs font-semibold text-ink tabular-nums focus:outline-none focus:border-accent focus:bg-card transition"
                required
              />
            </div>
          ))}
        </div>

        <button
          type="submit"
          className="w-full py-3 rounded-xl bg-accent hover:bg-accent-hover text-white font-semibold text-xs active:scale-[0.99] transition shadow-xs min-h-[44px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          Save Daily Targets
        </button>
      </form>

      {/* 5. Secondary Technical & Privacy Info */}
      <div className="kio-card rounded-2xl divide-y divide-line overflow-hidden">
        <details className="group">
          <summary className="list-none flex items-center justify-between p-4 cursor-pointer select-none hover:bg-subtle/60 transition">
            <div className="flex items-center gap-2.5">
              <Smartphone className="w-4 h-4 text-accent-text stroke-[1.85]" />
              <div>
                <span className="text-xs font-semibold text-ink block">App Install &amp; Offline Status</span>
                <span className="text-[11px] text-ink-muted flex items-center gap-1.5 mt-0.5">
                  {isOnline ? (
                    <>
                      <Wifi className="w-3 h-3 text-accent-text" />
                      <span>Online</span>
                    </>
                  ) : (
                    <>
                      <WifiOff className="w-3 h-3 text-warn-text" />
                      <span>Offline</span>
                    </>
                  )}
                  <span>·</span>
                  <span>{isStandalone ? 'Installed PWA' : 'Browser mode'}</span>
                </span>
              </div>
            </div>
            <ChevronDown className="w-4 h-4 text-ink-muted transition-transform group-open:rotate-180" />
          </summary>

          <div className="px-4 pb-4 pt-1 space-y-3 text-xs text-ink-muted leading-relaxed">
            <p className="text-[11px]">
              The app shell and loaded logs remain viewable offline. Cloud Firestore sync and AI photo scanning require an active network connection.
            </p>
            {!isStandalone && <PWAInstallButton variant="settings" />}
          </div>
        </details>

        <details className="group">
          <summary className="list-none flex items-center justify-between p-4 cursor-pointer select-none hover:bg-subtle/60 transition">
            <div className="flex items-center gap-2.5">
              <Cpu className="w-4 h-4 text-accent-text stroke-[1.85]" />
              <div>
                <span className="text-xs font-semibold text-ink block">AI Scan Quota &amp; Photo Privacy</span>
                <span className="text-[11px] text-ink-muted block mt-0.5">
                  {usageInfo
                    ? `${usageInfo.rateLimit.remaining} / ${usageInfo.rateLimit.maxRequests} scans remaining · Zero photo retention`
                    : 'Zero photo retention · Local verified DB always free'}
                </span>
              </div>
            </div>
            <ChevronDown className="w-4 h-4 text-ink-muted transition-transform group-open:rotate-180" />
          </summary>

          <div className="px-4 pb-4 pt-1 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-ink-muted">Rolling 15-minute AI rate limit</span>
              <button
                type="button"
                onClick={fetchServiceUsage}
                disabled={isLoadingUsage}
                className="flex items-center gap-1 text-[11px] text-accent-text hover:underline disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`w-3 h-3 ${isLoadingUsage ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>

            <div className="bg-subtle p-3 rounded-xl border border-line space-y-1.5 text-[11px] text-ink-muted leading-relaxed">
              <div className="flex items-center gap-1.5 font-semibold text-accent-text">
                <EyeOff className="w-3.5 h-3.5" />
                <span>Zero-Storage Photo Policy</span>
              </div>
              <p>
                Photos are pre-compressed on your device (1280px), processed in memory by the server-side Gemini proxy, and discarded immediately. No food images are saved to Firestore or cloud storage.
              </p>
              <p>
                Portion edits and database lookups run deterministically on your device without repeated AI calls.
              </p>
            </div>
          </div>
        </details>

        <details className="group">
          <summary className="list-none flex items-center justify-between p-4 cursor-pointer select-none hover:bg-subtle/60 transition">
            <div className="flex items-center gap-2.5">
              <Lock className="w-4 h-4 text-accent-text stroke-[1.85]" />
              <div>
                <span className="text-xs font-semibold text-ink block">Privacy Architecture &amp; About</span>
                <span className="text-[11px] text-ink-muted block mt-0.5">
                  {BRAND.name} Health v{BRAND.version} · Private owner-only data
                </span>
              </div>
            </div>
            <ChevronDown className="w-4 h-4 text-ink-muted transition-transform group-open:rotate-180" />
          </summary>

          <div className="px-4 pb-4 pt-1 space-y-2 text-[11px] text-ink-muted leading-relaxed">
            <p>
              • <strong className="text-ink">Strict Owner Isolation:</strong> Every record lives under your private account path (<code className="text-accent-text font-mono">users/{"{uid}"}/*</code>) enforced by Firestore Security Rules.
            </p>
            <p>
              • <strong className="text-ink">Zero Public Surface:</strong> No social feeds, public profiles, or third-party ad trackers.
            </p>
            <p className="pt-1 border-t border-line">{BRAND.description}</p>
          </div>
        </details>
      </div>

      {/* 6. Personal Data Export & Account Controls */}
      <div className="kio-card rounded-2xl p-4 md:p-5 space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
          Data &amp; Account
        </h2>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            onClick={handleExportData}
            disabled={isExporting}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-subtle hover:bg-elevated border border-line text-ink font-semibold text-xs transition min-h-[44px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <Download className="w-4 h-4 text-accent-text stroke-[1.85]" />
            <span>Export Data (JSON)</span>
          </button>

          <button
            type="button"
            onClick={onSignOut}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-subtle hover:bg-elevated border border-line text-ink-muted hover:text-ink font-semibold text-xs transition min-h-[44px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <LogOut className="w-4 h-4 stroke-[1.85]" />
            <span>Sign Out</span>
          </button>
        </div>

        <div className="pt-2 border-t border-line">
          <button
            type="button"
            onClick={() => setShowDeleteModal(true)}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-danger-soft border border-line hover:opacity-90 text-danger-text font-semibold text-xs transition min-h-[44px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger"
          >
            <Trash2 className="w-4 h-4 stroke-[1.85]" />
            <span>Delete All Account Data</span>
          </button>
        </div>
      </div>

      {/* Native Accessible Delete Confirmation */}
      <ConfirmDialog
        isOpen={showDeleteModal}
        title="Permanently delete all data?"
        description={`This irreversibly deletes ${meals.length} meal logs, ${waterLogs.length} hydration logs, ${workouts.length} workouts, ${weightLogs.length} weight check-ins, and your saved templates. Recovery is not possible.`}
        confirmLabel="Delete Forever"
        cancelLabel="Keep Data"
        destructive
        onConfirm={() => {
          setShowDeleteModal(false);
          onDeleteAllData();
        }}
        onCancel={() => setShowDeleteModal(false)}
      />
    </div>
  );
};

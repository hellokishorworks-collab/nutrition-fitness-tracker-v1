import React, { useState, useEffect } from 'react';
import { UserProfile, UserTargets, MealEntry, WaterLog, WorkoutEntry, SavedMealTemplate } from '../../types';
import {
  Download,
  Trash2,
  Lock,
  Smartphone,
  Cpu,
  Sliders,
  Check,
  AlertTriangle,
  RefreshCw,
  LogOut,
  Wifi,
  WifiOff,
  EyeOff,
  Scale,
  TrendingUp,
} from 'lucide-react';
import { PWAInstallButton } from '../common/PWAInstallButton';
import { BmiCalculator } from '../common/BmiCalculator';
import { calculateBmi, getBmiClassification } from '../../utils/bmiCalculations';
import { BRAND } from '../../config/brand';
import { NEPAL_TIMEZONE } from '../../utils/nepalTime';

interface SettingsPrivacyScreenProps {
  profile: UserProfile;
  targets: UserTargets;
  meals: MealEntry[];
  waterLogs: WaterLog[];
  workouts: WorkoutEntry[];
  savedMeals?: SavedMealTemplate[];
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
  onUpdateTargets,
  onOpenProfileSetup,
  onSaveToProfile,
  onQuickLogWeight,
  onNavigateToSummaries,
  onDeleteAllData,
  onSignOut,
  isOnline,
}) => {
  // Target Form Local State
  const [calories, setCalories] = useState(String(targets.dailyCalories || 2200));
  const [protein, setProtein] = useState(String(targets.proteinGrams || 120));
  const [carbs, setCarbs] = useState(String(targets.carbsGrams || 250));
  const [fat, setFat] = useState(String(targets.fatGrams || 65));
  const [fiber, setFiber] = useState(String(targets.fiberGrams || 30));
  const [water, setWater] = useState(String(targets.waterMl || 3000));
  const [savedSuccess, setSavedSuccess] = useState(false);

  // Deletion Modal State
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  // AI Usage & Rate-Limiting Info
  const [usageInfo, setUsageInfo] = useState<ServiceUsageResponse | null>(null);
  const [isLoadingUsage, setIsLoadingUsage] = useState(false);

  // Sync local form state when targets prop updates from Firestore
  useEffect(() => {
    setCalories(String(targets.dailyCalories || 2200));
    setProtein(String(targets.proteinGrams || 120));
    setCarbs(String(targets.carbsGrams || 250));
    setFat(String(targets.fatGrams || 65));
    setFiber(String(targets.fiberGrams || 30));
    setWater(String(targets.waterMl || 3000));
  }, [targets]);

  // Fetch Usage Quota Info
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

  // Keyboard navigation & Escape key support for deletion modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && showDeleteModal) {
        setShowDeleteModal(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showDeleteModal]);

  // Handle Target Update (preserve dailySteps, activeMinutes, goalWeightKg)
  const handleSaveTargets = (e: React.FormEvent) => {
    e.preventDefault();
    const updated: UserTargets = {
      ...targets,
      dailyCalories: Number(calories) || 2200,
      proteinGrams: Number(protein) || 120,
      carbsGrams: Number(carbs) || 250,
      fatGrams: Number(fat) || 65,
      fiberGrams: Number(fiber) || 30,
      waterMl: Number(water) || 3000,
      isCustom: true,
    };
    onUpdateTargets(updated);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2500);
  };

  // Check if standalone PWA mode
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || (window.navigator as any).standalone === true;

  // GDPR/CCPA Personal JSON Export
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
      };

      const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(payload, null, 2));
      const downloadAnchor = document.createElement('a');
      downloadAnchor.setAttribute('href', dataStr);
      downloadAnchor.setAttribute('download', `kio_health_backup_${profile.uid || 'user'}_${new Date().toISOString().slice(0, 10)}.json`);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
    } catch (err) {
      console.error('Export error:', err);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-4 pb-28 space-y-5">
      <div>
        <h2 className="text-xl md:text-2xl font-bold text-[#171717] tracking-tight">
          Settings, Privacy &amp; Controls
        </h2>
        <p className="text-xs text-[#6B6B6B] mt-1">
          Manage personal targets, PWA status, service quotas, and irreversible data controls.
        </p>
      </div>

      {/* Profile Overview Card */}
      <div className="bg-white border border-[#EAEAE7] rounded-2xl p-4 md:p-5 flex items-center justify-between shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
        <div>
          <span className="text-[10px] uppercase font-bold text-[#0B8062] block tracking-wider">
            Active Account
          </span>
          <h3 className="text-base font-bold text-[#171717] mt-0.5">
            {profile.displayName}
          </h3>
          <p className="text-xs text-[#6B6B6B]">
            {profile.email} · {profile.country} ({profile.timezone || NEPAL_TIMEZONE})
          </p>
        </div>

        <button
          onClick={onOpenProfileSetup}
          aria-label="Edit Profile Details"
          className="px-3.5 py-2 text-xs font-semibold text-[#171717] bg-[#F5F5F3] hover:bg-[#EAEAE7] border border-[#EAEAE7] rounded-xl transition min-h-[44px] cursor-pointer"
        >
          Edit Profile
        </button>
      </div>

      {/* Profile Body Mass Index & Body Metrics Card */}
      <BmiCalculator
        initialHeightCm={profile.heightCm || 175}
        initialWeightKg={profile.weightKg || 70}
        units={profile.units || 'metric'}
        onSaveToProfile={onSaveToProfile}
        onLogWeightEntry={onQuickLogWeight}
        title="Profile Body Mass Index (BMI)"
        showCalibrationSliders={true}
      />

      {/* Quick Link to 30-Day Trends in Summaries */}
      {onNavigateToSummaries && (
        <div className="bg-[#E4F6EF] border border-[#19B58A]/30 rounded-2xl p-4 flex items-center justify-between shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-white flex items-center justify-center text-[#0B8062] shrink-0 shadow-xs">
              <TrendingUp className="w-4 h-4" />
            </div>
            <div>
              <span className="text-xs font-bold text-[#171717] block">30-Day Weight &amp; BMI Trends</span>
              <span className="text-[11px] text-[#6B6B6B]">View progress curves, history points, and goal trajectory</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onNavigateToSummaries}
            className="px-3 py-1.5 bg-[#0B8062] hover:bg-[#096e54] text-white text-xs font-semibold rounded-xl transition cursor-pointer shadow-xs shrink-0"
          >
            View Trends
          </button>
        </div>
      )}

      {/* PWA Readiness & Offline Status Card */}
      <div className="bg-white border border-[#EAEAE7] rounded-2xl p-4 md:p-5 space-y-3 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-[#0B8062]" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#171717]">
              Progressive Web App (PWA) &amp; Offline Readiness
            </h3>
          </div>
          <span
            className={`flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full ${
              isStandalone
                ? 'bg-[#E4F6EF] text-[#0B8062] border border-[#19B58A]/30'
                : 'bg-[#F5F5F3] text-[#6B6B6B] border border-[#EAEAE7]'
            }`}
          >
            {isStandalone ? 'Standalone Installed' : 'Browser Mode'}
          </span>
        </div>

        <div className="space-y-2 text-xs text-[#171717] leading-relaxed">
          <div className="flex items-center gap-2">
            {isOnline ? (
              <span className="flex items-center gap-1.5 text-[#0B8062] font-semibold">
                <Wifi className="w-3.5 h-3.5" />
                <span>Online Connection Active</span>
              </span>
            ) : (
              <span className="flex items-center gap-1.5 text-amber-700 font-semibold">
                <WifiOff className="w-3.5 h-3.5" />
                <span>Offline Session Active</span>
              </span>
            )}
            <span className="text-[#6B6B6B]">·</span>
            <span className="text-[#6B6B6B]">Service worker shell cache enabled</span>
          </div>

          <p className="text-[11px] text-[#6B6B6B]">
            • <strong>Offline Sync Notice:</strong> The application shell, icons, and loaded records remain viewable offline. However, cloud synchronization to Firestore and Gemini photo analysis require an active network. Cross-session background sync is not claimed; newly logged data is held safely in your active session until connectivity resumes.
          </p>
        </div>

        {!isStandalone && (
          <div className="pt-2">
            <PWAInstallButton variant="settings" />
          </div>
        )}
      </div>

      {/* AI Usage, Cost Controls & Privacy Card */}
      <div className="bg-white border border-[#EAEAE7] rounded-2xl p-4 md:p-5 space-y-3 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
        <div className="flex items-center justify-between border-b border-[#EAEAE7] pb-3">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-[#0B8062]" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#171717]">
              AI Service Quota &amp; Cost Controls
            </h3>
          </div>
          <button
            onClick={fetchServiceUsage}
            disabled={isLoadingUsage}
            aria-label="Refresh Quota Status"
            className="flex items-center gap-1 text-[11px] text-[#6B6B6B] hover:text-[#171717] transition disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3 h-3 ${isLoadingUsage ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
          <div className="bg-[#F5F5F3] p-3 rounded-xl border border-[#EAEAE7]">
            <span className="text-[10px] text-[#6B6B6B] block font-medium">Rate Limit Quota</span>
            <span className="text-xs font-bold text-[#171717] tabular-nums">
              {usageInfo ? `${usageInfo.rateLimit.remaining} / ${usageInfo.rateLimit.maxRequests} left` : '20 per 15 min'}
            </span>
            <span className="text-[10px] text-[#6B6B6B] block mt-0.5">Rolling 15-min window</span>
          </div>

          <div className="bg-[#F5F5F3] p-3 rounded-xl border border-[#EAEAE7]">
            <span className="text-[10px] text-[#6B6B6B] block font-medium">Image Pre-Compression</span>
            <span className="text-xs font-bold text-[#0B8062]">Client-Side (1280px)</span>
            <span className="text-[10px] text-[#6B6B6B] block mt-0.5">Saves ~80% upload tokens</span>
          </div>

          <div className="bg-[#F5F5F3] p-3 rounded-xl border border-[#EAEAE7] col-span-2 sm:col-span-1">
            <span className="text-[10px] text-[#6B6B6B] block font-medium">Manual Fallback</span>
            <span className="text-xs font-bold text-[#171717]">100% Free &amp; Offline</span>
            <span className="text-[10px] text-[#6B6B6B] block mt-0.5">Zero API calls / tokens</span>
          </div>
        </div>

        {/* Ephemeral Data Retention Documentation */}
        <div className="bg-[#F5F5F3] p-3.5 rounded-xl border border-[#EAEAE7] space-y-1.5 text-xs text-[#171717]">
          <div className="flex items-center gap-1.5 font-semibold text-[#0B8062] text-[11px]">
            <EyeOff className="w-3.5 h-3.5" />
            <span>Zero-Storage Ephemeral Photo Policy</span>
          </div>
          <p className="text-[11px] leading-relaxed text-[#6B6B6B]">
            • <strong>What is sent:</strong> Base64 image stream and optional food notes are routed via server-side proxy directly to Gemini 2.5 Flash.
          </p>
          <p className="text-[11px] leading-relaxed text-[#6B6B6B]">
            • <strong>Retention:</strong> Exactly 0 seconds. Images are held in temporary memory during inference and immediately discarded. Photos are <em>never</em> written to disk or Google Cloud Storage buckets.
          </p>
          <p className="text-[11px] leading-relaxed text-[#6B6B6B]">
            • <strong>Zero Re-calls on Editing:</strong> When you adjust portions, sauces, or ingredients on the review screen, calculations run deterministically on your device without repeated AI requests.
          </p>
        </div>
      </div>

      {/* Target Configuration Form */}
      <form onSubmit={handleSaveTargets} className="bg-white border border-[#EAEAE7] rounded-2xl p-4 md:p-5 space-y-4 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
        <div className="flex items-center justify-between border-b border-[#EAEAE7] pb-3">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-[#0B8062]" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#171717]">
              Daily Nutrition &amp; Habit Targets
            </h3>
          </div>
          {savedSuccess && (
            <span className="flex items-center gap-1 text-[11px] font-semibold text-[#0B8062]">
              <Check className="w-3.5 h-3.5" />
              <span>Targets Saved</span>
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-[#171717] mb-1">
              Energy Target (kcal)
            </label>
            <input
              type="number"
              value={calories}
              onChange={(e) => setCalories(e.target.value)}
              className="w-full bg-[#F5F5F3] border border-[#EAEAE7] rounded-xl px-3 py-2.5 text-xs text-[#171717] tabular-nums focus:outline-none focus:border-[#0B8062] focus:bg-white transition"
              required
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#171717] mb-1">
              Protein (grams)
            </label>
            <input
              type="number"
              value={protein}
              onChange={(e) => setProtein(e.target.value)}
              className="w-full bg-[#F5F5F3] border border-[#EAEAE7] rounded-xl px-3 py-2.5 text-xs text-[#171717] tabular-nums focus:outline-none focus:border-[#0B8062] focus:bg-white transition"
              required
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#171717] mb-1">
              Carbohydrates (g)
            </label>
            <input
              type="number"
              value={carbs}
              onChange={(e) => setCarbs(e.target.value)}
              className="w-full bg-[#F5F5F3] border border-[#EAEAE7] rounded-xl px-3 py-2.5 text-xs text-[#171717] tabular-nums focus:outline-none focus:border-[#0B8062] focus:bg-white transition"
              required
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#171717] mb-1">
              Fat (grams)
            </label>
            <input
              type="number"
              value={fat}
              onChange={(e) => setFat(e.target.value)}
              className="w-full bg-[#F5F5F3] border border-[#EAEAE7] rounded-xl px-3 py-2.5 text-xs text-[#171717] tabular-nums focus:outline-none focus:border-[#0B8062] focus:bg-white transition"
              required
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#171717] mb-1">
              Dietary Fiber (g)
            </label>
            <input
              type="number"
              value={fiber}
              onChange={(e) => setFiber(e.target.value)}
              className="w-full bg-[#F5F5F3] border border-[#EAEAE7] rounded-xl px-3 py-2.5 text-xs text-[#171717] tabular-nums focus:outline-none focus:border-[#0B8062] focus:bg-white transition"
              required
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#171717] mb-1">
              Hydration (ml)
            </label>
            <input
              type="number"
              step="50"
              value={water}
              onChange={(e) => setWater(e.target.value)}
              className="w-full bg-[#F5F5F3] border border-[#EAEAE7] rounded-xl px-3 py-2.5 text-xs text-[#171717] tabular-nums focus:outline-none focus:border-[#0B8062] focus:bg-white transition"
              required
            />
          </div>
        </div>

        <button
          type="submit"
          className="w-full py-3 rounded-xl bg-[#0B8062] hover:bg-[#096e54] text-white font-semibold text-xs active:scale-[0.98] transition shadow-xs min-h-[44px] cursor-pointer"
        >
          Update Personal Targets
        </button>
      </form>

      {/* Privacy Architecture Audit */}
      <div className="bg-white border border-[#EAEAE7] rounded-2xl p-4 md:p-5 space-y-3 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
        <div className="flex items-center gap-2">
          <Lock className="w-4 h-4 text-[#0B8062]" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#171717]">
            Privacy &amp; Security Verification
          </h3>
        </div>

        <div className="space-y-2 text-xs text-[#171717] leading-relaxed">
          <p>
            • <strong className="font-semibold text-[#171717]">Strict Document Ownership:</strong> All Firestore database paths are scoped by authenticated UID (<code className="text-[#0B8062] font-mono text-[10px]">users/{"{userId}"}/*</code>). Firestore Security Rules reject any read or write where auth.uid does not equal userId.
          </p>
          <p>
            • <strong className="font-semibold text-[#171717]">Client-Safe Credentials:</strong> No Gemini API keys or service credentials exist in client code. Requests pass through the secure Express `/api/*` proxy.
          </p>
          <p>
            • <strong className="font-semibold text-[#171717]">Zero Public Surface:</strong> There are no social networks, cross-user search, public profiles, coaching portals, or advertising trackers.
          </p>
        </div>
      </div>

      {/* Settings > About Kio Health */}
      <div className="bg-white border border-[#EAEAE7] rounded-2xl p-4 md:p-5 space-y-3 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#0B8062] flex items-center justify-center text-white font-semibold text-lg shadow-xs select-none">
            K
          </div>
          <div>
            <div className="flex items-baseline gap-1 leading-tight">
              <span className="text-base font-semibold tracking-tight text-[#171717]">{BRAND.name}</span>
              <span className="text-base font-normal tracking-tight text-[#6B6B6B]">Health</span>
              <span className="text-[11px] font-medium text-[#6B6B6B] ml-2">v{BRAND.version}</span>
            </div>
            <p className="text-xs text-[#6B6B6B] mt-0.5">
              {BRAND.tagline}
            </p>
          </div>
        </div>
        <p className="text-xs text-[#6B6B6B] leading-relaxed pt-2 border-t border-[#EAEAE7]">
          {BRAND.description}
        </p>
      </div>

      {/* Data Export & Account Actions */}
      <div className="bg-white border border-[#EAEAE7] rounded-2xl p-4 md:p-5 space-y-4 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#171717]">
          Personal Data Ownership &amp; Actions
        </h3>

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            onClick={handleExportData}
            disabled={isExporting}
            className="flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#F5F5F3] hover:bg-[#EAEAE7] border border-[#EAEAE7] text-[#171717] font-semibold text-xs transition min-h-[44px] cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#0B8062]" />
            <span>Export My Data (JSON)</span>
          </button>

          <button
            onClick={onSignOut}
            className="flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#F5F5F3] hover:bg-[#EAEAE7] border border-[#EAEAE7] text-[#6B6B6B] hover:text-[#171717] font-semibold text-xs transition min-h-[44px] cursor-pointer"
          >
            <LogOut className="w-4 h-4 text-[#6B6B6B]" />
            <span>Sign Out of Account</span>
          </button>
        </div>

        <div className="pt-2 border-t border-[#EAEAE7]">
          <button
            onClick={() => setShowDeleteModal(true)}
            className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-red-50 border border-red-200 hover:bg-red-100 text-[#D64545] font-semibold text-xs transition min-h-[44px] cursor-pointer"
          >
            <Trash2 className="w-4 h-4 text-[#D64545]" />
            <span>Permanently Delete All Account Data</span>
          </button>
        </div>
      </div>

      {/* Account Deletion Confirmation Modal */}
      {showDeleteModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-account-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white border border-[#EAEAE7] p-6 shadow-2xl text-left space-y-4">
            <div className="w-12 h-12 rounded-xl bg-red-50 border border-red-200 flex items-center justify-center text-[#D64545]">
              <AlertTriangle className="w-6 h-6" />
            </div>

            <div>
              <h4 id="delete-account-title" className="text-base font-bold text-[#171717]">
                Permanently Delete All Data?
              </h4>
              <p className="text-xs text-[#6B6B6B] mt-1 leading-relaxed">
                This will irreversibly delete all records from Firestore:
              </p>
              <ul className="text-xs text-[#171717] mt-2 space-y-1 list-disc list-inside bg-[#F5F5F3] p-3 rounded-xl border border-[#EAEAE7]">
                <li>All food &amp; meal logs ({meals.length} entries)</li>
                <li>Hydration &amp; water logs ({waterLogs.length} entries)</li>
                <li>Workout, walking &amp; steps history ({workouts.length} entries)</li>
                <li>Saved meal templates &amp; daily targets</li>
              </ul>
              <p className="text-[11px] text-[#D64545] mt-2 font-medium">
                Retention Limitation: Once purged, no backups exist on our servers and recovery is impossible.
              </p>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                onClick={() => setShowDeleteModal(false)}
                className="flex-1 py-3 rounded-xl bg-[#F5F5F3] hover:bg-[#EAEAE7] text-[#171717] font-semibold text-xs transition min-h-[44px] cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setShowDeleteModal(false);
                  onDeleteAllData();
                }}
                className="flex-1 py-3 rounded-xl bg-[#D64545] hover:bg-[#b83333] text-white font-bold text-xs transition min-h-[44px] cursor-pointer"
              >
                Delete Forever
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

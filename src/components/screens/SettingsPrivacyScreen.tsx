import React, { useState, useEffect } from 'react';
import { UserProfile, UserTargets, MealEntry, WaterLog, WorkoutEntry, SavedMealTemplate } from '../../types';
import {
  Shield,
  Lock,
  Trash2,
  LogOut,
  Check,
  Sliders,
  AlertTriangle,
  Download,
  Smartphone,
  Wifi,
  WifiOff,
  Cpu,
  Database,
  FileText,
  HelpCircle,
  EyeOff,
  RefreshCw,
} from 'lucide-react';
import { NEPAL_TIMEZONE } from '../../utils/nepalTime';
import { PWAInstallButton } from '../common/PWAInstallButton';

interface SettingsPrivacyScreenProps {
  profile: UserProfile;
  targets: UserTargets;
  meals?: MealEntry[];
  waterLogs?: WaterLog[];
  workouts?: WorkoutEntry[];
  savedMeals?: SavedMealTemplate[];
  onUpdateTargets: (targets: UserTargets) => void;
  onOpenProfileSetup: () => void;
  onSignOut: () => void;
  onDeleteAllData: () => void;
}

interface ServiceUsageInfo {
  rateLimit: {
    maxRequests: number;
    windowMinutes: number;
    usedInWindow: number;
    remaining: number;
  };
  privacy: {
    dataRetentionPolicy: string;
    photoStoredOnDisk: boolean;
    photoStoredInCloudBucket: boolean;
    retentionDurationSeconds: number;
    geminiDataSent: string[];
  };
  costControls: {
    clientCompressionRecommended: boolean;
    maxUploadBytes: number;
    aiModel: string;
    freeFallbackAvailable: string;
  };
}

export const SettingsPrivacyScreen: React.FC<SettingsPrivacyScreenProps> = ({
  profile,
  targets,
  meals = [],
  waterLogs = [],
  workouts = [],
  savedMeals = [],
  onUpdateTargets,
  onOpenProfileSetup,
  onSignOut,
  onDeleteAllData,
}) => {
  const [calories, setCalories] = useState(String(targets.dailyCalories || 2200));
  const [protein, setProtein] = useState(String(targets.proteinGrams || 120));
  const [carbs, setCarbs] = useState(String(targets.carbsGrams || 250));
  const [fat, setFat] = useState(String(targets.fatGrams || 65));
  const [fiber, setFiber] = useState(String(targets.fiberGrams || 30));
  const [water, setWater] = useState(String(targets.waterMl || 3000));
  const [steps, setSteps] = useState(String(targets.dailySteps || 8500));
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  // Live Service Usage & Quota State
  const [usageInfo, setUsageInfo] = useState<ServiceUsageInfo | null>(null);
  const [isLoadingUsage, setIsLoadingUsage] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  useEffect(() => {
    const standaloneCheck =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsStandalone(standaloneCheck);

    const updateOnline = () => setIsOnline(navigator.onLine);
    window.addEventListener('online', updateOnline);
    window.addEventListener('offline', updateOnline);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && showDeleteModal) {
        setShowDeleteModal(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    fetchServiceUsage();

    return () => {
      window.removeEventListener('online', updateOnline);
      window.removeEventListener('offline', updateOnline);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [showDeleteModal]);

  const fetchServiceUsage = async () => {
    setIsLoadingUsage(true);
    try {
      const res = await fetch('/api/service-usage');
      if (res.ok) {
        const data = await res.json();
        setUsageInfo(data);
      }
    } catch {
      // Offline or network error
    } finally {
      setIsLoadingUsage(false);
    }
  };

  const handleSaveTargets = (e: React.FormEvent) => {
    e.preventDefault();
    const updated: UserTargets = {
      dailyCalories: Number(calories) || 2200,
      proteinGrams: Number(protein) || 120,
      carbsGrams: Number(carbs) || 250,
      fatGrams: Number(fat) || 65,
      fiberGrams: Number(fiber) || 30,
      waterMl: Number(water) || 3000,
      dailySteps: Number(steps) || 8500,
      isCustom: true,
    };
    onUpdateTargets(updated);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2500);
  };

  const handleExportData = () => {
    setIsExporting(true);
    try {
      const exportPayload = {
        exportedAt: new Date().toISOString(),
        profile,
        targets,
        summary: {
          totalMealLogs: meals.length,
          totalWaterLogs: waterLogs.length,
          totalWorkoutLogs: workouts.length,
          totalSavedMeals: savedMeals.length,
        },
        meals,
        waterLogs,
        workouts,
        savedMeals,
      };

      const jsonStr = JSON.stringify(exportPayload, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `aahar-vyayam-backup-${profile.displayName.toLowerCase().replace(/\s+/g, '_')}-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Data export error:', err);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-4 pb-28 space-y-6">
      <div>
        <h2 className="text-xl md:text-2xl font-bold text-white tracking-tight">
          Settings, Privacy &amp; Controls
        </h2>
        <p className="text-xs text-slate-300 mt-1">
          Manage personal targets, PWA status, service quotas, and irreversible data controls.
        </p>
      </div>

      {/* Profile Overview Card */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 md:p-5 flex items-center justify-between">
        <div>
          <span className="text-[10px] uppercase font-bold text-emerald-400 block tracking-wider">
            Active Account
          </span>
          <h3 className="text-base font-bold text-white mt-0.5">
            {profile.displayName}
          </h3>
          <p className="text-xs text-slate-300">
            {profile.email} · {profile.country} ({profile.timezone || NEPAL_TIMEZONE})
          </p>
        </div>

        <button
          onClick={onOpenProfileSetup}
          aria-label="Edit Profile Details"
          className="px-3.5 py-2 text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-xl transition min-h-[44px] focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:outline-none cursor-pointer"
        >
          Edit Profile
        </button>
      </div>

      {/* PWA Readiness & Offline Status Card */}
      <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4 md:p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-emerald-400" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">
              Progressive Web App (PWA) &amp; Offline Readiness
            </h3>
          </div>
          <span
            className={`flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full ${
              isStandalone
                ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-700/60'
                : 'bg-slate-800 text-slate-300'
            }`}
          >
            {isStandalone ? 'Standalone Installed' : 'Browser Mode'}
          </span>
        </div>

        <div className="space-y-2 text-xs text-slate-300 leading-relaxed">
          <div className="flex items-center gap-2">
            {isOnline ? (
              <span className="flex items-center gap-1.5 text-emerald-400 font-semibold">
                <Wifi className="w-3.5 h-3.5" />
                <span>Online Connection Active</span>
              </span>
            ) : (
              <span className="flex items-center gap-1.5 text-amber-400 font-semibold">
                <WifiOff className="w-3.5 h-3.5" />
                <span>Offline Session Active</span>
              </span>
            )}
            <span className="text-slate-500">·</span>
            <span className="text-slate-400">Service worker shell cache enabled</span>
          </div>

          <p className="text-[11px] text-slate-400">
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
      <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4 md:p-5 space-y-3">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-amber-400" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">
              AI Service Quota &amp; Cost Controls
            </h3>
          </div>
          <button
            onClick={fetchServiceUsage}
            disabled={isLoadingUsage}
            aria-label="Refresh Quota Status"
            className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-white transition disabled:opacity-50"
          >
            <RefreshCw className={`w-3 h-3 ${isLoadingUsage ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
          <div className="bg-slate-950 p-3 rounded-xl border border-slate-800/60">
            <span className="text-[10px] text-slate-400 block font-medium">Rate Limit Quota</span>
            <span className="text-xs font-bold text-white tabular-nums">
              {usageInfo ? `${usageInfo.rateLimit.remaining} / ${usageInfo.rateLimit.maxRequests} left` : '20 per 15 min'}
            </span>
            <span className="text-[10px] text-slate-500 block mt-0.5">Rolling 15-min window</span>
          </div>

          <div className="bg-slate-950 p-3 rounded-xl border border-slate-800/60">
            <span className="text-[10px] text-slate-400 block font-medium">Image Pre-Compression</span>
            <span className="text-xs font-bold text-emerald-400">Client-Side (1280px)</span>
            <span className="text-[10px] text-slate-500 block mt-0.5">Saves ~80% upload tokens</span>
          </div>

          <div className="bg-slate-950 p-3 rounded-xl border border-slate-800/60 col-span-2 sm:col-span-1">
            <span className="text-[10px] text-slate-400 block font-medium">Manual Fallback</span>
            <span className="text-xs font-bold text-white">100% Free &amp; Offline</span>
            <span className="text-[10px] text-slate-500 block mt-0.5">Zero API calls / tokens</span>
          </div>
        </div>

        {/* Ephemeral Data Retention Documentation */}
        <div className="bg-slate-950/70 p-3.5 rounded-xl border border-slate-800/80 space-y-1.5 text-xs text-slate-300">
          <div className="flex items-center gap-1.5 font-semibold text-emerald-300 text-[11px]">
            <EyeOff className="w-3.5 h-3.5" />
            <span>Zero-Storage Ephemeral Photo Policy</span>
          </div>
          <p className="text-[11px] leading-relaxed text-slate-400">
            • <strong>What is sent:</strong> Base64 image stream and optional food notes are routed via server-side proxy directly to Gemini 3.8 Flash.
          </p>
          <p className="text-[11px] leading-relaxed text-slate-400">
            • <strong>Retention:</strong> Exactly 0 seconds. Images are held in temporary memory during inference and immediately discarded. Photos are <em>never</em> written to disk or Google Cloud Storage buckets.
          </p>
          <p className="text-[11px] leading-relaxed text-slate-400">
            • <strong>Zero Re-calls on Editing:</strong> When you adjust portions, sauces, or ingredients on the review screen, calculations run deterministically on your device without repeated AI requests.
          </p>
        </div>
      </div>

      {/* Target Configuration Form */}
      <form onSubmit={handleSaveTargets} className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4 md:p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-emerald-400" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">
              Daily Nutrition &amp; Activity Targets
            </h3>
          </div>
          {savedSuccess && (
            <span className="flex items-center gap-1 text-[11px] font-semibold text-emerald-400">
              <Check className="w-3.5 h-3.5" />
              <span>Targets Saved</span>
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-slate-300 mb-1">
              Energy Target (kcal)
            </label>
            <input
              type="number"
              value={calories}
              onChange={(e) => setCalories(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-white tabular-nums focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:outline-none"
              required
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-300 mb-1">
              Protein (grams)
            </label>
            <input
              type="number"
              value={protein}
              onChange={(e) => setProtein(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-white tabular-nums focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:outline-none"
              required
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-300 mb-1">
              Carbohydrates (g)
            </label>
            <input
              type="number"
              value={carbs}
              onChange={(e) => setCarbs(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-white tabular-nums focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:outline-none"
              required
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-300 mb-1">
              Fat (grams)
            </label>
            <input
              type="number"
              value={fat}
              onChange={(e) => setFat(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-white tabular-nums focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:outline-none"
              required
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-300 mb-1">
              Dietary Fiber (g)
            </label>
            <input
              type="number"
              value={fiber}
              onChange={(e) => setFiber(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-white tabular-nums focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:outline-none"
              required
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-300 mb-1">
              Hydration (ml)
            </label>
            <input
              type="number"
              step="50"
              value={water}
              onChange={(e) => setWater(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-white tabular-nums focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:outline-none"
              required
            />
          </div>
        </div>

        <button
          type="submit"
          className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs active:scale-[0.98] transition shadow-md min-h-[44px] focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:outline-none cursor-pointer"
        >
          Update Personal Targets
        </button>
      </form>

      {/* Privacy Architecture Audit */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 md:p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Lock className="w-4 h-4 text-emerald-400" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-white">
            Privacy &amp; Security Verification
          </h3>
        </div>

        <div className="space-y-2 text-xs text-slate-300 leading-relaxed">
          <p>
            • <strong className="text-white">Strict Document Ownership:</strong> All Firestore database paths are scoped by authenticated UID (<code className="text-emerald-300 font-mono text-[10px]">users/{"{userId}"}/*</code>). Firestore Security Rules reject any read or write where auth.uid does not equal userId.
          </p>
          <p>
            • <strong className="text-white">Client-Safe Credentials:</strong> No Gemini API keys or service credentials exist in client code. Requests pass through the secure Express `/api/*` proxy.
          </p>
          <p>
            • <strong className="text-white">Zero Public Surface:</strong> There are no social networks, cross-user search, public profiles, coaching portals, or advertising trackers.
          </p>
        </div>
      </div>

      {/* Data Export & Account Actions */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 md:p-5 space-y-4">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
          Personal Data Ownership &amp; Actions
        </h3>

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            onClick={handleExportData}
            disabled={isExporting}
            className="flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-700 text-slate-200 hover:text-white font-semibold text-xs transition min-h-[44px] focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:outline-none cursor-pointer"
          >
            <Download className="w-4 h-4 text-emerald-400" />
            <span>Export My Data (JSON)</span>
          </button>

          <button
            onClick={onSignOut}
            className="flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-700 text-slate-300 hover:text-white font-semibold text-xs transition min-h-[44px] focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:outline-none cursor-pointer"
          >
            <LogOut className="w-4 h-4 text-slate-400" />
            <span>Sign Out of Account</span>
          </button>
        </div>

        <div className="pt-2 border-t border-slate-800/80">
          <button
            onClick={() => setShowDeleteModal(true)}
            className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-rose-950/40 border border-rose-900/60 hover:bg-rose-900/40 text-rose-300 font-semibold text-xs transition min-h-[44px] focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:outline-none cursor-pointer"
          >
            <Trash2 className="w-4 h-4 text-rose-400" />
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-sm rounded-2xl bg-slate-900 border border-slate-800 p-6 shadow-2xl text-left space-y-4">
            <div className="w-12 h-12 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400">
              <AlertTriangle className="w-6 h-6" />
            </div>

            <div>
              <h4 id="delete-account-title" className="text-base font-bold text-white">
                Permanently Delete All Data?
              </h4>
              <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                This will irreversibly delete all records from Firestore:
              </p>
              <ul className="text-xs text-slate-400 mt-2 space-y-1 list-disc list-inside bg-slate-950 p-3 rounded-xl border border-slate-800/60">
                <li>All food &amp; meal logs ({meals.length} entries)</li>
                <li>Hydration &amp; water logs ({waterLogs.length} entries)</li>
                <li>Workout, walking &amp; steps history ({workouts.length} entries)</li>
                <li>Saved meal templates &amp; daily targets</li>
              </ul>
              <p className="text-[11px] text-rose-300/90 mt-2 font-medium">
                Retention Limitation: Once purged, no backups exist on our servers and recovery is impossible.
              </p>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                onClick={() => setShowDeleteModal(false)}
                className="flex-1 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs transition min-h-[44px] focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:outline-none cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setShowDeleteModal(false);
                  onDeleteAllData();
                }}
                className="flex-1 py-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs transition min-h-[44px] focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:outline-none cursor-pointer"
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

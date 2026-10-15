import React from 'react';
import { ShieldCheck, Lock, Heart, CheckCircle2, ArrowRight } from 'lucide-react';

interface AuthWelcomeScreenProps {
  onSignIn: () => void;
  onExploreDemo: () => void;
  isLoading?: boolean;
  errorMessage?: string | null;
}

export const AuthWelcomeScreen: React.FC<AuthWelcomeScreenProps> = ({
  onSignIn,
  onExploreDemo,
  isLoading = false,
  errorMessage = null,
}) => {
  return (
    <div className="min-h-[85vh] flex flex-col justify-center items-center px-4 py-8 max-w-lg mx-auto text-center">
      {/* Brand Badge */}
      <div className="w-16 h-16 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 font-bold text-2xl mb-6 shadow-inner">
        आ
      </div>

      <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-white mb-2">
        Aahar &amp; Vyayam
      </h1>
      <p className="text-sm md:text-base text-slate-400 mb-8 leading-relaxed max-w-sm">
        Private, mobile-first personal nutrition and fitness tracking designed for individual wellness and South Asian nutrition.
      </p>

      {/* Trust & Privacy Highlights */}
      <div className="w-full bg-slate-900/70 border border-slate-800 rounded-2xl p-5 mb-8 text-left space-y-3.5">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-semibold text-slate-200">100% Private Individual Account</p>
            <p className="text-[11px] text-slate-400 leading-normal">
              No social feeds, no public profiles, and no cross-user data sharing. Your diary belongs only to you.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <Lock className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-semibold text-slate-200">Secure Firestore Ownership Rules</p>
            <p className="text-[11px] text-slate-400 leading-normal">
              Every meal, water log, and workout is scoped strictly to your authenticated Google account ID.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <Heart className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-semibold text-slate-200">South Asian &amp; Nepali Nutrition First</p>
            <p className="text-[11px] text-slate-400 leading-normal">
              Accurate breakdown for Dal Bhat, Tarkari, Chiya, Roti, and home-cooked South Asian meals.
            </p>
          </div>
        </div>
      </div>

      {/* Error Banner */}
      {errorMessage && (
        <div className="w-full bg-rose-950/60 border border-rose-800 rounded-xl p-3 mb-6 text-left text-xs text-rose-300">
          <strong className="block font-semibold mb-0.5">Authentication Notice:</strong>
          {errorMessage}
        </div>
      )}

      {/* Primary Action Buttons */}
      <div className="w-full space-y-3">
        <button
          onClick={onSignIn}
          disabled={isLoading}
          className="w-full flex items-center justify-center gap-3 py-3.5 px-6 rounded-xl bg-white text-slate-950 font-semibold text-sm hover:bg-slate-100 disabled:opacity-60 active:scale-[0.98] transition shadow-md min-h-[48px]"
        >
          {isLoading ? (
            <div className="w-5 h-5 border-2 border-slate-900 border-t-transparent rounded-full animate-spin" />
          ) : (
            <svg className="w-4 h-4" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
              />
            </svg>
          )}
          <span>{isLoading ? 'Signing in with Google...' : 'Continue with Google'}</span>
        </button>

        <button
          onClick={onExploreDemo}
          disabled={isLoading}
          className="w-full flex items-center justify-center gap-2 py-3 px-6 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 font-medium text-xs hover:bg-slate-800/80 transition min-h-[44px]"
        >
          <span>Explore with Phase 1 Demonstration Data</span>
          <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
        </button>
      </div>

      {/* Phase notice */}
      <p className="mt-6 text-[11px] text-slate-500 max-w-xs">
        Phase 1 Architecture Preview. In Phase 2, Google Sign-in provisions your private Firebase Firestore container.
      </p>
    </div>
  );
};

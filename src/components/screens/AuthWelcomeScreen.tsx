import React from 'react';
import { ShieldCheck, Lock, Sparkles, ArrowRight } from 'lucide-react';
import { BRAND } from '../../config/brand';
import { VISUAL_ASSETS } from '../../config/assets';
import { KioLeafMark, BotanicalLeafBackdrop } from '../common/BotanicalArt';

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
    <div className="relative min-h-dvh flex flex-col justify-center items-center px-5 py-10 max-w-md mx-auto text-center animate-fade-in overflow-hidden">
      <BotanicalLeafBackdrop className="w-56 h-52 absolute -right-12 -top-8 opacity-80" />

      {/* Botanical Brand Emblem */}
      <div className="relative z-10 flex flex-col items-center mb-5">
        <div className="w-16 h-16 rounded-3xl kio-card flex items-center justify-center mb-3">
          <KioLeafMark size="lg" />
        </div>
        <span className="font-serif-display text-lg font-bold text-accent-text tracking-tight">
          {BRAND.product}
        </span>
        <span className="text-[11px] font-medium text-ink-muted tracking-wide">
          {BRAND.tagline}
        </span>
      </div>

      <h1 className="relative z-10 font-serif-display text-3xl sm:text-4xl font-bold tracking-tight text-ink leading-[1.15] mb-3">
        Nourish your day,
        <span className="block text-accent-text italic font-semibold">effortlessly.</span>
      </h1>

      <p className="relative z-10 text-sm text-ink-muted mb-5 leading-relaxed max-w-sm">
        Warm, camera-first nutrition, hydration, and activity tracking crafted for Nepali, South Asian, and everyday whole foods.
      </p>

      {/* Fresh Botanical Produce Visual Strip */}
      <div className="relative z-10 w-full mb-5 px-2">
        <img
          src={VISUAL_ASSETS.banners.freshVeggiesRow}
          alt="Fresh colorful seasonal vegetables"
          fetchPriority="high"
          width={420}
          height={140}
          className="w-full h-20 sm:h-24 object-contain drop-shadow-sm"
        />
      </div>

      {/* Trust & Privacy Highlights */}
      <div className="relative z-10 w-full kio-card rounded-3xl p-4 sm:p-5 mb-6 text-left space-y-3.5">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-xl bg-accent-soft flex items-center justify-center text-accent-text shrink-0">
            <Sparkles className="w-4 h-4 stroke-[1.85]" />
          </div>
          <div>
            <p className="text-xs font-semibold text-ink">Verified South Asian &amp; Global Food Tables</p>
            <p className="text-xs text-ink-muted leading-relaxed mt-0.5">
              Grounded nutrition for Dal Bhat, Tarkari, Momo, Roti, Chiya, and 79+ everyday staples.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-xl bg-accent-soft flex items-center justify-center text-accent-text shrink-0">
            <ShieldCheck className="w-4 h-4 stroke-[1.85]" />
          </div>
          <div>
            <p className="text-xs font-semibold text-ink">Zero-Storage Photo Privacy</p>
            <p className="text-xs text-ink-muted leading-relaxed mt-0.5">
              Meal photos are analyzed in memory and discarded immediately—never saved to cloud storage.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-xl bg-accent-soft flex items-center justify-center text-accent-text shrink-0">
            <Lock className="w-4 h-4 stroke-[1.85]" />
          </div>
          <div>
            <p className="text-xs font-semibold text-ink">Private Individual Account</p>
            <p className="text-xs text-ink-muted leading-relaxed mt-0.5">
              No social feeds or public profiles. Logs stay strictly under your Google account.
            </p>
          </div>
        </div>
      </div>

      {errorMessage && (
        <div className="relative z-10 w-full bg-danger-soft border border-line rounded-2xl p-3.5 mb-5 text-left text-xs text-danger-text">
          <strong className="block font-semibold mb-0.5">Sign-In Notice</strong>
          {errorMessage}
        </div>
      )}

      {/* Primary & Secondary Actions */}
      <div className="relative z-10 w-full space-y-2.5">
        <button
          type="button"
          onClick={onSignIn}
          disabled={isLoading}
          className="w-full flex items-center justify-center gap-3 py-3.5 px-6 rounded-full kio-cta-primary font-semibold text-sm disabled:opacity-60 min-h-[50px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
        >
          {isLoading ? (
            <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
          ) : (
            <svg className="w-4 h-4 bg-white rounded-full p-0.5" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
            </svg>
          )}
          <span>{isLoading ? 'Signing in...' : 'Continue with Google'}</span>
        </button>

        <button
          type="button"
          onClick={onExploreDemo}
          disabled={isLoading}
          className="w-full flex items-center justify-center gap-2 py-3 px-6 rounded-full kio-pill hover:bg-subtle text-ink font-semibold text-xs transition min-h-[46px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <span>Explore Demo Mode</span>
          <ArrowRight className="w-3.5 h-3.5 text-accent-text" />
        </button>
      </div>
    </div>
  );
};

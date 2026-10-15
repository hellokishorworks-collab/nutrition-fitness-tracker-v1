import React, { useEffect, useState } from 'react';
import { Download, Smartphone } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface PWAInstallButtonProps {
  variant?: 'topbar' | 'settings';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'topbar' }) => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useEffect(() => {
    // Check if already in standalone display mode
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    // Detect iOS
    const ua = window.navigator.userAgent.toLowerCase();
    const isAppleMobile = /iphone|ipad|ipod/.test(ua);
    setIsIOS(isAppleMobile);

    const handleBeforePrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && showIOSGuide) {
        setShowIOSGuide(false);
      }
    };

    window.addEventListener('beforeinstallprompt', handleBeforePrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforePrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [showIOSGuide]);

  const handleInstallClick = async () => {
    if (!deferredPrompt) {
      if (isIOS) {
        setShowIOSGuide(true);
      }
      return;
    }
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
    }
  };

  if (isInstalled) {
    if (variant === 'settings') {
      return (
        <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400 bg-emerald-950/40 border border-emerald-900/60 rounded-xl px-4 py-3">
          <Smartphone className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>App is installed and running in standalone PWA mode.</span>
        </div>
      );
    }
    return null;
  }

  return (
    <>
      {variant === 'settings' ? (
        <button
          onClick={deferredPrompt ? handleInstallClick : () => setShowIOSGuide(true)}
          className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs active:scale-[0.98] transition shadow-md min-h-[44px] focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:outline-none"
        >
          <Download className="w-4 h-4" />
          <span>Install Progressive Web App (PWA)</span>
        </button>
      ) : (
        deferredPrompt ? (
          <button
            onClick={handleInstallClick}
            aria-label="Install App to Home Screen"
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-300 bg-emerald-950/60 border border-emerald-700/60 rounded-xl hover:bg-emerald-900/60 active:scale-95 transition whitespace-nowrap min-h-[44px] focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:outline-none"
          >
            <Download className="w-4 h-4 text-emerald-400" />
            <span className="hidden sm:inline">Install App</span>
          </button>
        ) : isIOS ? (
          <button
            onClick={() => setShowIOSGuide(true)}
            aria-label="Install on iPhone / iPad"
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-300 bg-slate-900 border border-slate-800 rounded-xl hover:bg-slate-800 transition whitespace-nowrap min-h-[44px] focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:outline-none"
          >
            <Smartphone className="w-4 h-4 text-slate-400" />
            <span className="hidden sm:inline">Install PWA</span>
          </button>
        ) : null
      )}

      {showIOSGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-install-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-sm rounded-2xl bg-slate-900 border border-slate-800 p-6 shadow-2xl text-left space-y-4">
            <h3 id="ios-install-title" className="text-base font-bold text-white">
              Install Aahar &amp; Vyayam
            </h3>
            <p className="text-xs leading-relaxed text-slate-300">
              For an instant full-screen experience on your iPhone or iPad:
            </p>
            <ol className="text-xs leading-relaxed text-slate-400 space-y-2 list-decimal list-inside bg-slate-950 p-3.5 rounded-xl border border-slate-800/60">
              <li>Tap the <strong className="text-white">Share</strong> icon at the bottom of Safari.</li>
              <li>Scroll down and tap <strong className="text-white">Add to Home Screen</strong>.</li>
              <li>Tap <strong className="text-white">Add</strong> in the top-right corner.</li>
            </ol>
            <button
              onClick={() => setShowIOSGuide(false)}
              className="w-full py-3 text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-xl transition min-h-[44px] focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:outline-none"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </>
  );
};

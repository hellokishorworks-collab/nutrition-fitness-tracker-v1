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
        <div className="flex items-center gap-2 text-xs font-semibold text-[#0B8062] bg-[#E4F6EF] border border-[#19B58A]/30 rounded-xl px-4 py-3">
          <Smartphone className="w-4 h-4 text-[#0B8062] shrink-0" />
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
          className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#0B8062] hover:bg-[#096e54] text-white font-semibold text-xs active:scale-[0.98] transition shadow-xs min-h-[44px] focus-visible:ring-2 focus-visible:ring-[#0B8062] focus-visible:outline-none cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>Install Progressive Web App (PWA)</span>
        </button>
      ) : (
        deferredPrompt ? (
          <button
            onClick={handleInstallClick}
            aria-label="Install App to Home Screen"
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0B8062] bg-[#E4F6EF] border border-[#19B58A]/30 rounded-xl hover:bg-[#d0f0e4] active:scale-95 transition whitespace-nowrap min-h-[40px] focus-visible:ring-2 focus-visible:ring-[#0B8062] focus-visible:outline-none cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#0B8062]" />
            <span className="hidden sm:inline">Install App</span>
          </button>
        ) : isIOS ? (
          <button
            onClick={() => setShowIOSGuide(true)}
            aria-label="Install on iPhone / iPad"
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#171717] bg-white border border-[#EAEAE7] rounded-xl hover:bg-[#F5F5F3] transition whitespace-nowrap min-h-[40px] focus-visible:ring-2 focus-visible:ring-[#0B8062] focus-visible:outline-none cursor-pointer"
          >
            <Smartphone className="w-4 h-4 text-[#6B6B6B]" />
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
          <div className="w-full max-w-sm rounded-2xl bg-white border border-[#EAEAE7] p-6 shadow-2xl text-left space-y-4">
            <h3 id="ios-install-title" className="text-base font-semibold text-[#171717]">
              Install Kio Health
            </h3>
            <p className="text-xs leading-relaxed text-[#6B6B6B]">
              For an instant full-screen experience on your iPhone or iPad:
            </p>
            <ol className="text-xs leading-relaxed text-[#171717] space-y-2 list-decimal list-inside bg-[#F5F5F3] p-3.5 rounded-xl border border-[#EAEAE7]">
              <li>Tap the <strong className="text-[#171717]">Share</strong> icon at the bottom of Safari.</li>
              <li>Scroll down and tap <strong className="text-[#171717]">Add to Home Screen</strong>.</li>
              <li>Tap <strong className="text-[#0B8062]">Add</strong> in the top-right corner.</li>
            </ol>
            <button
              onClick={() => setShowIOSGuide(false)}
              className="w-full py-3 text-xs font-semibold text-white bg-[#0B8062] hover:bg-[#096e54] rounded-xl transition min-h-[44px] focus-visible:ring-2 focus-visible:ring-[#0B8062] focus-visible:outline-none cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </>
  );
};

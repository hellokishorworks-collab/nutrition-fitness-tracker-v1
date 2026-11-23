import React, { useEffect, useRef, useState } from 'react';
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
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const handleBeforePrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforePrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforePrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (showIOSGuide) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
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
        <div className="flex items-center gap-2 text-xs font-semibold text-accent-text bg-accent-soft border border-accent/25 rounded-xl px-4 py-3">
          <Smartphone className="w-4 h-4 text-accent-text shrink-0" />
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
          type="button"
          onClick={deferredPrompt ? handleInstallClick : () => setShowIOSGuide(true)}
          className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-accent hover:bg-accent-hover text-white font-semibold text-xs active:scale-[0.98] transition shadow-xs min-h-[44px] focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>Install Progressive Web App (PWA)</span>
        </button>
      ) : deferredPrompt ? (
        <button
          type="button"
          onClick={handleInstallClick}
          aria-label="Install App to Home Screen"
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-accent-text bg-accent-soft border border-accent/25 rounded-xl hover:opacity-90 active:scale-95 transition whitespace-nowrap min-h-[40px] focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none cursor-pointer"
        >
          <Download className="w-4 h-4 text-accent-text" />
          <span className="hidden sm:inline">Install App</span>
        </button>
      ) : isIOS ? (
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          aria-label="Install on iPhone / iPad"
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-ink bg-card border border-line rounded-xl hover:bg-subtle transition whitespace-nowrap min-h-[40px] focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none cursor-pointer"
        >
          <Smartphone className="w-4 h-4 text-ink-muted" />
          <span className="hidden sm:inline">Install PWA</span>
        </button>
      ) : null}

      <dialog
        ref={dialogRef}
        aria-labelledby="ios-install-title"
        onClose={() => setShowIOSGuide(false)}
        onClick={(e) => {
          const dialog = dialogRef.current;
          if (!dialog || e.target !== dialog) return;
          const rect = dialog.getBoundingClientRect();
          const inside =
            e.clientX >= rect.left &&
            e.clientX <= rect.right &&
            e.clientY >= rect.top &&
            e.clientY <= rect.bottom;
          if (!inside) setShowIOSGuide(false);
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl bg-card border border-line p-6 shadow-2xl text-left text-ink"
      >
        <div className="space-y-4">
          <h3 id="ios-install-title" className="text-base font-semibold text-ink">
            Install Kio Health
          </h3>
          <p className="text-xs leading-relaxed text-ink-muted">
            For an instant full-screen experience on your iPhone, iPad, or desktop browser:
          </p>
          <ol className="text-xs leading-relaxed text-ink space-y-2 list-decimal list-inside bg-subtle p-3.5 rounded-xl border border-line">
            <li>
              Tap the <strong className="text-ink">Share</strong> (or browser install) icon.
            </li>
            <li>
              Choose <strong className="text-ink">Add to Home Screen</strong> or <strong className="text-ink">Install App</strong>.
            </li>
            <li>
              Tap <strong className="text-accent-text">Add</strong> to finish.
            </li>
          </ol>
          <button
            type="button"
            autoFocus
            onClick={() => setShowIOSGuide(false)}
            className="w-full py-3 text-xs font-semibold text-white bg-accent hover:bg-accent-hover rounded-xl transition min-h-[44px] focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none cursor-pointer"
          >
            Done
          </button>
        </div>
      </dialog>
    </>
  );
};

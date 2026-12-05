import React, { useState, useEffect } from 'react';
import { Share, PlusSquare, X } from 'lucide-react';
import { useModalBackHandler } from '../../hooks/useModalBackHandler';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

// Closing the banner hides it for a month, not just until the next visit
const DISMISSED_KEY = 'pwa-install-dismissed-at';
const APP_ICON = `${import.meta.env.BASE_URL}icon-192.png`;
const HIDE_FOR_MS = 30 * 24 * 60 * 60 * 1000;

export const PwaInstallPrompt: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIos, setIsIos] = useState<boolean>(false);
  const [isStandalone, setIsStandalone] = useState<boolean>(false);
  const [isDismissed, setIsDismissed] = useState<boolean>(() => {
    try {
      const at = Number(localStorage.getItem(DISMISSED_KEY));
      return at > 0 && Date.now() - at < HIDE_FOR_MS;
    } catch {
      return false;
    }
  });
  const [showIosGuide, setShowIosGuide] = useState<boolean>(false);

  // Synchronize iOS guide modal with back button
  useModalBackHandler(showIosGuide, () => setShowIosGuide(false), 'ios-guide-modal');

  useEffect(() => {
    // Check if already installed / running in standalone mode
    const isStandaloneMode =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone === true;
    setIsStandalone(isStandaloneMode);

    // Detect iOS
    const userAgent = window.navigator.userAgent.toLowerCase();
    const isIosDevice = /iphone|ipad|ipod/.test(userAgent);
    setIsIos(isIosDevice);

    // Listen for beforeinstallprompt on Android/Chrome
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const choiceResult = await deferredPrompt.userChoice;
      if (choiceResult.outcome === 'accepted') {
        setDeferredPrompt(null);
      }
    } else if (isIos) {
      setShowIosGuide(true);
    }
  };

  const dismiss = () => {
    setIsDismissed(true);
    try {
      localStorage.setItem(DISMISSED_KEY, String(Date.now()));
    } catch {
      // ignore
    }
  };

  // Don't show if already in standalone app mode or dismissed
  if (isStandalone || isDismissed) {
    return null;
  }

  // Show if either Android deferred prompt is available OR on iOS browser
  if (!deferredPrompt && !isIos) {
    return null;
  }

  return (
    <>
      <div className="md:hidden bg-white border-b border-[#EBE7DF] pl-1 pr-3 py-2.5 flex items-center gap-2.5">
        <button
          type="button"
          onClick={dismiss}
          className="w-9 h-10 flex items-center justify-center text-stone-400 touch-manipulation shrink-0"
          aria-label="Stäng banner"
        >
          <X className="w-4 h-4" />
        </button>
        <img src={APP_ICON} alt="" className="w-11 h-11 rounded-[11px] shrink-0" />
        <div className="flex-1 min-w-0 leading-tight">
          <p className="text-sm font-semibold text-stone-900 truncate">MatKlar</p>
          <p className="text-xs text-stone-500 truncate">Som en app på hemskärmen</p>
        </div>
        <button
          type="button"
          onClick={handleInstallClick}
          className="px-4 min-h-[34px] rounded-full bg-[#284235] text-white font-semibold text-xs touch-manipulation shrink-0"
        >
          {isIos && !deferredPrompt ? 'Visa hur' : 'Installera'}
        </button>
      </div>

      {showIosGuide && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in font-sans">
          <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl shadow-2xl px-5 pt-5 pb-6 space-y-4">
            <div className="flex items-center gap-3">
              <img src={APP_ICON} alt="" className="w-12 h-12 rounded-xl shrink-0" />
              <h3 className="font-serif font-bold text-lg text-stone-900 leading-tight">Lägg MatKlar på hemskärmen</h3>
            </div>

            <ol className="text-sm text-stone-800 divide-y divide-[#EBE7DF] border-y border-[#EBE7DF]">
              <li className="flex gap-3 py-3">
                <span className="w-4 text-stone-400 tabular-nums shrink-0">1</span>
                <span>
                  Tryck på Dela
                  <Share className="inline w-4 h-4 mx-1 -mt-0.5 text-stone-600" />
                  i Safari. Den kan ligga under menyn med tre punkter.
                </span>
              </li>
              <li className="flex gap-3 py-3">
                <span className="w-4 text-stone-400 tabular-nums shrink-0">2</span>
                <span>
                  Välj Lägg till på hemskärmen
                  <PlusSquare className="inline w-4 h-4 ml-1 -mt-0.5 text-stone-600" />
                </span>
              </li>
              <li className="flex gap-3 py-3">
                <span className="w-4 text-stone-400 tabular-nums shrink-0">3</span>
                <span>Tryck på Lägg till.</span>
              </li>
            </ol>

            <button
              type="button"
              onClick={() => setShowIosGuide(false)}
              className="w-full min-h-[48px] bg-[#284235] text-white font-semibold text-sm rounded-xl touch-manipulation"
            >
              Stäng
            </button>
          </div>
        </div>
      )}
    </>
  );
};

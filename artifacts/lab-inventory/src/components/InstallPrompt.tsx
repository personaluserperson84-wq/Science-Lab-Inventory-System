import { useState, useEffect } from 'react';
import { Download, X, Smartphone } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let _deferredPrompt: BeforeInstallPromptEvent | null = null;

export function InstallPrompt() {
  const [showBanner, setShowBanner] = useState(false);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    // Already running as installed PWA
    if (window.matchMedia('(display-mode: standalone)').matches) {
      setInstalled(true);
      return;
    }

    // Dismissed previously this session
    if (sessionStorage.getItem('pwa-install-dismissed')) return;

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      _deferredPrompt = e as BeforeInstallPromptEvent;
      // Small delay so the app has fully loaded
      setTimeout(() => setShowBanner(true), 3000);
    };

    const onInstalled = () => {
      setInstalled(true);
      setShowBanner(false);
      _deferredPrompt = null;
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const handleInstall = async () => {
    if (!_deferredPrompt) return;
    await _deferredPrompt.prompt();
    const { outcome } = await _deferredPrompt.userChoice;
    if (outcome === 'accepted') setInstalled(true);
    _deferredPrompt = null;
    setShowBanner(false);
  };

  const handleDismiss = () => {
    sessionStorage.setItem('pwa-install-dismissed', '1');
    setShowBanner(false);
  };

  if (installed || !showBanner) return null;

  return (
    <div
      role="banner"
      className="fixed bottom-4 left-4 right-4 z-[200] flex items-center gap-3 rounded-2xl bg-blue-700 px-4 py-3 shadow-2xl ring-1 ring-white/10 animate-in slide-in-from-bottom-4 duration-300"
    >
      {/* Icon */}
      <div className="shrink-0 flex h-11 w-11 items-center justify-center rounded-xl bg-white/15">
        <Smartphone className="h-6 w-6 text-white" />
      </div>

      {/* Text */}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-white leading-tight">Install App</p>
        <p className="text-xs text-blue-100 leading-tight mt-0.5">
          Add to Home Screen for quick access
        </p>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-1 shrink-0">
        <Button
          size="sm"
          variant="ghost"
          className="h-8 px-3 text-blue-100 hover:text-white hover:bg-white/15 text-xs"
          onClick={handleInstall}
        >
          <Download className="h-3.5 w-3.5 mr-1" />
          Install
        </Button>
        <button
          onClick={handleDismiss}
          className="flex h-7 w-7 items-center justify-center rounded-lg text-blue-200 hover:bg-white/15 hover:text-white transition-colors"
          aria-label="Dismiss install prompt"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

/** Returns true when the app is running as an installed PWA */
export function useIsPWA() {
  return window.matchMedia('(display-mode: standalone)').matches;
}

import { useEffect, useState } from 'react';

/** Captures the browser's "install app" offer (it can fire before any screen has loaded) and lets a button use it. */
let deferred: any = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach(f => f());

const isStandalone = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as any).standalone === true);

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; notify(); });
  window.addEventListener('appinstalled', () => { deferred = null; notify(); });
}

export const useInstallApp = () => {
  const [, tick] = useState(0);
  useEffect(() => { const f = () => tick(n => n + 1); listeners.add(f); return () => { listeners.delete(f); }; }, []);

  const installed = isStandalone();
  const install = async () => {
    if (deferred) {
      deferred.prompt();
      await deferred.userChoice.catch(() => null);
      deferred = null;
      notify();
      return;
    }
    const ua = navigator.userAgent;
    const iOS = /iPhone|iPad|iPod/i.test(ua);
    alert(iOS
      ? 'To install: tap the Share button in Safari, then "Add to Home Screen".'
      : 'To install: open this site in Google Chrome or Microsoft Edge, click the install icon at the right end of the address bar (or the browser menu ⋮ → "Install ClinicPulse Pro").');
  };
  return { canShow: !installed, install };
};

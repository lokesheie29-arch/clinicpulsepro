import { useEffect, useState } from 'react';

/** Shows "New update ready" when a newer version of the app has been downloaded. Never reloads by itself mid-bill. */
export const UpdateBar = () => {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    // A first install is not an update; only a change of an existing controller is.
    let hadController = !!navigator.serviceWorker.controller;
    const onChange = () => { if (hadController) setReady(true); hadController = true; };
    navigator.serviceWorker.addEventListener('controllerchange', onChange);

    // Look for a newer version when the app is focused and every 30 minutes.
    const check = () => { if (navigator.onLine) navigator.serviceWorker.getRegistration().then(r => r?.update()).catch(() => {}); };
    window.addEventListener('focus', check);
    const t = window.setInterval(check, 30 * 60 * 1000);
    return () => { navigator.serviceWorker.removeEventListener('controllerchange', onChange); window.removeEventListener('focus', check); window.clearInterval(t); };
  }, []);

  if (!ready) return null;
  return (
    <div className="print:hidden bg-teal-600 text-white px-4 py-2 text-xs text-center font-medium">
      New update ready.{' '}
      <button onClick={() => window.location.reload()} className="underline font-bold hover:text-teal-100">Click to update</button>
      <span className="opacity-80"> (finish your current bill first; the update also applies when you next open the app)</span>
    </div>
  );
};

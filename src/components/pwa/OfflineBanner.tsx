import { useEffect, useState } from 'react';
import { pendingCount, onQueueChange } from '../../lib/syncQueue';

/** Tells the user when the internet is down and how many saved changes are waiting to upload. */
export const OfflineBanner = () => {
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  const [pending, setPending] = useState(pendingCount());

  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    const off = onQueueChange(() => setPending(pendingCount()));
    const t = window.setInterval(() => setPending(pendingCount()), 5000);
    return () => { window.removeEventListener('online', up); window.removeEventListener('offline', down); off(); window.clearInterval(t); };
  }, []);

  if (online && pending === 0) return null;
  return (
    <div className={`px-4 py-2 text-xs text-center font-medium ${online ? 'bg-sky-50 text-sky-900 border-b border-sky-200' : 'bg-amber-100 text-amber-900 border-b border-amber-300'}`}>
      {online
        ? `Back online. Uploading ${pending} saved change${pending === 1 ? '' : 's'}…`
        : `No internet. You can keep billing; everything is saved on this computer${pending ? ` (${pending} change${pending === 1 ? '' : 's'} waiting to upload)` : ''} and uploads when the connection returns. WhatsApp sending and purchase-bill uploads need internet.`}
    </div>
  );
};

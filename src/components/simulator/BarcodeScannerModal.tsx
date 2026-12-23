import { useEffect, useRef, useState } from 'react';
import { X, Camera } from 'lucide-react';

/** Reads barcodes / QR codes with the computer's or phone's camera. The camera is only used while this window is open. */
export const BarcodeScannerModal = ({ onCode, onClose }: { onCode: (code: string) => void; onClose: () => void }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let stop: (() => void) | null = null;
    let cancelled = false;
    (async () => {
      try {
        const { BrowserMultiFormatReader } = await import('@zxing/browser');
        const reader = new BrowserMultiFormatReader();
        const controls = await reader.decodeFromVideoDevice(undefined, videoRef.current!, (result) => {
          if (result && !cancelled) { cancelled = true; controls.stop(); onCode(result.getText()); }
        });
        stop = () => controls.stop();
        if (cancelled) controls.stop();
      } catch (e: any) {
        setError(e?.name === 'NotAllowedError' ? 'Camera permission was denied. Allow the camera for this site and try again.' : 'Could not start the camera. A USB barcode scanner works without it: click the search box and scan.');
      }
    })();
    return () => { cancelled = true; stop?.(); };
  }, []);

  return (
    <div className="fixed inset-0 z-[60] bg-black/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-md overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
          <div className="flex items-center gap-2 text-sm font-bold text-navy-900"><Camera className="w-4 h-4 text-teal-600" /> Scan barcode / QR code</div>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700" aria-label="Close"><X className="w-4 h-4" /></button>
        </div>
        <div className="p-4">
          {error ? <p className="text-xs text-rose-600">{error}</p> : (
            <>
              <video ref={videoRef} className="w-full rounded-xl bg-slate-900 aspect-video object-cover" muted playsInline />
              <p className="text-[11px] text-slate-500 mt-2">Hold the code in front of the camera. The medicine is added to the bill automatically.</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

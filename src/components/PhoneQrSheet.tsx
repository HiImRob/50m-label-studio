import { Check, Copy, Smartphone, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { generateQrMatrix } from '../services/qrPayload';
import { PWAInstallButton } from './PWAInstallButton';

const FALLBACK_SHARED_APP_URL =
  'https://ais-pre-h67md7rumm2i4emis75e54-520711390975.europe-west2.run.app';

function getShareableAppUrl(): string {
  if (typeof window === 'undefined') return FALLBACK_SHARED_APP_URL;
  const host = window.location.hostname;
  if (host === 'localhost' || host === '127.0.0.1' || host.startsWith('ais-dev-')) {
    return FALLBACK_SHARED_APP_URL;
  }
  return new URL(import.meta.env.BASE_URL, window.location.origin).href;
}

interface PhoneQrSheetProps {
  open: boolean;
  onClose: () => void;
}

export function PhoneQrSheet({ open, onClose }: PhoneQrSheetProps) {
  const [copied, setCopied] = useState(false);

  const appUrl = useMemo(() => getShareableAppUrl(), []);
  const qr = useMemo(() => generateQrMatrix(appUrl, 'M'), [appUrl]);

  if (!open) return null;

  const quietZone = 4;
  const viewBoxSize = qr.size + quietZone * 2;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(appUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API may be blocked inside embedded iframe
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Open and Install on Android Phone"
    >
      <div className="w-full sm:max-w-sm bg-white rounded-t-3xl sm:rounded-2xl border border-[#DFE3E8] flex flex-col overflow-hidden shadow-xl max-h-[92vh]">
        <div className="sm:hidden pt-3 pb-1 flex justify-center shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-[#CFD5DC]" />
        </div>

        <div className="px-4 py-3 border-b border-[#EBEEF2] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-[#D84A1B]" />
            <h2 className="font-display text-base font-semibold text-[#111315]">
              Android App &amp; QR
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close QR dialog"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#59626D] hover:text-[#111315] hover:bg-[#F4F5F6]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 flex flex-col items-center gap-4 pb-safe overflow-y-auto">
          <div className="w-full bg-[#F4F5F6] border border-[#DFE3E8] rounded-2xl p-3.5 space-y-2.5">
            <div className="font-display text-xs font-semibold text-[#111315]">
              Install on Samsung Phone
            </div>
            <PWAInstallButton variant="full" />
            <ol className="text-[11px] text-[#59626D] space-y-1 leading-relaxed list-decimal list-inside">
              <li>Open the app URL in <strong className="text-[#111315]">Google Chrome</strong>.</li>
              <li>Tap the <strong className="text-[#111315]">&#8942;</strong> menu, then <strong className="text-[#111315]">Install app</strong> (or Add to Home screen).</li>
              <li>Launch <strong className="text-[#111315]">T50M Studio</strong> from your home screen.</li>
            </ol>
            <p className="text-[10px] text-[#6B7480] leading-snug pt-0.5">
              Saved labels are stored on this device per web address, so install from your permanent app URL.
            </p>
          </div>

          <div className="stage-grid p-4 rounded-2xl border border-[#DFE3E8] w-full flex items-center justify-center">
            <div className="bg-white rounded-xl border border-[#CFD5DC] shadow-xs overflow-hidden">
              <svg
                width={200}
                height={200}
                viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`}
                shapeRendering="crispEdges"
                className="block"
                role="img"
                aria-label="QR code for opening T50M Pro Label Studio on Android"
              >
                <rect width={viewBoxSize} height={viewBoxSize} fill="#FFFFFF" />
                {qr.modules.map((row, r) =>
                  row.map((cell, c) =>
                    cell ? (
                      <rect
                        key={`${r}-${c}`}
                        x={c + quietZone}
                        y={r + quietZone}
                        width={1}
                        height={1}
                        fill="#111315"
                      />
                    ) : null
                  )
                )}
              </svg>
            </div>
          </div>

          <div className="w-full space-y-2">
            <p className="text-xs text-[#59626D] text-center leading-relaxed">
              Scan with your Android camera to open this studio in Chrome for Bluetooth LE or USB-C printing.
            </p>

            <div className="flex items-center gap-1.5">
              <input
                type="text"
                readOnly
                value={appUrl}
                aria-label="App URL"
                onFocus={(e) => e.currentTarget.select()}
                className="flex-1 min-w-0 min-h-[42px] px-2.5 rounded-lg border border-[#CFD5DC] bg-[#F4F5F6] text-[11px] font-mono-tabular text-[#111315] focus:outline-none focus:border-[#D84A1B]"
              />
              <button
                type="button"
                onClick={handleCopy}
                className="min-h-[42px] px-3 rounded-lg bg-[#111315] hover:bg-[#23272B] text-white text-xs font-medium inline-flex items-center gap-1.5 shrink-0 transition-colors"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#FF7A4D]" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

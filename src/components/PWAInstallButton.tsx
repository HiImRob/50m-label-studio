import { Download, Share, X } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'full' | 'banner' | 'compact';
  className?: string;
}

export function PWAInstallButton({
  variant = 'full',
  className = '',
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  if (isInstalled) return null;
  if (variant === 'banner' && (dismissed || !isInstallable)) return null;
  if (variant !== 'banner' && !isInstallable && !isIOS) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  return (
    <>
      {variant === 'banner' ? (
        <div
          className={`bg-white border border-[#DFE3E8] rounded-2xl p-3 flex items-center justify-between gap-3 ${className}`}
        >
          <div className="min-w-0 flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#111315] text-white flex items-center justify-center shrink-0">
              <Download className="w-4 h-4 text-[#FF7A4D]" />
            </div>
            <div className="min-w-0">
              <div className="font-display text-xs font-semibold text-[#111315] truncate">
                Install T50M Studio App
              </div>
              <div className="text-[11px] text-[#59626D] truncate">
                Launch full-screen from your home screen, works offline
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleClick}
              className="min-h-[40px] px-3.5 rounded-xl bg-[#D84A1B] hover:bg-[#BF3F15] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Install</span>
            </button>
            <button
              type="button"
              onClick={() => setDismissed(true)}
              aria-label="Dismiss install prompt"
              className="min-w-[36px] min-h-[40px] rounded-xl text-[#59626D] hover:text-[#111315] hover:bg-[#F4F5F6] flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : variant === 'compact' ? (
        <button
          type="button"
          onClick={handleClick}
          className={`min-h-[40px] px-3 rounded-xl bg-[#D84A1B] hover:bg-[#BF3F15] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${className}`}
        >
          <Download className="w-3.5 h-3.5" />
          <span>Install</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className={`w-full min-h-[44px] px-4 rounded-xl bg-[#D84A1B] hover:bg-[#BF3F15] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors ${className}`}
        >
          <Download className="w-4 h-4" />
          <span>{isIOS ? 'Add to Home Screen' : 'Install App on Phone'}</span>
        </button>
      )}

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Add to Home Screen instructions"
        >
          <div className="w-full max-w-sm bg-white border border-[#DFE3E8] rounded-2xl overflow-hidden shadow-xl">
            <div className="px-4 py-3 border-b border-[#EBEEF2] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Share className="w-4 h-4 text-[#D84A1B]" />
                <h3 className="font-display text-sm font-semibold text-[#111315]">
                  Add to Home Screen
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="Close instructions"
                className="min-w-[40px] min-h-[40px] rounded-xl text-[#59626D] hover:text-[#111315] hover:bg-[#F4F5F6] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-2 text-xs text-[#59626D] leading-relaxed">
              <p>1. Tap the <strong className="text-[#111315]">Share</strong> button in your browser toolbar.</p>
              <p>2. Scroll down and select <strong className="text-[#111315]">Add to Home Screen</strong>.</p>
              <p>3. Tap <strong className="text-[#111315]">Add</strong> to launch T50M Studio like a native app.</p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

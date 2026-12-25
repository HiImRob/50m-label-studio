import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-[76px] lg:bottom-4 left-4 right-4 sm:right-auto z-40 flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#111315] text-white border border-[#2C3137] shadow-lg text-xs"
    >
      <WifiOff className="w-3.5 h-3.5 text-[#FF7A4D] shrink-0" />
      <span className="truncate">
        Offline Mode — Designing &amp; Bluetooth printing still work
      </span>
    </div>
  );
}

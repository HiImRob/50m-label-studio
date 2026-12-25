import { Bluetooth, Bookmark, Cable, Cpu, QrCode, RefreshCw } from 'lucide-react';
import { LabelRollSpec, PrinterDeviceState } from '../types/label';

interface TopBarProps {
  printer: PrinterDeviceState;
  activeRoll: LabelRollSpec;
  savedCount: number;
  onOpenSaved: () => void;
  onOpenConnection: () => void;
  onOpenPhoneQr: () => void;
}

export function TopBar({
  printer,
  activeRoll,
  savedCount,
  onOpenSaved,
  onOpenConnection,
  onOpenPhoneQr,
}: TopBarProps) {
  const isConnected = printer.status === 'connected' || printer.status === 'printing';
  const isConnecting = printer.status === 'connecting';

  const TransportIcon =
    printer.transport === 'usb' || printer.transport === 'hid'
      ? Cable
      : printer.transport === 'virtual'
        ? Cpu
        : Bluetooth;

  const statusText = isConnecting
    ? 'Pairing...'
    : isConnected
      ? printer.deviceName || 'T50M Pro'
      : 'Connect Printer';

  return (
    <header className="sticky top-0 z-30 h-[54px] bg-white/95 backdrop-blur-md border-b border-[#DFE3E8]">
      <div className="max-w-7xl mx-auto h-full px-4 flex items-center justify-between gap-4">
        <span className="font-display text-base sm:text-lg font-bold tracking-tight text-[#111315] whitespace-nowrap shrink-0">
          T50M Pro
        </span>

        <div className="hidden md:flex items-center gap-2 text-xs text-[#59626D] font-mono-tabular whitespace-nowrap">
          <span>{activeRoll.widthMm} × {activeRoll.heightMm} mm</span>
          <span aria-hidden="true">·</span>
          <span>{activeRoll.mediaType}</span>
          <span aria-hidden="true">·</span>
          <span>203 DPI</span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenSaved}
            className="min-h-[40px] px-2.5 py-1.5 rounded-lg border border-[#CFD5DC] bg-white hover:bg-[#F4F5F6] text-xs font-medium text-[#111315] flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84A1B]"
            aria-label="Open saved and recent labels"
            title="Saved & Recent Labels"
          >
            <Bookmark className="w-4 h-4 text-[#59626D]" />
            <span className="hidden sm:inline">Saved</span>
            {savedCount > 0 && (
              <span className="font-mono-tabular text-[11px] text-[#59626D]">
                {savedCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenPhoneQr}
            className="min-h-[40px] px-2.5 py-1.5 rounded-lg border border-[#CFD5DC] bg-white hover:bg-[#F4F5F6] text-xs font-medium text-[#111315] flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84A1B]"
            aria-label="Show QR code to open app on Android phone"
            title="Open on Android Phone"
          >
            <QrCode className="w-4 h-4 text-[#59626D]" />
            <span className="hidden sm:inline">Phone QR</span>
          </button>

          <button
            type="button"
            onClick={onOpenConnection}
            className={`min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 sm:gap-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84A1B] ${
              isConnected
                ? 'bg-[#111315] text-white border-[#111315] hover:bg-[#23272B]'
                : 'bg-[#F4F5F6] text-[#111315] border-[#CFD5DC] hover:bg-[#EAECEF]'
            }`}
            aria-label="Manage printer connection and detected label roll"
          >
            {isConnecting ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#D84A1B]" />
            ) : (
              <TransportIcon
                className={`w-3.5 h-3.5 ${
                  isConnected ? 'text-[#FF7A4D]' : 'text-[#59626D]'
                }`}
              />
            )}
            <span className="truncate max-w-[116px] sm:max-w-[200px]">
              {statusText}
            </span>
            {isConnected && printer.batteryPercent !== null && (
              <span className="font-mono-tabular text-[11px] opacity-80 hidden sm:inline">
                · {printer.batteryPercent}%
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}

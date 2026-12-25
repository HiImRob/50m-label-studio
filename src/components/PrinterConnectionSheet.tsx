import {
  AlertCircle,
  Bluetooth,
  Cable,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  Power,
  RefreshCw,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { T50M_ROLL_CATALOG } from '../data/rolls';
import {
  BLE_CHUNK_MODE_OPTIONS,
  BleChunkMode,
  BleDiagnostics,
  getBleChunkMode,
  getBrowserTransportCapabilities,
  setBleChunkMode,
} from '../services/supvanProtocol';
import { APP_BUILD_TIME, APP_VERSION_LABEL } from '../version';
import {
  LabelRollSpec,
  PrinterDeviceState,
  PrinterTransportMode,
} from '../types/label';

interface PrinterConnectionSheetProps {
  open: boolean;
  printer: PrinterDeviceState;
  activeRoll: LabelRollSpec;
  diagnostics: BleDiagnostics | null;
  onConnect: (mode: PrinterTransportMode, options?: { acceptAllDevices?: boolean }) => void;
  onDisconnect: () => void;
  onRefreshRoll: () => void;
  onProbeProtocol: () => void;
  onSelectVirtualRoll: (roll: LabelRollSpec) => void;
  onClose: () => void;
}

export function PrinterConnectionSheet({
  open,
  printer,
  activeRoll,
  diagnostics,
  onConnect,
  onDisconnect,
  onRefreshRoll,
  onProbeProtocol,
  onSelectVirtualRoll,
  onClose,
}: PrinterConnectionSheetProps) {
  const [copiedDiag, setCopiedDiag] = useState(false);
  const [chunkMode, setChunkMode] = useState<BleChunkMode>(() => getBleChunkMode());

  const handleSelectChunkMode = (mode: BleChunkMode) => {
    setBleChunkMode(mode);
    setChunkMode(mode);
  };

  if (!open) return null;

  const caps = getBrowserTransportCapabilities();
  const isConnected = printer.status === 'connected' || printer.status === 'printing';
  const isConnecting = printer.status === 'connecting';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Printer Connection and Label Roll"
    >
      <div className="w-full sm:max-w-lg max-h-[88vh] bg-white rounded-t-3xl sm:rounded-2xl border border-[#DFE3E8] flex flex-col overflow-hidden shadow-xl">
        <div className="sm:hidden pt-3 pb-1 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-[#CFD5DC]" />
        </div>

        <div className="px-4 py-3 border-b border-[#EBEEF2] flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-semibold text-[#111315]">
              Printer & RFID Roll
            </h2>
            <p className="text-xs text-[#59626D]">
              SUPVAN / Katasymbol T50M Pro
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close printer connection panel"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#59626D] hover:text-[#111315] hover:bg-[#F4F5F6]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-5 pb-safe">
          {/* Active connection status summary */}
          <div className="p-3.5 rounded-xl bg-[#F4F5F6] border border-[#DFE3E8] space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                {isConnected ? (
                  <CheckCircle2 className="w-5 h-5 text-[#157347] shrink-0" />
                ) : printer.status === 'error' ? (
                  <AlertCircle className="w-5 h-5 text-[#C83512] shrink-0" />
                ) : (
                  <Bluetooth className="w-5 h-5 text-[#59626D] shrink-0" />
                )}
                <div>
                  <div className="text-sm font-semibold text-[#111315]">
                    {isConnected
                      ? printer.deviceName
                      : isConnecting
                        ? 'Connecting to T50M Pro...'
                        : 'No Printer Connected'}
                  </div>
                  <div className="text-xs text-[#59626D] font-mono-tabular">
                    {isConnected
                      ? `${printer.transport?.toUpperCase()} · Battery ${printer.batteryPercent ?? '--'}% · ${printer.coverClosed ? 'Cover Closed' : 'Cover Open'}`
                      : 'Pair via Bluetooth LE, USB-C, or Demo Unit'}
                  </div>
                </div>
              </div>

              {isConnected && (
                <button
                  type="button"
                  onClick={onDisconnect}
                  className="min-h-[38px] px-2.5 rounded-lg border border-[#CFD5DC] bg-white hover:bg-[#F8F9FA] text-xs font-medium text-[#111315] inline-flex items-center gap-1.5 shrink-0"
                >
                  <Power className="w-3.5 h-3.5 text-[#C83512]" />
                  <span>Disconnect</span>
                </button>
              )}
            </div>

            {printer.errorMessage && (
              <div className="p-2.5 rounded-lg bg-[#FFF5F0] border border-[#F7CFC1] text-xs text-[#9E310E]">
                {printer.errorMessage}
              </div>
            )}
          </div>

          {/* Connection transport options */}
          <div className="space-y-2">
            <div className="text-xs font-medium text-[#59626D]">
              {isConnected ? 'Switch Printer Connection' : 'Connect Printer'}
            </div>

            {caps.isSamsungInternet && (
              <div className="p-2.5 rounded-xl bg-[#FFF5F0] border border-[#F7CFC1] text-xs text-[#9E310E]">
                Samsung Internet may block Web Bluetooth. Open this link in <strong>Google Chrome</strong> for Android to pair with your T50M Pro.
              </div>
            )}

            <button
              type="button"
              disabled={isConnecting}
              onClick={() => onConnect('ble')}
              className="w-full min-h-[54px] px-4 py-2.5 rounded-xl bg-[#111315] hover:bg-[#23272B] text-white flex items-center justify-between gap-3 transition-colors disabled:opacity-50"
            >
              <div className="flex items-center gap-3 text-left">
                <Bluetooth className="w-5 h-5 text-[#FF7A4D] shrink-0" />
                <div>
                  <div className="text-sm font-semibold">
                    Bluetooth Low Energy (Primary)
                  </div>
                  <div className="text-[11px] text-white/75">
                    {caps.bleSupported
                      ? 'Scan for SUPVAN / T50M / Katasymbol printers'
                      : 'Requires Android Chrome 10+ over HTTPS'}
                  </div>
                </div>
              </div>
              <span className="text-xs font-medium shrink-0">Pair</span>
            </button>

            <button
              type="button"
              disabled={isConnecting || !caps.bleSupported}
              onClick={() => onConnect('ble', { acceptAllDevices: true })}
              className="w-full min-h-[46px] px-4 py-2 rounded-xl bg-white hover:bg-[#F8F9FA] border border-[#CFD5DC] text-[#111315] flex items-center justify-between gap-3 transition-colors disabled:opacity-50"
            >
              <div className="text-left">
                <div className="text-xs font-semibold">
                  Scan All Nearby Bluetooth Devices
                </div>
                <div className="text-[11px] text-[#59626D]">
                  Use if the T50M Pro does not show up in the filtered list
                </div>
              </div>
              <span className="text-xs font-medium text-[#D84A1B] shrink-0">
                Scan All
              </span>
            </button>

            <button
              type="button"
              disabled={isConnecting}
              onClick={() => onConnect(caps.hidSupported ? 'hid' : 'usb')}
              className="w-full min-h-[54px] px-4 py-2.5 rounded-xl bg-white hover:bg-[#F8F9FA] border border-[#CFD5DC] text-[#111315] flex items-center justify-between gap-3 transition-colors disabled:opacity-50"
            >
              <div className="flex items-center gap-3 text-left">
                <Cable className="w-5 h-5 text-[#59626D] shrink-0" />
                <div>
                  <div className="text-sm font-semibold">
                    USB-C Cable ({caps.hidSupported ? 'WebHID' : 'Secondary'})
                  </div>
                  <div className="text-[11px] text-[#59626D]">
                    {caps.hidSupported
                      ? 'Direct 64B HID Reports · Vendor ID 0x1820 (Mac/Desktop)'
                      : caps.usbSupported
                        ? 'Direct WebUSB OTG · Vendor ID 0x1820'
                        : 'WebHID / WebUSB unavailable in this browser'}
                  </div>
                </div>
              </div>
              <span className="text-xs font-medium text-[#59626D] shrink-0">
                Connect
              </span>
            </button>

            <button
              type="button"
              disabled={isConnecting}
              onClick={() => onConnect('virtual')}
              className="w-full min-h-[54px] px-4 py-2.5 rounded-xl bg-[#F4F5F6] hover:bg-[#EAECEF] border border-[#DFE3E8] text-[#111315] flex items-center justify-between gap-3 transition-colors disabled:opacity-50"
            >
              <div className="flex items-center gap-3 text-left">
                <Cpu className="w-5 h-5 text-[#D84A1B] shrink-0" />
                <div>
                  <div className="text-sm font-semibold">
                    Virtual T50M Pro (Simulated Printer)
                  </div>
                  <div className="text-[11px] text-[#59626D]">
                    Test RFID roll auto-detection & 203 DPI raster jobs offline
                  </div>
                </div>
              </div>
              <span className="text-xs font-medium text-[#D84A1B] shrink-0">
                Use Demo
              </span>
            </button>

            <div className="pt-1 text-[11px] text-[#59626D] leading-relaxed space-y-1">
              <div className="font-semibold text-[#111315]">
                Android / Samsung pairing tips:
              </div>
              <p>1. Use Google Chrome (not Samsung Internet or an in-app browser).</p>
              <p>2. Force-close the Katasymbol app so it releases the Bluetooth lock.</p>
              <p>3. Allow <strong>Nearby devices</strong> (and <strong>Location</strong> on Android 10/11) for Chrome.</p>
              <p>4. Do not pair inside Android Bluetooth Settings first — tap Pair above.</p>
            </div>
          </div>

          {/* Live BLE/USB Hardware Diagnostics (shown for real connected printers) */}
          {diagnostics && (
            <div className="pt-3 border-t border-[#EBEEF2] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-semibold text-[#111315]">
                    Hardware Protocol Diagnostics
                  </h3>
                  <p className="text-[11px] text-[#59626D] font-mono-tabular">
                    TX {diagnostics.txBytesSent} B · RX {diagnostics.rxPacketCount} pkts
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={onProbeProtocol}
                    className="min-h-[36px] px-2.5 rounded-lg border border-[#CFD5DC] bg-white hover:bg-[#F8F9FA] text-xs font-medium text-[#111315] inline-flex items-center gap-1"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Probe</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const summary = [
                        `Version: ${APP_VERSION_LABEL} (${APP_BUILD_TIME})`,
                        `Device: ${diagnostics.deviceName}`,
                        `Active Mode: ${diagnostics.activeProfileLabel ?? 'unmatched'}`,
                        `Chunk Mode: ${chunkMode}`,
                        `Write UUID: ${diagnostics.selectedWriteUuid ?? 'none'}`,
                        `Notify UUID: ${diagnostics.selectedNotifyUuid ?? 'none'}`,
                        `TX Bytes: ${diagnostics.txBytesSent} | RX Packets: ${diagnostics.rxPacketCount}`,
                        `Chars:`,
                        ...diagnostics.discoveredChars.map(
                          (c) => `  ${c.serviceUuid} / ${c.uuid} [${c.props.join(',')}]`
                        ),
                        `Log:`,
                        ...diagnostics.logs.map((l) => `  [${l.dir}] ${l.label}: ${l.hex}`),
                      ].join('\n');
                      try {
                        await navigator.clipboard.writeText(summary);
                        setCopiedDiag(true);
                        setTimeout(() => setCopiedDiag(false), 1800);
                      } catch {
                        // Ignore clipboard block
                      }
                    }}
                    className="min-h-[36px] px-2.5 rounded-lg bg-[#111315] text-white text-xs font-medium inline-flex items-center gap-1"
                  >
                    {copiedDiag ? (
                      <>
                        <Check className="w-3 h-3 text-[#FF7A4D]" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] font-medium text-[#59626D]">
                  BLE Transfer Mode (for large QR labels):
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {BLE_CHUNK_MODE_OPTIONS.map((opt) => {
                    const active = chunkMode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSelectChunkMode(opt.id)}
                        className={`min-h-[44px] px-2.5 py-1.5 rounded-lg border text-left transition-colors ${
                          active
                            ? 'bg-[#FFF7F4] border-[#D84A1B] text-[#111315]'
                            : 'bg-white border-[#DFE3E8] text-[#59626D] hover:bg-[#F8F9FA]'
                        }`}
                      >
                        <div className="text-[11px] font-semibold text-[#111315] leading-tight">
                          {opt.label}
                        </div>
                        <div className="text-[10px] leading-tight truncate">
                          {opt.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-[#F4F5F6] border border-[#DFE3E8] text-[10px] font-mono-tabular text-[#111315] space-y-1 max-h-48 overflow-y-auto break-all">
                <div>
                  Mode:{' '}
                  <span className={diagnostics.activeProfileLabel ? 'text-[#157347] font-semibold' : 'text-[#9E310E]'}>
                    {diagnostics.activeProfileLabel ?? 'unmatched'}
                  </span>
                  <span className="text-[#59626D]"> · {APP_VERSION_LABEL}</span>
                </div>
                <div>Write: {diagnostics.selectedWriteUuid ?? 'none'}</div>
                <div>Notify: {diagnostics.selectedNotifyUuid ?? 'none'}</div>
                {diagnostics.discoveredChars.map((c, idx) => (
                  <div key={`${c.uuid}-${idx}`} className="text-[#59626D]">
                    {c.serviceUuid.slice(0, 8)} → {c.uuid.slice(0, 8)} [{c.props.join(',')}]
                  </div>
                ))}
                {diagnostics.logs.length > 0 && (
                  <div className="pt-1 mt-1 border-t border-[#DFE3E8] space-y-0.5">
                    {diagnostics.logs.slice(-14).map((entry, idx) => (
                      <div key={idx}>
                        <span
                          className={
                            entry.dir === 'RX'
                              ? 'text-[#157347] font-semibold'
                              : entry.dir === 'TX'
                                ? 'text-[#D84A1B] font-semibold'
                                : 'text-[#59626D]'
                          }
                        >
                          [{entry.dir}]
                        </span>{' '}
                        {entry.label}: {entry.hex}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Auto-detected RFID Roll info */}
          <div className="pt-3 border-t border-[#EBEEF2] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-semibold text-[#111315]">
                  Loaded Label Roll (RFID Auto-Detected)
                </h3>
                <p className="text-[11px] text-[#59626D] font-mono-tabular">
                  {activeRoll.name} · {activeRoll.mediaType} · {activeRoll.rfidTag}
                </p>
              </div>
              {isConnected && (
                <button
                  type="button"
                  onClick={onRefreshRoll}
                  className="min-h-[38px] px-2.5 rounded-lg border border-[#CFD5DC] bg-white hover:bg-[#F8F9FA] text-xs font-medium text-[#111315] inline-flex items-center gap-1.5 shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Re-read</span>
                </button>
              )}
            </div>

            <div>
              <div className="text-[11px] text-[#59626D] mb-2">
                {printer.transport === 'virtual' || !isConnected
                  ? 'Simulate swapping an official SUPVAN RFID cassette:'
                  : 'Override active roll profile manually if using non-RFID stock:'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {T50M_ROLL_CATALOG.map((roll) => {
                  const selected = roll.id === activeRoll.id;
                  return (
                    <button
                      key={roll.id}
                      type="button"
                      onClick={() => onSelectVirtualRoll(roll)}
                      className={`min-h-[56px] p-2.5 rounded-xl border text-left transition-colors ${
                        selected
                          ? 'bg-[#FFF7F4] border-[#D84A1B]'
                          : 'bg-white border-[#DFE3E8] hover:bg-[#F8F9FA]'
                      }`}
                    >
                      <div className="text-xs font-semibold text-[#111315]">
                        {roll.name}
                      </div>
                      <div className="text-[11px] text-[#59626D] font-mono-tabular truncate">
                        {roll.mediaType} · {roll.shape}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

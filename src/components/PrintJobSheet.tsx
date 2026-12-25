import {
  AlertTriangle,
  CheckCircle2,
  Minus,
  Plus,
  Printer,
  X,
} from 'lucide-react';
import { useMemo } from 'react';
import { rasterizeLabelToBitmap } from '../services/rasterizer';
import { estimateT5080CompressedBytes } from '../services/supvanProtocol';
import {
  LabelBlock,
  LabelRollSpec,
  PrintDensity,
  PrintJobProgress,
  PrintJobSettings,
  PrintSpeed,
  PrinterDeviceState,
} from '../types/label';

interface PrintJobSheetProps {
  open: boolean;
  printer: PrinterDeviceState;
  roll: LabelRollSpec;
  blocks: LabelBlock[];
  settings: PrintJobSettings;
  progress: PrintJobProgress;
  onUpdateSettings: (next: PrintJobSettings) => void;
  onStartPrint: () => void;
  onConnectVirtualAndPrint: () => void;
  onOpenConnection: () => void;
  onClose: () => void;
}

export function PrintJobSheet({
  open,
  printer,
  roll,
  blocks,
  settings,
  progress,
  onUpdateSettings,
  onStartPrint,
  onConnectVirtualAndPrint,
  onOpenConnection,
  onClose,
}: PrintJobSheetProps) {
  const raster = useMemo(() => {
    if (!open) return null;
    return rasterizeLabelToBitmap(blocks, roll, settings);
  }, [open, blocks, roll, settings]);

  const compressedBytes = useMemo(() => {
    if (!raster) return 0;
    return estimateT5080CompressedBytes(
      raster.pixelGrid,
      raster.widthDots,
      raster.heightDots,
      settings
    );
  }, [raster, settings]);

  if (!open) return null;

  const isConnected = printer.status === 'connected' || printer.status === 'printing';
  const densities: Array<{ id: PrintDensity; label: string }> = [
    { id: 'light', label: 'Light' },
    { id: 'medium', label: 'Medium' },
    { id: 'dark', label: 'Dark' },
  ];
  const speeds: Array<{ id: PrintSpeed; label: string }> = [
    { id: 'slow', label: 'Slow' },
    { id: 'normal', label: 'Normal' },
    { id: 'fast', label: 'Fast' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Print Job Controls"
    >
      <div className="w-full sm:max-w-lg max-h-[90vh] bg-white rounded-t-3xl sm:rounded-2xl border border-[#DFE3E8] flex flex-col overflow-hidden shadow-xl">
        <div className="sm:hidden pt-3 pb-1 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-[#CFD5DC]" />
        </div>

        <div className="px-4 py-3 border-b border-[#EBEEF2] flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-semibold text-[#111315]">
              Print Job Settings
            </h2>
            <p className="text-xs text-[#59626D] font-mono-tabular">
              {roll.name} · {roll.mediaType}
            </p>
          </div>
          <button
            type="button"
            disabled={progress.active}
            onClick={onClose}
            aria-label="Close print settings"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#59626D] hover:text-[#111315] hover:bg-[#F4F5F6] disabled:opacity-40"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {/* Copies stepper */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-semibold text-[#111315]">Copies</div>
              <div className="text-xs text-[#59626D]">
                Labels to print in sequence (1–99)
              </div>
            </div>
            <div className="flex items-center gap-1 bg-[#F4F5F6] border border-[#DFE3E8] rounded-xl p-1">
              <button
                type="button"
                disabled={progress.active || settings.copies <= 1}
                onClick={() =>
                  onUpdateSettings({
                    ...settings,
                    copies: Math.max(1, settings.copies - 1),
                  })
                }
                aria-label="Decrease copies"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg bg-white border border-[#DFE3E8] text-[#111315] disabled:opacity-40"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="w-11 text-center font-mono-tabular text-base font-bold text-[#111315]">
                {settings.copies}
              </span>
              <button
                type="button"
                disabled={progress.active || settings.copies >= 99}
                onClick={() =>
                  onUpdateSettings({
                    ...settings,
                    copies: Math.min(99, settings.copies + 1),
                  })
                }
                aria-label="Increase copies"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg bg-white border border-[#DFE3E8] text-[#111315] disabled:opacity-40"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Density / Darkness */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-medium text-[#59626D]">
                Print Darkness / Density
              </span>
              <span className="text-[11px] text-[#59626D]">
                Dark recommended for dense QR codes
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1 p-1 bg-[#F4F5F6] rounded-xl border border-[#DFE3E8]">
              {densities.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  disabled={progress.active}
                  onClick={() =>
                    onUpdateSettings({ ...settings, density: d.id })
                  }
                  className={`min-h-[42px] rounded-lg text-xs font-medium transition-colors ${
                    settings.density === d.id
                      ? 'bg-white text-[#111315] shadow-xs border border-[#DFE3E8]'
                      : 'text-[#59626D] hover:text-[#111315]'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          {/* Print Speed */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-medium text-[#59626D]">
                Print Speed
              </span>
              <span className="text-[11px] text-[#59626D]">
                Slow improves edge crispness
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1 p-1 bg-[#F4F5F6] rounded-xl border border-[#DFE3E8]">
              {speeds.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  disabled={progress.active}
                  onClick={() =>
                    onUpdateSettings({ ...settings, speed: s.id })
                  }
                  className={`min-h-[42px] rounded-lg text-xs font-medium transition-colors ${
                    settings.speed === s.id
                      ? 'bg-white text-[#111315] shadow-xs border border-[#DFE3E8]'
                      : 'text-[#59626D] hover:text-[#111315]'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {/* Invert light/dark toggle */}
          <div className="flex items-center justify-between gap-4 py-2 border-y border-[#EBEEF2]">
            <div>
              <div className="text-sm font-semibold text-[#111315]">
                Invert Light / Dark Output
              </div>
              <div className="text-xs text-[#59626D]">
                Prints white elements on solid thermal ink background
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.invert}
              disabled={progress.active}
              onClick={() =>
                onUpdateSettings({ ...settings, invert: !settings.invert })
              }
              className={`relative w-12 h-7 rounded-full transition-colors shrink-0 ${
                settings.invert ? 'bg-[#D84A1B]' : 'bg-[#CFD5DC]'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                  settings.invert ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* 203 DPI Thermal Printhead Raster Verification */}
          {raster && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-[#59626D] font-mono-tabular">
                <span>203 DPI Printhead Output</span>
                <span>
                  {raster.widthDots}×{raster.heightDots} px · {compressedBytes} B LZMA
                </span>
              </div>
              <div className="stage-grid p-3 rounded-xl border border-[#DFE3E8] flex justify-center">
                {raster.previewDataUrl && (
                  <img
                    src={raster.previewDataUrl}
                    alt="203 DPI monochrome thermal print preview"
                    className="max-h-36 w-auto border border-[#B8C0C8] shadow-xs bg-white"
                    style={{
                      borderRadius: roll.shape === 'round' ? '9999px' : '4px',
                    }}
                  />
                )}
              </div>
              {raster.overflowed && (
                <div className="p-2.5 rounded-xl bg-[#FFF5F0] border border-[#F7CFC1] flex items-center gap-2 text-xs text-[#9E310E]">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-[#D84A1B]" />
                  <span>
                    Content exceeds printable height ({raster.contentHeightMm} /{' '}
                    {roll.printableHeightMm} mm) and may clip at the bottom.
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Print progress / status */}
          {(progress.active || progress.phase === 'complete' || progress.phase === 'failed') && (
            <div
              className={`p-3.5 rounded-xl border text-xs space-y-2 ${
                progress.phase === 'failed'
                  ? 'bg-[#FFF5F0] border-[#F7CFC1] text-[#9E310E]'
                  : progress.phase === 'complete'
                    ? 'bg-[#EEF8F2] border-[#BBE2CA] text-[#155736]'
                    : 'bg-[#F4F5F6] border-[#DFE3E8] text-[#111315]'
              }`}
            >
              <div className="flex items-center justify-between font-medium">
                <span className="inline-flex items-center gap-1.5">
                  {progress.phase === 'complete' && (
                    <CheckCircle2 className="w-4 h-4 text-[#157347]" />
                  )}
                  {progress.message}
                </span>
                {progress.totalCopies > 0 && (
                  <span className="font-mono-tabular">
                    {progress.currentCopy}/{progress.totalCopies}
                  </span>
                )}
              </div>
              {progress.active && (
                <div className="w-full h-1.5 rounded-full bg-[#DFE3E8] overflow-hidden">
                  <div
                    className="h-full bg-[#D84A1B] transition-all duration-150"
                    style={{
                      width: `${Math.max(
                        12,
                        Math.round(
                          (progress.currentCopy / Math.max(1, progress.totalCopies)) *
                            100
                        )
                      )}%`,
                    }}
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sticky action footer */}
        <div className="p-4 border-t border-[#EBEEF2] bg-white pb-safe space-y-2">
          {blocks.length === 0 ? (
            <button
              type="button"
              disabled
              className="w-full min-h-[48px] rounded-xl bg-[#DFE3E8] text-[#59626D] text-sm font-semibold"
            >
              Add an element before printing
            </button>
          ) : isConnected ? (
            <button
              type="button"
              disabled={progress.active}
              onClick={onStartPrint}
              className="w-full min-h-[48px] rounded-xl bg-[#111315] hover:bg-[#23272B] active:scale-[0.99] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-all disabled:opacity-50"
            >
              <Printer className="w-4 h-4 text-[#FF7A4D]" />
              <span>
                {progress.active
                  ? `Printing ${progress.currentCopy} of ${progress.totalCopies}...`
                  : `Print ${settings.copies} ${settings.copies === 1 ? 'Copy' : 'Copies'}`}
              </span>
            </button>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onOpenConnection}
                className="min-h-[48px] px-4 rounded-xl bg-[#111315] hover:bg-[#23272B] text-white text-sm font-semibold flex items-center justify-center gap-2"
              >
                <span>Connect Bluetooth / USB</span>
              </button>
              <button
                type="button"
                onClick={onConnectVirtualAndPrint}
                className="min-h-[48px] px-4 rounded-xl border border-[#CFD5DC] bg-[#F4F5F6] hover:bg-[#EAECEF] text-[#111315] text-sm font-semibold flex items-center justify-center gap-2"
              >
                <span>Test Print on Demo Unit</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

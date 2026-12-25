import { Printer, SlidersHorizontal } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ElementInspector } from './components/ElementInspector';
import { ElementStack } from './components/ElementStack';
import { IconPickerSheet } from './components/IconPickerSheet';
import { LiveLabelPreview } from './components/LiveLabelPreview';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PhoneQrSheet } from './components/PhoneQrSheet';
import { PrinterConnectionSheet } from './components/PrinterConnectionSheet';
import { PrintJobSheet } from './components/PrintJobSheet';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SavedLabelsSheet } from './components/SavedLabelsSheet';
import { TopBar } from './components/TopBar';
import { DEFAULT_ROLL_SPEC } from './data/rolls';
import {
  APP_BUILD_TIME,
  APP_VERSION_LABEL,
  forceCheckForAppUpdate,
} from './version';
import {
  SavedLabelRecord,
  clearRecentLabels,
  deleteRecentLabel,
  deleteSavedLabel,
  loadActiveDraft,
  loadRecentLabels,
  loadSavedLabels,
  recordRecentLabel,
  saveActiveDraft,
  saveLabelRecord,
} from './services/labelStorage';
import { rasterizeLabelToBitmap } from './services/rasterizer';
import {
  BleDiagnostics,
  ConnectedPrinterSession,
  connectBlePrinter,
  connectHidPrinter,
  connectUsbPrinter,
  connectVirtualPrinter,
} from './services/supvanProtocol';
import {
  IconBlock,
  LabelBlock,
  LabelRollSpec,
  PrintJobProgress,
  PrintJobSettings,
  PrinterDeviceState,
  PrinterTransportMode,
  QrBlock,
  TextBlock,
} from './types/label';

function createInitialBlocks(): LabelBlock[] {
  return [
    {
      id: 'blk-icon-1',
      type: 'icon',
      iconId: 'server-rack',
      sizeMm: 6,
      align: 'center',
    },
    {
      id: 'blk-text-1',
      type: 'text',
      text: 'CORE SWITCH · RACK B4',
      fontStyle: 'readable',
      weight: 'bold',
      sizePt: 9,
      align: 'center',
    },
    {
      id: 'blk-qr-1',
      type: 'qr',
      mode: 'fields',
      fields: [
        { id: 'f-1', label: 'ITEM', value: 'NetSwitch 24P' },
        { id: 'f-2', label: 'BATCH', value: 'B-2026-04' },
        { id: 'f-3', label: 'SERIAL', value: 'SN-88412' },
      ],
      vcard: {
        fullName: 'Alex Mercer',
        organization: 'Field Operations',
        title: 'Lead Technician',
        phone: '+1 555 014 8820',
        email: 'ops@example.com',
        website: 'https://example.com',
      },
      wifi: {
        ssid: 'Workshop-5G',
        password: 'label-setup-key',
        security: 'WPA',
        hidden: false,
      },
      plainText: 'ASSET-B4-88412',
      ecc: 'M',
      sizeMm: 12,
      align: 'center',
    },
  ];
}

const INITIAL_PRINTER_STATE: PrinterDeviceState = {
  status: 'disconnected',
  transport: null,
  deviceName: null,
  firmwareVersion: null,
  batteryPercent: null,
  coverClosed: true,
  errorMessage: null,
  lastHeartbeatAt: null,
};

const INITIAL_PRINT_SETTINGS: PrintJobSettings = {
  copies: 1,
  density: 'medium',
  speed: 'normal',
  invert: false,
};

const INITIAL_PROGRESS: PrintJobProgress = {
  active: false,
  currentCopy: 0,
  totalCopies: 0,
  phase: 'rasterizing',
  message: '',
};

export default function App() {
  const initialDraft = useMemo(() => loadActiveDraft(), []);

  const [blocks, setBlocks] = useState<LabelBlock[]>(() =>
    initialDraft && initialDraft.blocks.length > 0
      ? initialDraft.blocks
      : createInitialBlocks()
  );
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(() => {
    const startBlocks =
      initialDraft && initialDraft.blocks.length > 0
        ? initialDraft.blocks
        : createInitialBlocks();
    return startBlocks[1]?.id ?? startBlocks[0]?.id ?? null;
  });
  const [activeRoll, setActiveRoll] = useState<LabelRollSpec>(
    () => initialDraft?.roll ?? DEFAULT_ROLL_SPEC
  );
  const [printer, setPrinter] = useState<PrinterDeviceState>(INITIAL_PRINTER_STATE);
  const [printSettings, setPrintSettings] = useState<PrintJobSettings>(
    () => initialDraft?.printSettings ?? INITIAL_PRINT_SETTINGS
  );
  const [printProgress, setPrintProgress] = useState<PrintJobProgress>(INITIAL_PROGRESS);

  const [savedLabels, setSavedLabels] = useState<SavedLabelRecord[]>(() =>
    loadSavedLabels()
  );
  const [recentLabels, setRecentLabels] = useState<SavedLabelRecord[]>(() =>
    loadRecentLabels()
  );

  const [connectionSheetOpen, setConnectionSheetOpen] = useState(false);
  const [printSheetOpen, setPrintSheetOpen] = useState(false);
  const [savedSheetOpen, setSavedSheetOpen] = useState(false);
  const [phoneQrOpen, setPhoneQrOpen] = useState(false);
  const [iconPickerTargetId, setIconPickerTargetId] = useState<string | null>(null);
  const [diagnostics, setDiagnostics] = useState<BleDiagnostics | null>(null);

  const sessionRef = useRef<ConnectedPrinterSession | null>(null);

  useEffect(() => {
    return () => {
      sessionRef.current?.disconnect().catch(() => {});
    };
  }, []);

  // Automatically persist current editor draft to device localStorage (debounced)
  useEffect(() => {
    const timer = setTimeout(() => {
      saveActiveDraft(blocks, activeRoll, printSettings);
    }, 250);
    return () => clearTimeout(timer);
  }, [blocks, activeRoll, printSettings]);

  const selectedBlock = useMemo(
    () => blocks.find((b) => b.id === selectedBlockId) ?? null,
    [blocks, selectedBlockId]
  );

  const handleDisconnect = useCallback(async () => {
    try {
      await sessionRef.current?.disconnect();
    } catch {
      // Ignore disconnect transport errors
    }
    sessionRef.current = null;
    setDiagnostics(null);
    setPrinter(INITIAL_PRINTER_STATE);
  }, []);

  const handleConnect = useCallback(
    async (
      mode: PrinterTransportMode,
      options?: { acceptAllDevices?: boolean }
    ) => {
      if (sessionRef.current) {
        try {
          await sessionRef.current.disconnect();
        } catch {
          // Ignore prior session teardown error
        }
        sessionRef.current = null;
      }

      setPrinter({
        ...INITIAL_PRINTER_STATE,
        status: 'connecting',
        transport: mode,
      });

      try {
        const session =
          mode === 'ble'
            ? await connectBlePrinter(options)
            : mode === 'hid'
              ? await connectHidPrinter()
              : mode === 'usb'
                ? await connectUsbPrinter()
                : await connectVirtualPrinter(activeRoll);

        sessionRef.current = session;
        setActiveRoll(session.detectedRoll);
        setDiagnostics(session.getDiagnostics());
        setPrinter({
          status: 'connected',
          transport: session.transport,
          deviceName: session.deviceName,
          firmwareVersion: session.firmwareVersion,
          batteryPercent: session.batteryPercent,
          coverClosed: session.coverClosed,
          errorMessage: null,
          lastHeartbeatAt: Date.now(),
        });
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Unable to connect to the T50M Pro printer.';
        setPrinter({
          ...INITIAL_PRINTER_STATE,
          status: 'error',
          transport: mode,
          errorMessage: message,
        });
      }
    },
    [activeRoll]
  );

  const handleRefreshRoll = useCallback(async () => {
    if (!sessionRef.current) return;
    try {
      const detected = await sessionRef.current.readMaterialRoll();
      setActiveRoll(detected);
      setDiagnostics(sessionRef.current.getDiagnostics());
    } catch {
      // Keep current roll on transient read failure
    }
  }, []);

  const handleProbeProtocol = useCallback(async () => {
    if (!sessionRef.current) return;
    const updated = await sessionRef.current.probeProtocol();
    setDiagnostics(updated);
  }, []);

  const handleSelectRoll = useCallback((roll: LabelRollSpec) => {
    setActiveRoll(roll);
  }, []);

  const handleSaveCurrentLabel = useCallback(
    (name: string) => {
      if (blocks.length === 0) return;
      const next = saveLabelRecord(name, blocks, activeRoll, printSettings);
      setSavedLabels(next);
    },
    [activeRoll, blocks, printSettings]
  );

  const handlePromoteRecentLabel = useCallback((record: SavedLabelRecord) => {
    const next = saveLabelRecord(
      record.name,
      record.blocks,
      record.roll,
      record.printSettings
    );
    setSavedLabels(next);
  }, []);

  const handleLoadLabel = useCallback((record: SavedLabelRecord) => {
    const clonedBlocks = structuredClone(record.blocks);
    setBlocks(clonedBlocks);
    setActiveRoll(structuredClone(record.roll));
    setPrintSettings(structuredClone(record.printSettings));
    setSelectedBlockId(clonedBlocks[0]?.id ?? null);
  }, []);

  const handleDeleteSavedLabel = useCallback((id: string) => {
    setSavedLabels(deleteSavedLabel(id));
  }, []);

  const handleDeleteRecentLabel = useCallback((id: string) => {
    setRecentLabels(deleteRecentLabel(id));
  }, []);

  const handleClearRecentLabels = useCallback(() => {
    setRecentLabels(clearRecentLabels());
  }, []);

  const handleAddText = useCallback(() => {
    const id = `blk-text-${Date.now()}`;
    const next: TextBlock = {
      id,
      type: 'text',
      text: 'NEW LABEL LINE',
      fontStyle: 'readable',
      weight: 'bold',
      sizePt: 10,
      align: 'center',
    };
    setBlocks((prev) => [...prev, next]);
    setSelectedBlockId(id);
  }, []);

  const handleAddQr = useCallback(() => {
    const id = `blk-qr-${Date.now()}`;
    const defaultSize = Math.max(
      10,
      Math.min(16, Math.floor(activeRoll.printableWidthMm * 0.55))
    );
    const next: QrBlock = {
      id,
      type: 'qr',
      mode: 'fields',
      fields: [
        { id: `f-${Date.now()}-1`, label: 'ITEM', value: 'Module A1' },
        { id: `f-${Date.now()}-2`, label: 'SERIAL', value: 'SN-10024' },
      ],
      vcard: {
        fullName: '',
        organization: '',
        title: '',
        phone: '',
        email: '',
        website: '',
      },
      wifi: {
        ssid: '',
        password: '',
        security: 'WPA',
        hidden: false,
      },
      plainText: '',
      ecc: 'M',
      sizeMm: defaultSize,
      align: 'center',
    };
    setBlocks((prev) => [...prev, next]);
    setSelectedBlockId(id);
  }, [activeRoll.printableWidthMm]);

  const handleAddIcon = useCallback(() => {
    const id = `blk-icon-${Date.now()}`;
    const next: IconBlock = {
      id,
      type: 'icon',
      iconId: 'box-package',
      sizeMm: Math.min(8, Math.floor(activeRoll.printableWidthMm * 0.4)),
      align: 'center',
    };
    setBlocks((prev) => [...prev, next]);
    setSelectedBlockId(id);
    setIconPickerTargetId(id);
  }, [activeRoll.printableWidthMm]);

  const handleMoveBlock = useCallback((id: string, direction: 'up' | 'down') => {
    setBlocks((prev) => {
      const idx = prev.findIndex((b) => b.id === id);
      if (idx === -1) return prev;
      const target = direction === 'up' ? idx - 1 : idx + 1;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
  }, []);

  const handleDuplicateBlock = useCallback((id: string) => {
    setBlocks((prev) => {
      const idx = prev.findIndex((b) => b.id === id);
      if (idx === -1) return prev;
      const clone: LabelBlock = structuredClone(prev[idx]);
      clone.id = `blk-${clone.type}-${Date.now()}`;
      const next = [...prev];
      next.splice(idx + 1, 0, clone);
      setSelectedBlockId(clone.id);
      return next;
    });
  }, []);

  const handleDeleteBlock = useCallback((id: string) => {
    setBlocks((prev) => {
      const next = prev.filter((b) => b.id !== id);
      setSelectedBlockId((curr) => (curr === id ? next[0]?.id ?? null : curr));
      return next;
    });
  }, []);

  const handleUpdateBlock = useCallback((updated: LabelBlock) => {
    setBlocks((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
  }, []);

  const runPrintJob = useCallback(
    async (session: ConnectedPrinterSession) => {
      const total = Math.max(1, Math.min(99, printSettings.copies));

      setPrinter((prev) => ({ ...prev, status: 'printing' }));
      setPrintProgress({
        active: true,
        currentCopy: 0,
        totalCopies: total,
        phase: 'rasterizing',
        message: 'Rasterizing 203 DPI thermal bitmap...',
      });

      try {
        const raster = rasterizeLabelToBitmap(blocks, activeRoll, printSettings);

        setPrintProgress({
          active: true,
          currentCopy: 0,
          totalCopies: total,
          phase: 'compressing',
          message: 'Encoding T5080 LZMA buffers...',
        });

        const result = await session.printLabel({
          pixelGrid: raster.pixelGrid,
          widthDots: raster.widthDots,
          heightDots: raster.heightDots,
          settings: printSettings,
          onStatus: (message, currentCopy, totalCopies) => {
            setPrintProgress({
              active: true,
              currentCopy,
              totalCopies,
              phase: 'streaming',
              message,
            });
          },
        });

        const afterDiag = session.getDiagnostics();
        setDiagnostics(afterDiag);

        if (session.transport !== 'virtual' && result.rxDelta === 0) {
          setPrintProgress({
            active: false,
            currentCopy: total,
            totalCopies: total,
            phase: 'failed',
            message: `Sent ${result.bytesSent} bytes to ${session.deviceName}, but the printer returned no acknowledgment. Open Printer & RFID Roll to copy Diagnostics.`,
          });
        } else {
          setRecentLabels(recordRecentLabel(blocks, activeRoll, printSettings));
          setPrintProgress({
            active: false,
            currentCopy: total,
            totalCopies: total,
            phase: 'complete',
            message: result.statusMessage,
          });
        }
        setPrinter((prev) => ({ ...prev, status: 'connected' }));
      } catch (err) {
        setDiagnostics(session.getDiagnostics());
        const msg =
          err instanceof Error
            ? err.message
            : 'Print transmission failed. Check printer power and retry.';
        setPrintProgress({
          active: false,
          currentCopy: 0,
          totalCopies: total,
          phase: 'failed',
          message: msg,
        });
        setPrinter((prev) => ({ ...prev, status: 'connected' }));
      }
    },
    [activeRoll, blocks, printSettings]
  );

  const handleStartPrint = useCallback(async () => {
    if (!sessionRef.current || blocks.length === 0) return;
    await runPrintJob(sessionRef.current);
  }, [blocks.length, runPrintJob]);

  const handleConnectVirtualAndPrint = useCallback(async () => {
    if (blocks.length === 0) return;
    const session = await connectVirtualPrinter(activeRoll);
    sessionRef.current = session;
    setPrinter({
      status: 'connected',
      transport: session.transport,
      deviceName: session.deviceName,
      firmwareVersion: session.firmwareVersion,
      batteryPercent: session.batteryPercent,
      coverClosed: session.coverClosed,
      errorMessage: null,
      lastHeartbeatAt: Date.now(),
    });
    await runPrintJob(session);
  }, [activeRoll, blocks.length, runPrintJob]);

  const iconBeingPicked = useMemo(() => {
    if (!iconPickerTargetId) return null;
    const found = blocks.find((b) => b.id === iconPickerTargetId);
    return found?.type === 'icon' ? found.iconId : null;
  }, [blocks, iconPickerTargetId]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F5F6] text-[#111315]">
      <TopBar
        printer={printer}
        activeRoll={activeRoll}
        savedCount={savedLabels.length}
        onOpenSaved={() => setSavedSheetOpen(true)}
        onOpenConnection={() => setConnectionSheetOpen(true)}
        onOpenPhoneQr={() => setPhoneQrOpen(true)}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 pt-4 pb-24 lg:pb-8">
        <PWAInstallButton variant="banner" className="mb-4" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left column: Live thermal preview & ordered stack */}
          <div className="lg:col-span-6 space-y-4">
            <LiveLabelPreview
              roll={activeRoll}
              blocks={blocks}
              selectedBlockId={selectedBlockId}
              printSettings={printSettings}
              onSelectBlock={(id) => setSelectedBlockId(id)}
              onSaveQuick={() => setSavedSheetOpen(true)}
              onResetBlank={() => {
                const fresh = createInitialBlocks();
                setBlocks(fresh);
                setSelectedBlockId(fresh[1]?.id ?? fresh[0]?.id ?? null);
              }}
            />

            <ElementStack
              blocks={blocks}
              selectedBlockId={selectedBlockId}
              onSelectBlock={(id) => setSelectedBlockId(id)}
              onAddText={handleAddText}
              onAddQr={handleAddQr}
              onAddIcon={handleAddIcon}
              onMoveBlock={handleMoveBlock}
              onDuplicateBlock={handleDuplicateBlock}
              onDeleteBlock={handleDeleteBlock}
            />
          </div>

          {/* Right column: Active element inspector & desktop print trigger */}
          <div className="lg:col-span-6 space-y-4">
            <ElementInspector
              block={selectedBlock}
              roll={activeRoll}
              onUpdateBlock={handleUpdateBlock}
              onOpenIconPicker={() => {
                if (selectedBlock?.type === 'icon') {
                  setIconPickerTargetId(selectedBlock.id);
                }
              }}
            />

            {/* Desktop inline Print Job launcher card */}
            <section className="hidden lg:flex bg-white border border-[#DFE3E8] rounded-2xl p-4 items-center justify-between gap-4">
              <div>
                <div className="font-display text-sm font-semibold text-[#111315]">
                  Ready to Print
                </div>
                <div className="text-xs text-[#59626D] font-mono-tabular">
                  {printSettings.copies} {printSettings.copies === 1 ? 'copy' : 'copies'} · {printSettings.density} density · {printSettings.speed} speed
                  {printSettings.invert ? ' · inverted' : ''}
                </div>
              </div>

              <button
                type="button"
                disabled={blocks.length === 0}
                onClick={() => {
                  setPrintProgress(INITIAL_PROGRESS);
                  setPrintSheetOpen(true);
                }}
                className="min-h-[44px] px-5 rounded-xl bg-[#111315] hover:bg-[#23272B] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors disabled:opacity-40 whitespace-nowrap"
              >
                <Printer className="w-4 h-4 text-[#FF7A4D]" />
                <span>Print Controls</span>
              </button>
            </section>
          </div>
        </div>

        <footer className="mt-6 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] font-mono-tabular text-[#6B7480]">
          <span>
            {APP_VERSION_LABEL} · built {APP_BUILD_TIME}
          </span>
          <button
            type="button"
            onClick={() => {
              void forceCheckForAppUpdate();
            }}
            className="underline underline-offset-2 hover:text-[#111315] transition-colors"
          >
            Check update
          </button>
        </footer>
      </main>

      {/* Mobile thumb-zone bottom bar (compact <= 64px to stay well under 15% sticky height cap) */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#DFE3E8] px-4 py-2 pb-safe">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setPrintProgress(INITIAL_PROGRESS);
              setPrintSheetOpen(true);
            }}
            className="min-h-[44px] px-2.5 rounded-xl bg-[#F4F5F6] border border-[#DFE3E8] text-xs font-mono-tabular text-[#111315] inline-flex items-center gap-1.5 shrink-0"
            aria-label="Open print speed and density options"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#59626D]" />
            <span>
              {printSettings.copies}× · {printSettings.density}
            </span>
          </button>

          <button
            type="button"
            disabled={blocks.length === 0}
            onClick={() => {
              setPrintProgress(INITIAL_PROGRESS);
              setPrintSheetOpen(true);
            }}
            className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#111315] hover:bg-[#23272B] active:scale-[0.99] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-all disabled:opacity-40"
          >
            <Printer className="w-4 h-4 text-[#FF7A4D]" />
            <span>Print Label</span>
          </button>
        </div>
      </div>

      {/* Bottom Sheets / Modals */}
      <PrinterConnectionSheet
        open={connectionSheetOpen}
        printer={printer}
        activeRoll={activeRoll}
        diagnostics={diagnostics}
        onConnect={handleConnect}
        onDisconnect={handleDisconnect}
        onRefreshRoll={handleRefreshRoll}
        onProbeProtocol={handleProbeProtocol}
        onSelectVirtualRoll={handleSelectRoll}
        onClose={() => setConnectionSheetOpen(false)}
      />

      <IconPickerSheet
        open={iconPickerTargetId !== null}
        selectedIconId={iconBeingPicked}
        onSelectIcon={(iconId) => {
          if (!iconPickerTargetId) return;
          setBlocks((prev) =>
            prev.map((b) =>
              b.id === iconPickerTargetId && b.type === 'icon'
                ? { ...b, iconId }
                : b
            )
          );
        }}
        onClose={() => setIconPickerTargetId(null)}
      />

      <PrintJobSheet
        open={printSheetOpen}
        printer={printer}
        roll={activeRoll}
        blocks={blocks}
        settings={printSettings}
        progress={printProgress}
        onUpdateSettings={setPrintSettings}
        onStartPrint={handleStartPrint}
        onConnectVirtualAndPrint={handleConnectVirtualAndPrint}
        onOpenConnection={() => {
          setPrintSheetOpen(false);
          setConnectionSheetOpen(true);
        }}
        onClose={() => setPrintSheetOpen(false)}
      />

      <SavedLabelsSheet
        open={savedSheetOpen}
        savedLabels={savedLabels}
        recentLabels={recentLabels}
        currentBlocks={blocks}
        currentRoll={activeRoll}
        onSaveCurrent={handleSaveCurrentLabel}
        onPromoteRecent={handlePromoteRecentLabel}
        onLoadLabel={handleLoadLabel}
        onDeleteSaved={handleDeleteSavedLabel}
        onDeleteRecent={handleDeleteRecentLabel}
        onClearRecent={handleClearRecentLabels}
        onClose={() => setSavedSheetOpen(false)}
      />

      <PhoneQrSheet
        open={phoneQrOpen}
        onClose={() => setPhoneQrOpen(false)}
      />

      <OfflineIndicator />
    </div>
  );
}

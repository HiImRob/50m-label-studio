import { AlertTriangle, BookmarkPlus, RotateCcw } from 'lucide-react';
import { useMemo } from 'react';
import { getIconById } from '../data/icons';
import { buildQrPayloadString, generateQrMatrix } from '../services/qrPayload';
import { estimateStackHeightMm } from '../services/rasterizer';
import {
  LabelBlock,
  LabelRollSpec,
  PrintJobSettings,
  QrBlock,
} from '../types/label';
import { FlatIconSvg } from './FlatIconSvg';

interface LiveLabelPreviewProps {
  roll: LabelRollSpec;
  blocks: LabelBlock[];
  selectedBlockId: string | null;
  printSettings: PrintJobSettings;
  onSelectBlock: (id: string) => void;
  onResetBlank?: () => void;
  onSaveQuick?: () => void;
}

function QrBlockSvg({
  block,
  maxMm,
  pxPerMm,
  inkColor,
  bgColor,
}: {
  block: QrBlock;
  maxMm: number;
  pxPerMm: number;
  inkColor: string;
  bgColor: string;
}) {
  const payload = buildQrPayloadString(block);
  const qr = useMemo(
    () => generateQrMatrix(payload, block.ecc),
    [payload, block.ecc]
  );

  const sizePx = Math.round(Math.min(block.sizeMm, maxMm) * pxPerMm);

  return (
    <svg
      width={sizePx}
      height={sizePx}
      viewBox={`0 0 ${qr.size} ${qr.size}`}
      shapeRendering="crispEdges"
      className="shrink-0 block"
      role="img"
      aria-label={`QR code (${block.mode})`}
    >
      <rect width={qr.size} height={qr.size} fill={bgColor} />
      {qr.modules.map((row, r) =>
        row.map((cell, c) =>
          cell ? (
            <rect
              key={`${r}-${c}`}
              x={c}
              y={r}
              width={1}
              height={1}
              fill={inkColor}
            />
          ) : null
        )
      )}
    </svg>
  );
}

export function LiveLabelPreview({
  roll,
  blocks,
  selectedBlockId,
  printSettings,
  onSelectBlock,
  onResetBlank,
  onSaveQuick,
}: LiveLabelPreviewProps) {
  // Choose a crisp responsive millimeter-to-pixel scale for mobile portrait (max ~280px wide, ~260px tall)
  const pxPerMm = useMemo(() => {
    const maxStageWidthPx = 288;
    const maxStageHeightPx = 252;
    const scaleW = maxStageWidthPx / roll.widthMm;
    const scaleH = maxStageHeightPx / roll.heightMm;
    return Math.min(scaleW, scaleH, 7.2);
  }, [roll.widthMm, roll.heightMm]);

  const labelWidthPx = Math.round(roll.widthMm * pxPerMm);
  const labelHeightPx = Math.round(roll.heightMm * pxPerMm);
  const padX = Math.round(((roll.widthMm - roll.printableWidthMm) / 2) * pxPerMm);
  const padY = Math.round(((roll.heightMm - roll.printableHeightMm) / 2) * pxPerMm);

  const stackMetrics = useMemo(
    () => estimateStackHeightMm(blocks, roll),
    [blocks, roll]
  );

  const inkOpacity =
    printSettings.density === 'light'
      ? 0.72
      : printSettings.density === 'medium'
        ? 0.9
        : 1;

  const inkColor = printSettings.invert ? '#FFFFFF' : '#111315';
  const paperBg = printSettings.invert ? '#111315' : roll.backgroundHex;

  const justifyClass = (align: 'left' | 'center' | 'right') =>
    align === 'center'
      ? 'items-center text-center'
      : align === 'right'
        ? 'items-end text-right'
        : 'items-start text-left';

  return (
    <section
      aria-label="Live Label Preview"
      className="bg-white border border-[#DFE3E8] rounded-2xl overflow-hidden"
    >
      {/* Top unboxed roll spec strip */}
      <div className="px-4 py-2.5 border-b border-[#EBEEF2] flex items-center justify-between gap-2 text-xs text-[#59626D]">
        <div className="flex items-center gap-2 font-mono-tabular truncate">
          <span className="font-semibold text-[#111315]">{roll.name}</span>
          <span aria-hidden="true">·</span>
          <span className="truncate">{roll.mediaType}</span>
        </div>
        <span className="font-mono-tabular shrink-0 text-[#59626D]">
          {stackMetrics.totalMm} / {roll.printableHeightMm} mm
        </span>
      </div>

      {/* Drafting Stage */}
      <div className="stage-grid px-4 py-5 flex flex-col items-center justify-center relative">
        {/* Width dimension bar */}
        <div
          className="mb-1.5 flex items-center justify-between text-[11px] font-mono-tabular text-[#59626D]"
          style={{ width: `${labelWidthPx}px` }}
        >
          <span>0</span>
          <span>{roll.widthMm} mm</span>
        </div>

        {/* Physical Thermal Label Die-Cut Surface */}
        <div
          style={{
            width: `${labelWidthPx}px`,
            height: `${labelHeightPx}px`,
            backgroundColor: paperBg,
            borderRadius:
              roll.shape === 'round'
                ? '9999px'
                : `${Math.round(roll.cornerRadiusMm * pxPerMm)}px`,
            padding: `${padY}px ${padX}px`,
          }}
          className={`relative border shadow-sm transition-colors duration-150 overflow-hidden flex flex-col ${
            printSettings.invert ? 'border-[#111315]' : 'border-[#B8C0C8]'
          }`}
        >
          {/* Printable area subtle dashed guide */}
          <div
            className={`pointer-events-none absolute inset-0 border border-dashed ${
              printSettings.invert ? 'border-white/15' : 'border-black/10'
            }`}
            style={{
              margin: `${padY}px ${padX}px`,
              borderRadius: roll.shape === 'round' ? '9999px' : '2px',
            }}
          />

          {/* Cable wrap fold line if cable tag */}
          {roll.shape === 'cable' && (
            <div
              className={`pointer-events-none absolute left-0 right-0 top-1/2 border-t border-dashed ${
                printSettings.invert ? 'border-white/30' : 'border-black/25'
              }`}
            />
          )}

          {blocks.length === 0 ? (
            <div className="relative z-10 flex-1 flex flex-col items-center justify-center text-center gap-2 px-2">
              <p
                className="text-xs font-medium"
                style={{ color: inkColor, opacity: 0.6 }}
              >
                Empty label canvas
              </p>
              {onResetBlank && (
                <button
                  type="button"
                  onClick={onResetBlank}
                  className="text-[11px] font-medium underline text-[#D84A1B]"
                >
                  Restore sample
                </button>
              )}
            </div>
          ) : (
            <div
              className="relative z-10 flex flex-col w-full"
              style={{
                gap: `${Math.max(3, Math.round(1.6 * pxPerMm))}px`,
                opacity: inkOpacity,
              }}
            >
              {blocks.map((block) => {
                const isSelected = block.id === selectedBlockId;
                return (
                  <button
                    key={block.id}
                    type="button"
                    onClick={() => onSelectBlock(block.id)}
                    className={`w-full flex flex-col rounded transition-shadow focus-visible:outline-none ${justifyClass(
                      block.align
                    )} ${
                      isSelected
                        ? 'ring-1 ring-[#D84A1B] ring-offset-1'
                        : 'hover:ring-1 hover:ring-black/20'
                    }`}
                  >
                    {block.type === 'text' && (
                      <div
                        style={{
                          color: inkColor,
                          fontSize: `${Math.max(
                            8,
                            block.sizePt * 0.3528 * pxPerMm
                          )}px`,
                          lineHeight: 1.24,
                          fontWeight: block.weight === 'bold' ? 700 : 400,
                          fontFamily:
                            block.fontStyle === 'monospace'
                              ? 'var(--font-mono)'
                              : 'var(--font-sans)',
                        }}
                        className="w-full whitespace-pre-wrap break-words"
                      >
                        {block.text || 'Text'}
                      </div>
                    )}

                    {block.type === 'qr' && (
                      <QrBlockSvg
                        block={block}
                        maxMm={roll.printableWidthMm}
                        pxPerMm={pxPerMm}
                        inkColor={inkColor}
                        bgColor={paperBg}
                      />
                    )}

                    {block.type === 'icon' && (
                      <FlatIconSvg
                        icon={getIconById(block.iconId)}
                        sizePx={Math.round(
                          Math.min(block.sizeMm, roll.printableWidthMm) * pxPerMm
                        )}
                        strokeWidth={
                          printSettings.density === 'dark'
                            ? 2.3
                            : printSettings.density === 'light'
                              ? 1.7
                              : 2
                        }
                        color={inkColor}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Bottom metadata strip */}
        <div className="mt-2.5 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[11px] text-[#59626D] font-mono-tabular">
          <span>Printable {roll.printableWidthMm} × {roll.printableHeightMm} mm</span>
          <span aria-hidden="true">·</span>
          <span>Density: {printSettings.density}</span>
          {printSettings.invert && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#111315] font-semibold">Inverted</span>
            </>
          )}
          {onSaveQuick && blocks.length > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={onSaveQuick}
                className="inline-flex items-center gap-1 text-[#D84A1B] hover:text-[#9E310E] font-medium"
              >
                <BookmarkPlus className="w-3 h-3" />
                <span>Save</span>
              </button>
            </>
          )}
          {onResetBlank && blocks.length > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={onResetBlank}
                className="inline-flex items-center gap-1 text-[#59626D] hover:text-[#111315]"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Height overflow warning if stacked elements exceed roll height */}
      {stackMetrics.overflowed && (
        <div className="px-4 py-2.5 bg-[#FFF5F0] border-t border-[#F7CFC1] flex items-center gap-2 text-xs text-[#9E310E]">
          <AlertTriangle className="w-4 h-4 shrink-0 text-[#D84A1B]" />
          <span>
            Stack height ({stackMetrics.totalMm} mm) exceeds the{' '}
            {roll.printableHeightMm} mm printable area. Reduce element sizes or
            remove a block.
          </span>
        </div>
      )}
    </section>
  );
}

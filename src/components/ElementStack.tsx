import {
  ArrowDown,
  ArrowUp,
  Copy,
  Plus,
  QrCode,
  Shapes,
  Trash2,
  Type,
} from 'lucide-react';
import { getIconById } from '../data/icons';
import { LabelBlock } from '../types/label';
import { FlatIconSvg } from './FlatIconSvg';

interface ElementStackProps {
  blocks: LabelBlock[];
  selectedBlockId: string | null;
  onSelectBlock: (id: string) => void;
  onAddText: () => void;
  onAddQr: () => void;
  onAddIcon: () => void;
  onMoveBlock: (id: string, direction: 'up' | 'down') => void;
  onDuplicateBlock: (id: string) => void;
  onDeleteBlock: (id: string) => void;
}

function summarizeBlock(block: LabelBlock): {
  title: string;
  subtitle: string;
} {
  if (block.type === 'text') {
    const firstLine = block.text.split('\n')[0]?.trim() || 'Empty text';
    return {
      title: firstLine,
      subtitle: `${block.sizePt} pt · ${block.weight === 'bold' ? 'Bold' : 'Standard'} · ${block.fontStyle === 'monospace' ? 'Mono' : 'Readable'}`,
    };
  }
  if (block.type === 'qr') {
    const modeLabels: Record<typeof block.mode, string> = {
      fields: 'Multi-Field QR',
      vcard: 'Contact Card (vCard)',
      wifi: 'Wi-Fi Credentials',
      text: 'Plain Text / URL',
    };
    return {
      title: modeLabels[block.mode],
      subtitle: `${block.sizeMm} mm · ECC ${block.ecc} · ${block.align}`,
    };
  }
  const icon = getIconById(block.iconId);
  return {
    title: icon.name,
    subtitle: `${icon.category} · ${block.sizeMm} mm · ${block.align}`,
  };
}

export function ElementStack({
  blocks,
  selectedBlockId,
  onSelectBlock,
  onAddText,
  onAddQr,
  onAddIcon,
  onMoveBlock,
  onDuplicateBlock,
  onDeleteBlock,
}: ElementStackProps) {
  return (
    <section className="bg-white border border-[#DFE3E8] rounded-2xl overflow-hidden">
      <div className="px-4 py-3 border-b border-[#EBEEF2] flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-sm font-semibold text-[#111315]">
            Label Elements
          </h2>
          <p className="text-xs text-[#59626D]">
            Tap to edit · Reorder top to bottom
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onAddText}
            className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#F4F5F6] hover:bg-[#EAECEF] text-[#111315] text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5 text-[#D84A1B]" />
            <span>Text</span>
          </button>
          <button
            type="button"
            onClick={onAddQr}
            className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#F4F5F6] hover:bg-[#EAECEF] text-[#111315] text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5 text-[#D84A1B]" />
            <span>QR</span>
          </button>
          <button
            type="button"
            onClick={onAddIcon}
            className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#F4F5F6] hover:bg-[#EAECEF] text-[#111315] text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5 text-[#D84A1B]" />
            <span>Icon</span>
          </button>
        </div>
      </div>

      {blocks.length === 0 ? (
        <div className="px-4 py-8 text-center text-xs text-[#59626D]">
          Add Text, QR Code, or a Flat Icon above to begin composing your label.
        </div>
      ) : (
        <ul className="divide-y divide-[#EBEEF2]">
          {blocks.map((block, index) => {
            const isSelected = block.id === selectedBlockId;
            const summary = summarizeBlock(block);
            const iconDef = block.type === 'icon' ? getIconById(block.iconId) : null;

            return (
              <li
                key={block.id}
                className={`flex items-center gap-2 px-3 py-2 transition-colors ${
                  isSelected ? 'bg-[#FFF7F4]' : 'bg-white hover:bg-[#F8F9FA]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectBlock(block.id)}
                  className="flex-1 min-w-0 min-h-[44px] flex items-center gap-3 text-left focus-visible:outline-none"
                >
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border ${
                      isSelected
                        ? 'bg-[#111315] text-white border-[#111315]'
                        : 'bg-[#F4F5F6] text-[#111315] border-[#DFE3E8]'
                    }`}
                  >
                    {block.type === 'text' && <Type className="w-4 h-4" />}
                    {block.type === 'qr' && <QrCode className="w-4 h-4" />}
                    {block.type === 'icon' &&
                      (iconDef ? (
                        <FlatIconSvg icon={iconDef} sizePx={18} />
                      ) : (
                        <Shapes className="w-4 h-4" />
                      ))}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-[#111315] truncate">
                      {summary.title}
                    </div>
                    <div className="text-[11px] text-[#59626D] font-mono-tabular truncate">
                      {summary.subtitle}
                    </div>
                  </div>
                </button>

                {/* Reorder & quick actions (>= 44px touch targets) */}
                <div className="flex items-center shrink-0">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => onMoveBlock(block.id, 'up')}
                    aria-label="Move element up"
                    className="min-w-[38px] min-h-[44px] flex items-center justify-center text-[#59626D] hover:text-[#111315] disabled:opacity-30 disabled:pointer-events-none"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={index === blocks.length - 1}
                    onClick={() => onMoveBlock(block.id, 'down')}
                    aria-label="Move element down"
                    className="min-w-[38px] min-h-[44px] flex items-center justify-center text-[#59626D] hover:text-[#111315] disabled:opacity-30 disabled:pointer-events-none"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDuplicateBlock(block.id)}
                    aria-label="Duplicate element"
                    className="min-w-[38px] min-h-[44px] flex items-center justify-center text-[#59626D] hover:text-[#111315]"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteBlock(block.id)}
                    aria-label="Remove element"
                    className="min-w-[38px] min-h-[44px] flex items-center justify-center text-[#59626D] hover:text-[#C83512]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

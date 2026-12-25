import { Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  FLAT_ICON_LIBRARY,
  ICON_CATEGORIES,
  IconCategory,
} from '../data/icons';
import { FlatIconSvg } from './FlatIconSvg';

interface IconPickerSheetProps {
  open: boolean;
  selectedIconId: string | null;
  onSelectIcon: (iconId: string) => void;
  onClose: () => void;
}

export function IconPickerSheet({
  open,
  selectedIconId,
  onSelectIcon,
  onClose,
}: IconPickerSheetProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<IconCategory>('All');

  const filteredIcons = useMemo(() => {
    const q = search.trim().toLowerCase();
    return FLAT_ICON_LIBRARY.filter((icon) => {
      const catMatch = category === 'All' || icon.category === category;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        icon.name.toLowerCase().includes(q) ||
        icon.category.toLowerCase().includes(q) ||
        icon.keywords.some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [search, category]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Flat Icon Library"
    >
      <div className="w-full sm:max-w-lg max-h-[86vh] bg-white rounded-t-3xl sm:rounded-2xl border border-[#DFE3E8] flex flex-col overflow-hidden shadow-xl">
        {/* Mobile grab handle */}
        <div className="sm:hidden pt-3 pb-1 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-[#CFD5DC]" />
        </div>

        <div className="px-4 py-3 border-b border-[#EBEEF2] flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-semibold text-[#111315]">
              Flat Icon Library
            </h2>
            <p className="text-xs text-[#59626D]">
              Monochrome 203 DPI thermal symbols
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close icon picker"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#59626D] hover:text-[#111315] hover:bg-[#F4F5F6]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search & category filters */}
        <div className="p-4 space-y-3 border-b border-[#EBEEF2]">
          <div className="relative">
            <Search className="w-4 h-4 text-[#59626D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search icons by name or use (e.g. fragile, wifi, cable)..."
              className="w-full min-h-[44px] pl-9 pr-3 rounded-xl border border-[#CFD5DC] bg-[#F8F9FA] text-sm text-[#111315] focus:outline-none focus:border-[#D84A1B] focus:bg-white"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {ICON_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`min-h-[38px] px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  category === cat
                    ? 'bg-[#111315] text-white'
                    : 'bg-[#F4F5F6] text-[#59626D] hover:text-[#111315]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Icon grid */}
        <div className="flex-1 overflow-y-auto p-4 pb-safe">
          {filteredIcons.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#59626D]">
              No matching icons for "{search}".
            </div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
              {filteredIcons.map((icon) => {
                const active = icon.id === selectedIconId;
                return (
                  <button
                    key={icon.id}
                    type="button"
                    onClick={() => {
                      onSelectIcon(icon.id);
                      onClose();
                    }}
                    className={`min-h-[84px] p-2.5 rounded-xl border flex flex-col items-center justify-center gap-2 text-center transition-colors ${
                      active
                        ? 'bg-[#FFF7F4] border-[#D84A1B] text-[#111315]'
                        : 'bg-white border-[#DFE3E8] text-[#111315] hover:bg-[#F8F9FA]'
                    }`}
                  >
                    <FlatIconSvg icon={icon} sizePx={24} />
                    <span className="text-[11px] font-medium leading-tight line-clamp-1">
                      {icon.name}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

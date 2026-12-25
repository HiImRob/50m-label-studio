import { Bookmark, BookmarkPlus, Check, Clock, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  SavedLabelRecord,
  deriveLabelName,
  formatRelativeTime,
  summarizeBlocks,
} from '../services/labelStorage';
import { LabelBlock, LabelRollSpec } from '../types/label';

interface SavedLabelsSheetProps {
  open: boolean;
  savedLabels: SavedLabelRecord[];
  recentLabels: SavedLabelRecord[];
  currentBlocks: LabelBlock[];
  currentRoll: LabelRollSpec;
  onSaveCurrent: (name: string) => void;
  onPromoteRecent: (record: SavedLabelRecord) => void;
  onLoadLabel: (record: SavedLabelRecord) => void;
  onDeleteSaved: (id: string) => void;
  onDeleteRecent: (id: string) => void;
  onClearRecent: () => void;
  onClose: () => void;
}

export function SavedLabelsSheet({
  open,
  savedLabels,
  recentLabels,
  currentBlocks,
  currentRoll,
  onSaveCurrent,
  onPromoteRecent,
  onLoadLabel,
  onDeleteSaved,
  onDeleteRecent,
  onClearRecent,
  onClose,
}: SavedLabelsSheetProps) {
  const [tab, setTab] = useState<'saved' | 'recent'>('saved');
  const [nameInput, setNameInput] = useState('');
  const [justSaved, setJustSaved] = useState(false);

  useEffect(() => {
    if (!open) return;
    setNameInput(deriveLabelName(currentBlocks, currentRoll));
    setJustSaved(false);
    // If user has no saved labels yet but has recent ones, open directly to Recent
    if (savedLabels.length === 0 && recentLabels.length > 0) {
      setTab('recent');
    } else {
      setTab('saved');
    }
  }, [open, currentBlocks, currentRoll, savedLabels.length, recentLabels.length]);

  if (!open) return null;

  const activeList = tab === 'saved' ? savedLabels : recentLabels;

  const handleSave = () => {
    if (currentBlocks.length === 0) return;
    onSaveCurrent(nameInput);
    setJustSaved(true);
    setTab('saved');
    setTimeout(() => setJustSaved(false), 1600);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Saved and Recent Labels"
    >
      <div className="w-full sm:max-w-lg max-h-[88vh] bg-white rounded-t-3xl sm:rounded-2xl border border-[#DFE3E8] flex flex-col overflow-hidden shadow-xl">
        <div className="sm:hidden pt-3 pb-1 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-[#CFD5DC]" />
        </div>

        <div className="px-4 py-3 border-b border-[#EBEEF2] flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-semibold text-[#111315]">
              Saved & Recent Labels
            </h2>
            <p className="text-xs text-[#59626D]">
              Stored locally on this device — works offline
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close saved labels panel"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#59626D] hover:text-[#111315] hover:bg-[#F4F5F6]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 border-b border-[#EBEEF2] bg-[#F8F9FA] space-y-2">
          <label
            htmlFor="save-label-name"
            className="block text-xs font-medium text-[#59626D]"
          >
            Save current label
          </label>
          <div className="flex items-center gap-2">
            <input
              id="save-label-name"
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSave();
              }}
              placeholder="Label name (e.g. Rack B4 Switch)"
              maxLength={60}
              className="flex-1 min-h-[44px] px-3 rounded-xl bg-white border border-[#CFD5DC] text-sm text-[#111315] placeholder:text-[#8A94A0] focus:outline-none focus:ring-2 focus:ring-[#D84A1B]"
            />
            <button
              type="button"
              disabled={currentBlocks.length === 0}
              onClick={handleSave}
              className="min-h-[44px] px-4 rounded-xl bg-[#111315] hover:bg-[#23272B] text-white text-sm font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors disabled:opacity-40"
            >
              {justSaved ? (
                <>
                  <Check className="w-4 h-4 text-[#FF7A4D]" />
                  <span>Saved</span>
                </>
              ) : (
                <>
                  <BookmarkPlus className="w-4 h-4 text-[#FF7A4D]" />
                  <span>Save</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Segmented tabs */}
        <div className="px-4 pt-3 pb-2">
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#F4F5F6] rounded-xl border border-[#DFE3E8]">
            <button
              type="button"
              onClick={() => setTab('saved')}
              className={`min-h-[40px] rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors ${
                tab === 'saved'
                  ? 'bg-white text-[#111315] shadow-xs border border-[#DFE3E8]'
                  : 'text-[#59626D] hover:text-[#111315]'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" />
              <span>Saved ({savedLabels.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('recent')}
              className={`min-h-[40px] rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors ${
                tab === 'recent'
                  ? 'bg-white text-[#111315] shadow-xs border border-[#DFE3E8]'
                  : 'text-[#59626D] hover:text-[#111315]'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Recent ({recentLabels.length})</span>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-2 pb-safe">
          {activeList.length === 0 ? (
            <div className="py-10 text-center space-y-1.5">
              <p className="text-sm font-medium text-[#111315]">
                {tab === 'saved' ? 'No saved labels yet' : 'No recent labels yet'}
              </p>
              <p className="text-xs text-[#59626D]">
                {tab === 'saved'
                  ? 'Tap Save above to store your current design on this phone.'
                  : 'Labels you print are automatically saved here for quick reprints.'}
              </p>
            </div>
          ) : (
            <>
              {activeList.map((record) => (
                <div
                  key={record.id}
                  className="flex items-stretch rounded-xl border border-[#DFE3E8] bg-white hover:border-[#B8C0C8] overflow-hidden transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onLoadLabel(record);
                      onClose();
                    }}
                    className="flex-1 min-h-[60px] p-3 text-left flex flex-col justify-center gap-0.5 hover:bg-[#F8F9FA] min-w-0"
                  >
                    <div className="text-sm font-semibold text-[#111315] truncate">
                      {record.name}
                    </div>
                    <div className="text-[11px] text-[#59626D] font-mono-tabular truncate">
                      {record.roll.widthMm} × {record.roll.heightMm} mm ·{' '}
                      {summarizeBlocks(record.blocks)} ·{' '}
                      {formatRelativeTime(record.updatedAt)}
                    </div>
                  </button>

                  <div className="flex items-center border-l border-[#EBEEF2] px-1 gap-0.5 bg-[#FAFBFB]">
                    {tab === 'recent' && (
                      <button
                        type="button"
                        onClick={() => onPromoteRecent(record)}
                        aria-label={`Save "${record.name}" to Saved labels`}
                        title="Save label"
                        className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-lg text-[#59626D] hover:text-[#D84A1B] hover:bg-[#FFF5F0]"
                      >
                        <BookmarkPlus className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        tab === 'saved'
                          ? onDeleteSaved(record.id)
                          : onDeleteRecent(record.id)
                      }
                      aria-label={`Delete "${record.name}"`}
                      title="Delete"
                      className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-lg text-[#59626D] hover:text-[#C83512] hover:bg-[#FFF5F0]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}

              {tab === 'recent' && recentLabels.length > 0 && (
                <div className="pt-2 flex justify-center">
                  <button
                    type="button"
                    onClick={onClearRecent}
                    className="min-h-[38px] px-3 text-xs font-medium text-[#59626D] hover:text-[#C83512]"
                  >
                    Clear recent history
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

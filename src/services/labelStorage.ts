import { LabelBlock, LabelRollSpec, PrintJobSettings } from '../types/label';

export interface SavedLabelRecord {
  id: string;
  name: string;
  blocks: LabelBlock[];
  roll: LabelRollSpec;
  printSettings: PrintJobSettings;
  updatedAt: number;
  source: 'saved' | 'printed';
}

export interface ActiveDraftRecord {
  blocks: LabelBlock[];
  roll: LabelRollSpec;
  printSettings: PrintJobSettings;
  updatedAt: number;
}

const KEY_SAVED = 't50m_saved_labels_v1';
const KEY_RECENT = 't50m_recent_labels_v1';
const KEY_DRAFT = 't50m_active_draft_v1';
const MAX_SAVED_LABELS = 50;
const MAX_RECENT_LABELS = 20;

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined' || !window.localStorage) return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function deriveLabelName(blocks: LabelBlock[], roll: LabelRollSpec): string {
  const firstText = blocks.find((b) => b.type === 'text' && b.text.trim().length > 0);
  if (firstText && firstText.type === 'text') {
    const singleLine = firstText.text.trim().replace(/\s+/g, ' ');
    return singleLine.length > 34 ? `${singleLine.slice(0, 33)}…` : singleLine;
  }
  const hasQr = blocks.some((b) => b.type === 'qr');
  if (hasQr) return `QR Label (${roll.widthMm}×${roll.heightMm})`;
  const hasIcon = blocks.some((b) => b.type === 'icon');
  if (hasIcon) return `Icon Label (${roll.widthMm}×${roll.heightMm})`;
  return `${roll.name}`;
}

export function summarizeBlocks(blocks: LabelBlock[]): string {
  const texts = blocks.filter((b) => b.type === 'text').length;
  const qrs = blocks.filter((b) => b.type === 'qr').length;
  const icons = blocks.filter((b) => b.type === 'icon').length;
  const parts: string[] = [];
  if (texts) parts.push(`${texts} text`);
  if (qrs) parts.push(`${qrs} QR`);
  if (icons) parts.push(`${icons} ${icons === 1 ? 'icon' : 'icons'}`);
  return parts.length > 0 ? parts.join(' · ') : 'Empty';
}

export function formatRelativeTime(timestamp: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 45) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  try {
    return new Date(timestamp).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return 'Earlier';
  }
}

function contentSignature(blocks: LabelBlock[], roll: LabelRollSpec): string {
  const normalized = blocks.map((b) => {
    const { id: _id, ...rest } = b;
    void _id;
    return rest;
  });
  return JSON.stringify({ rollId: roll.id, w: roll.widthMm, h: roll.heightMm, b: normalized });
}

export function loadSavedLabels(): SavedLabelRecord[] {
  const list = readJson<SavedLabelRecord[]>(KEY_SAVED, []);
  return Array.isArray(list) ? list : [];
}

export function saveLabelRecord(
  name: string,
  blocks: LabelBlock[],
  roll: LabelRollSpec,
  printSettings: PrintJobSettings,
  existingId?: string | null
): SavedLabelRecord[] {
  const current = loadSavedLabels();
  const cleanName = name.trim() || deriveLabelName(blocks, roll);
  const record: SavedLabelRecord = {
    id: existingId || `lbl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName,
    blocks: structuredClone(blocks),
    roll: structuredClone(roll),
    printSettings: structuredClone(printSettings),
    updatedAt: Date.now(),
    source: 'saved',
  };

  const withoutExisting = current.filter((item) => item.id !== record.id);
  const next = [record, ...withoutExisting].slice(0, MAX_SAVED_LABELS);
  writeJson(KEY_SAVED, next);
  return next;
}

export function deleteSavedLabel(id: string): SavedLabelRecord[] {
  const next = loadSavedLabels().filter((item) => item.id !== id);
  writeJson(KEY_SAVED, next);
  return next;
}

export function loadRecentLabels(): SavedLabelRecord[] {
  const list = readJson<SavedLabelRecord[]>(KEY_RECENT, []);
  return Array.isArray(list) ? list : [];
}

export function recordRecentLabel(
  blocks: LabelBlock[],
  roll: LabelRollSpec,
  printSettings: PrintJobSettings,
  name?: string
): SavedLabelRecord[] {
  if (blocks.length === 0) return loadRecentLabels();
  const current = loadRecentLabels();
  const sig = contentSignature(blocks, roll);

  const deduped = current.filter((item) => contentSignature(item.blocks, item.roll) !== sig);
  const record: SavedLabelRecord = {
    id: `rec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: (name && name.trim()) || deriveLabelName(blocks, roll),
    blocks: structuredClone(blocks),
    roll: structuredClone(roll),
    printSettings: structuredClone(printSettings),
    updatedAt: Date.now(),
    source: 'printed',
  };

  const next = [record, ...deduped].slice(0, MAX_RECENT_LABELS);
  writeJson(KEY_RECENT, next);
  return next;
}

export function deleteRecentLabel(id: string): SavedLabelRecord[] {
  const next = loadRecentLabels().filter((item) => item.id !== id);
  writeJson(KEY_RECENT, next);
  return next;
}

export function clearRecentLabels(): SavedLabelRecord[] {
  writeJson(KEY_RECENT, []);
  return [];
}

export function loadActiveDraft(): ActiveDraftRecord | null {
  const draft = readJson<ActiveDraftRecord | null>(KEY_DRAFT, null);
  if (!draft || !Array.isArray(draft.blocks) || !draft.roll || !draft.printSettings) {
    return null;
  }
  return draft;
}

export function saveActiveDraft(
  blocks: LabelBlock[],
  roll: LabelRollSpec,
  printSettings: PrintJobSettings
): void {
  writeJson(KEY_DRAFT, {
    blocks,
    roll,
    printSettings,
    updatedAt: Date.now(),
  } satisfies ActiveDraftRecord);
}

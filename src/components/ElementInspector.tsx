import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ChevronRight,
  Plus,
  Trash2,
} from 'lucide-react';
import { getIconById } from '../data/icons';
import { buildQrPayloadString, generateQrMatrix } from '../services/qrPayload';
import {
  BlockAlignment,
  LabelBlock,
  LabelRollSpec,
  QrBlock,
  QrErrorCorrection,
  QrMode,
  WifiSecurity,
} from '../types/label';
import { FlatIconSvg } from './FlatIconSvg';

interface ElementInspectorProps {
  block: LabelBlock | null;
  roll: LabelRollSpec;
  onUpdateBlock: (updated: LabelBlock) => void;
  onOpenIconPicker: () => void;
}

function AlignmentControl({
  value,
  onChange,
}: {
  value: BlockAlignment;
  onChange: (align: BlockAlignment) => void;
}) {
  const options: Array<{ id: BlockAlignment; label: string; Icon: typeof AlignLeft }> = [
    { id: 'left', label: 'Left', Icon: AlignLeft },
    { id: 'center', label: 'Center', Icon: AlignCenter },
    { id: 'right', label: 'Right', Icon: AlignRight },
  ];

  return (
    <div>
      <span className="block text-xs font-medium text-[#59626D] mb-1.5">
        Alignment
      </span>
      <div className="grid grid-cols-3 gap-1 p-1 bg-[#F4F5F6] rounded-xl border border-[#DFE3E8]">
        {options.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => onChange(id)}
            className={`min-h-[40px] rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
              value === id
                ? 'bg-white text-[#111315] shadow-xs border border-[#DFE3E8]'
                : 'text-[#59626D] hover:text-[#111315]'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function QrInspector({
  block,
  roll,
  onChange,
}: {
  block: QrBlock;
  roll: LabelRollSpec;
  onChange: (updated: QrBlock) => void;
}) {
  const payload = buildQrPayloadString(block);
  const qrCheck = generateQrMatrix(payload, block.ecc);
  const maxQrMm = Math.max(12, Math.floor(roll.printableWidthMm));

  const modes: Array<{ id: QrMode; label: string }> = [
    { id: 'fields', label: 'Multi-Field' },
    { id: 'vcard', label: 'vCard' },
    { id: 'wifi', label: 'Wi-Fi' },
    { id: 'text', label: 'Text / URL' },
  ];

  const eccLevels: Array<{ id: QrErrorCorrection; label: string }> = [
    { id: 'L', label: 'L · 7%' },
    { id: 'M', label: 'M · 15%' },
    { id: 'Q', label: 'Q · 25%' },
    { id: 'H', label: 'H · 30%' },
  ];

  return (
    <div className="space-y-4">
      {/* Mode selector */}
      <div>
        <span className="block text-xs font-medium text-[#59626D] mb-1.5">
          QR Content Format
        </span>
        <div className="grid grid-cols-4 gap-1 p-1 bg-[#F4F5F6] rounded-xl border border-[#DFE3E8]">
          {modes.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onChange({ ...block, mode: m.id })}
              className={`min-h-[40px] px-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap truncate ${
                block.mode === m.id
                  ? 'bg-white text-[#111315] shadow-xs border border-[#DFE3E8]'
                  : 'text-[#59626D] hover:text-[#111315]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Mode-specific fields */}
      {block.mode === 'fields' && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#59626D]">
              Labeled Data Rows
            </span>
            <button
              type="button"
              onClick={() =>
                onChange({
                  ...block,
                  fields: [
                    ...block.fields,
                    {
                      id: `f-${Date.now()}`,
                      label: 'FIELD',
                      value: '',
                    },
                  ],
                })
              }
              className="min-h-[36px] px-2.5 rounded-lg bg-[#F4F5F6] hover:bg-[#EAECEF] text-xs font-medium text-[#111315] inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5 text-[#D84A1B]" />
              <span>Add Row</span>
            </button>
          </div>

          <div className="space-y-2">
            {block.fields.map((field) => (
              <div key={field.id} className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={field.label}
                  onChange={(e) =>
                    onChange({
                      ...block,
                      fields: block.fields.map((f) =>
                        f.id === field.id ? { ...f, label: e.target.value } : f
                      ),
                    })
                  }
                  placeholder="Label"
                  aria-label="Field label"
                  className="w-28 min-h-[42px] px-2.5 rounded-lg border border-[#CFD5DC] bg-white text-xs font-mono-tabular font-medium text-[#111315] focus:outline-none focus:border-[#D84A1B]"
                />
                <input
                  type="text"
                  value={field.value}
                  onChange={(e) =>
                    onChange({
                      ...block,
                      fields: block.fields.map((f) =>
                        f.id === field.id ? { ...f, value: e.target.value } : f
                      ),
                    })
                  }
                  placeholder="Value"
                  aria-label="Field value"
                  className="flex-1 min-w-0 min-h-[42px] px-2.5 rounded-lg border border-[#CFD5DC] bg-white text-xs text-[#111315] focus:outline-none focus:border-[#D84A1B]"
                />
                <button
                  type="button"
                  disabled={block.fields.length <= 1}
                  onClick={() =>
                    onChange({
                      ...block,
                      fields: block.fields.filter((f) => f.id !== field.id),
                    })
                  }
                  aria-label="Remove row"
                  className="min-w-[40px] min-h-[42px] flex items-center justify-center text-[#59626D] hover:text-[#C83512] disabled:opacity-30"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {block.mode === 'vcard' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <input
            type="text"
            value={block.vcard.fullName}
            onChange={(e) =>
              onChange({
                ...block,
                vcard: { ...block.vcard, fullName: e.target.value },
              })
            }
            placeholder="Full Name"
            aria-label="Full Name"
            className="min-h-[42px] px-3 rounded-lg border border-[#CFD5DC] bg-white text-sm text-[#111315] focus:outline-none focus:border-[#D84A1B]"
          />
          <input
            type="text"
            value={block.vcard.organization}
            onChange={(e) =>
              onChange({
                ...block,
                vcard: { ...block.vcard, organization: e.target.value },
              })
            }
            placeholder="Company / Team"
            aria-label="Company"
            className="min-h-[42px] px-3 rounded-lg border border-[#CFD5DC] bg-white text-sm text-[#111315] focus:outline-none focus:border-[#D84A1B]"
          />
          <input
            type="text"
            value={block.vcard.title}
            onChange={(e) =>
              onChange({
                ...block,
                vcard: { ...block.vcard, title: e.target.value },
              })
            }
            placeholder="Role / Title"
            aria-label="Role"
            className="min-h-[42px] px-3 rounded-lg border border-[#CFD5DC] bg-white text-sm text-[#111315] focus:outline-none focus:border-[#D84A1B]"
          />
          <input
            type="tel"
            value={block.vcard.phone}
            onChange={(e) =>
              onChange({
                ...block,
                vcard: { ...block.vcard, phone: e.target.value },
              })
            }
            placeholder="Phone Number"
            aria-label="Phone Number"
            className="min-h-[42px] px-3 rounded-lg border border-[#CFD5DC] bg-white text-sm text-[#111315] focus:outline-none focus:border-[#D84A1B]"
          />
          <input
            type="email"
            value={block.vcard.email}
            onChange={(e) =>
              onChange({
                ...block,
                vcard: { ...block.vcard, email: e.target.value },
              })
            }
            placeholder="Email Address"
            aria-label="Email Address"
            className="min-h-[42px] px-3 rounded-lg border border-[#CFD5DC] bg-white text-sm text-[#111315] focus:outline-none focus:border-[#D84A1B]"
          />
          <input
            type="url"
            value={block.vcard.website}
            onChange={(e) =>
              onChange({
                ...block,
                vcard: { ...block.vcard, website: e.target.value },
              })
            }
            placeholder="Website URL"
            aria-label="Website URL"
            className="min-h-[42px] px-3 rounded-lg border border-[#CFD5DC] bg-white text-sm text-[#111315] focus:outline-none focus:border-[#D84A1B]"
          />
        </div>
      )}

      {block.mode === 'wifi' && (
        <div className="space-y-2.5">
          <input
            type="text"
            value={block.wifi.ssid}
            onChange={(e) =>
              onChange({
                ...block,
                wifi: { ...block.wifi, ssid: e.target.value },
              })
            }
            placeholder="Network Name (SSID)"
            aria-label="Wi-Fi SSID"
            className="w-full min-h-[42px] px-3 rounded-lg border border-[#CFD5DC] bg-white text-sm text-[#111315] focus:outline-none focus:border-[#D84A1B]"
          />
          {block.wifi.security !== 'nopass' && (
            <input
              type="text"
              value={block.wifi.password}
              onChange={(e) =>
                onChange({
                  ...block,
                  wifi: { ...block.wifi, password: e.target.value },
                })
              }
              placeholder="Wi-Fi Password"
              aria-label="Wi-Fi Password"
              className="w-full min-h-[42px] px-3 rounded-lg border border-[#CFD5DC] bg-white text-sm font-mono-tabular text-[#111315] focus:outline-none focus:border-[#D84A1B]"
            />
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="grid grid-cols-3 gap-1 p-1 bg-[#F4F5F6] rounded-xl border border-[#DFE3E8]">
              {(['WPA', 'WEP', 'nopass'] as WifiSecurity[]).map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() =>
                    onChange({
                      ...block,
                      wifi: { ...block.wifi, security: sec },
                    })
                  }
                  className={`min-h-[36px] px-2.5 rounded-lg text-xs font-medium ${
                    block.wifi.security === sec
                      ? 'bg-white text-[#111315] shadow-xs border border-[#DFE3E8]'
                      : 'text-[#59626D]'
                  }`}
                >
                  {sec === 'nopass' ? 'Open' : sec}
                </button>
              ))}
            </div>

            <label className="min-h-[40px] inline-flex items-center gap-2 text-xs text-[#111315] cursor-pointer">
              <input
                type="checkbox"
                checked={block.wifi.hidden}
                onChange={(e) =>
                  onChange({
                    ...block,
                    wifi: { ...block.wifi, hidden: e.target.checked },
                  })
                }
                className="w-4 h-4 accent-[#D84A1B]"
              />
              <span>Hidden SSID</span>
            </label>
          </div>
        </div>
      )}

      {block.mode === 'text' && (
        <div>
          <textarea
            rows={3}
            value={block.plainText}
            onChange={(e) =>
              onChange({ ...block, plainText: e.target.value })
            }
            placeholder="Enter plain text, notes, or URL..."
            aria-label="QR Plain Text"
            className="w-full p-3 rounded-xl border border-[#CFD5DC] bg-white text-sm text-[#111315] focus:outline-none focus:border-[#D84A1B]"
          />
        </div>
      )}

      {/* Error tolerance + size */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1 border-t border-[#EBEEF2]">
        <div>
          <span className="block text-xs font-medium text-[#59626D] mb-1.5">
            Scan Error Tolerance
          </span>
          <div className="grid grid-cols-4 gap-1 p-1 bg-[#F4F5F6] rounded-xl border border-[#DFE3E8]">
            {eccLevels.map((lvl) => (
              <button
                key={lvl.id}
                type="button"
                onClick={() => onChange({ ...block, ecc: lvl.id })}
                className={`min-h-[38px] rounded-lg text-[11px] font-mono-tabular font-medium transition-colors whitespace-nowrap ${
                  block.ecc === lvl.id
                    ? 'bg-white text-[#111315] shadow-xs border border-[#DFE3E8]'
                    : 'text-[#59626D] hover:text-[#111315]'
                }`}
              >
                {lvl.id}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-medium text-[#59626D]">QR Size</span>
            <span className="font-mono-tabular font-semibold text-[#111315]">
              {Math.min(block.sizeMm, maxQrMm)} mm
            </span>
          </div>
          <input
            type="range"
            min={10}
            max={maxQrMm}
            step={1}
            value={Math.min(block.sizeMm, maxQrMm)}
            onChange={(e) =>
              onChange({ ...block, sizeMm: Number(e.target.value) })
            }
            aria-label="QR Size in millimeters"
            className="w-full h-10 accent-[#D84A1B] cursor-pointer"
          />
        </div>
      </div>

      <AlignmentControl
        value={block.align}
        onChange={(align) => onChange({ ...block, align })}
      />

      {/* Camera-readable encoded preview */}
      <div className="pt-2 border-t border-[#EBEEF2]">
        <div className="flex items-center justify-between text-[11px] text-[#59626D] mb-1 font-mono-tabular">
          <span>Camera Readout Preview</span>
          <span>
            {qrCheck.size}×{qrCheck.size} modules · {payload.length} chars
          </span>
        </div>
        {qrCheck.error ? (
          <p className="text-xs text-[#C83512]">{qrCheck.error}</p>
        ) : (
          <pre className="p-2.5 rounded-xl bg-[#F4F5F6] border border-[#DFE3E8] text-[11px] font-mono-tabular text-[#111315] whitespace-pre-wrap break-all max-h-24 overflow-y-auto">
            {payload}
          </pre>
        )}
      </div>
    </div>
  );
}

export function ElementInspector({
  block,
  roll,
  onUpdateBlock,
  onOpenIconPicker,
}: ElementInspectorProps) {
  if (!block) {
    return (
      <section className="bg-white border border-[#DFE3E8] rounded-2xl p-6 text-center text-xs text-[#59626D]">
        Select an element from the label preview or stack list to customize its
        content and styling.
      </section>
    );
  }

  const maxIconMm = Math.max(8, Math.floor(roll.printableWidthMm));

  return (
    <section
      aria-label="Element Properties"
      className="bg-white border border-[#DFE3E8] rounded-2xl overflow-hidden"
    >
      <div className="px-4 py-3 border-b border-[#EBEEF2] flex items-center justify-between">
        <h2 className="font-display text-sm font-semibold text-[#111315]">
          {block.type === 'text'
            ? 'Edit Text Block'
            : block.type === 'qr'
              ? 'Edit Structured QR Code'
              : 'Edit Flat Icon'}
        </h2>
        <span className="text-xs font-mono-tabular text-[#59626D]">
          {block.align}
        </span>
      </div>

      <div className="p-4">
        {block.type === 'text' && (
          <div className="space-y-4">
            <div>
              <label
                htmlFor="label-text-input"
                className="block text-xs font-medium text-[#59626D] mb-1.5"
              >
                Label Text (supports multiple lines)
              </label>
              <textarea
                id="label-text-input"
                rows={3}
                value={block.text}
                onChange={(e) =>
                  onUpdateBlock({ ...block, text: e.target.value })
                }
                placeholder="Enter text..."
                className="w-full p-3 rounded-xl border border-[#CFD5DC] bg-white text-sm text-[#111315] focus:outline-none focus:border-[#D84A1B]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="block text-xs font-medium text-[#59626D] mb-1.5">
                  Font Style
                </span>
                <div className="grid grid-cols-2 gap-1 p-1 bg-[#F4F5F6] rounded-xl border border-[#DFE3E8]">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateBlock({ ...block, fontStyle: 'readable' })
                    }
                    className={`min-h-[40px] rounded-lg text-xs font-medium transition-colors ${
                      block.fontStyle === 'readable'
                        ? 'bg-white text-[#111315] shadow-xs border border-[#DFE3E8]'
                        : 'text-[#59626D]'
                    }`}
                  >
                    Readable
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateBlock({ ...block, fontStyle: 'monospace' })
                    }
                    className={`min-h-[40px] rounded-lg text-xs font-mono-tabular font-medium transition-colors ${
                      block.fontStyle === 'monospace'
                        ? 'bg-white text-[#111315] shadow-xs border border-[#DFE3E8]'
                        : 'text-[#59626D]'
                    }`}
                  >
                    Mono
                  </button>
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-[#59626D] mb-1.5">
                  Weight
                </span>
                <div className="grid grid-cols-2 gap-1 p-1 bg-[#F4F5F6] rounded-xl border border-[#DFE3E8]">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateBlock({ ...block, weight: 'normal' })
                    }
                    className={`min-h-[40px] rounded-lg text-xs font-normal transition-colors ${
                      block.weight === 'normal'
                        ? 'bg-white text-[#111315] shadow-xs border border-[#DFE3E8]'
                        : 'text-[#59626D]'
                    }`}
                  >
                    Standard
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateBlock({ ...block, weight: 'bold' })}
                    className={`min-h-[40px] rounded-lg text-xs font-bold transition-colors ${
                      block.weight === 'bold'
                        ? 'bg-white text-[#111315] shadow-xs border border-[#DFE3E8]'
                        : 'text-[#59626D]'
                    }`}
                  >
                    Bold
                  </button>
                </div>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-medium text-[#59626D]">Text Size</span>
                <span className="font-mono-tabular font-semibold text-[#111315]">
                  {block.sizePt} pt
                </span>
              </div>
              <input
                type="range"
                min={7}
                max={26}
                step={1}
                value={block.sizePt}
                onChange={(e) =>
                  onUpdateBlock({ ...block, sizePt: Number(e.target.value) })
                }
                aria-label="Text Size in points"
                className="w-full h-10 accent-[#D84A1B] cursor-pointer"
              />
            </div>

            <AlignmentControl
              value={block.align}
              onChange={(align) => onUpdateBlock({ ...block, align })}
            />
          </div>
        )}

        {block.type === 'qr' && (
          <QrInspector
            block={block}
            roll={roll}
            onChange={(updated) => onUpdateBlock(updated)}
          />
        )}

        {block.type === 'icon' && (
          <div className="space-y-4">
            <button
              type="button"
              onClick={onOpenIconPicker}
              className="w-full min-h-[56px] px-3.5 py-2.5 rounded-xl border border-[#CFD5DC] bg-[#F8F9FA] hover:bg-[#F0F2F5] flex items-center justify-between gap-3 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-lg bg-white border border-[#DFE3E8] flex items-center justify-center shrink-0">
                  <FlatIconSvg
                    icon={getIconById(block.iconId)}
                    sizePx={22}
                    color="#111315"
                  />
                </div>
                <div className="text-left min-w-0">
                  <div className="text-sm font-medium text-[#111315] truncate">
                    {getIconById(block.iconId).name}
                  </div>
                  <div className="text-xs text-[#59626D]">
                    {getIconById(block.iconId).category} · Tap to swap icon
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#59626D] shrink-0" />
            </button>

            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-medium text-[#59626D]">Icon Size</span>
                <span className="font-mono-tabular font-semibold text-[#111315]">
                  {Math.min(block.sizeMm, maxIconMm)} mm
                </span>
              </div>
              <input
                type="range"
                min={6}
                max={maxIconMm}
                step={1}
                value={Math.min(block.sizeMm, maxIconMm)}
                onChange={(e) =>
                  onUpdateBlock({ ...block, sizeMm: Number(e.target.value) })
                }
                aria-label="Icon Size in millimeters"
                className="w-full h-10 accent-[#D84A1B] cursor-pointer"
              />
            </div>

            <AlignmentControl
              value={block.align}
              onChange={(align) => onUpdateBlock({ ...block, align })}
            />
          </div>
        )}
      </div>
    </section>
  );
}

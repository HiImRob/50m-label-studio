import { T50M_ROLL_CATALOG } from '../data/rolls';
import {
  LabelRollSpec,
  PrintDensity,
  PrintJobSettings,
  PrinterTransportMode,
} from '../types/label';
import { lzmaCompress } from './lzmaEncoder.js';

/**
 * SUPVAN / Katasymbol T50/T80 protocol driver (T50M, T50M Plus, T50M Pro, T50s, T80M, T80M Pro).
 * Ported directly from `khromov/supvan-katasymbol-printer-web-ui`:
 * - `channel.ts` (`CommandChannel`, `vendorCommand`, 64-byte report chunking)
 * - `transport.ts` (`WebHidTransport`, `REPORT_SIZE = 64`, `padReport`)
 * - `families/t5080.ts` (`CMD`, `parseT5080Status`, `RETURN_MAT`, `pageRegister`,
 *   `buildT5080Buffers`, `btChunkT5080Page`, full check/start/bulk/buf_full/poll print loop)
 *
 * Transports:
 * - Web Bluetooth (BLE) primary for Android Chrome (`0000e0ff` / `ffe9` / `ffe1` / `ffea`)
 *   with adaptive framing probe (raw 8B vs 64B zero-padded, W vs WNR, single vs 20B chunks).
 * - WebHID (`navigator.hid`, Vendor ID `0x1820`) for MacBook / Desktop Chrome & Edge.
 * - WebUSB fallback (`0x1820`) when WebHID is unavailable.
 * - Virtual T50M Pro simulator for offline testing.
 */
export const SUPVAN_USB_VENDOR_ID = 0x1820;
export const T50M_PRODUCT_ID = 0x2070;

export const REPORT_SIZE = 64;
export const T5080_HEAD_DOTS = 384; // 48 mm @ 8 dots/mm (203 DPI)
export const PROTOCOL_BUILD_TAG = 'ble-v4';
const BUF_LENGTH = 4096;
const T50M_BUF_LENGTH = 40000;

export const CMD = {
  BUF_FULL: 0x10,
  INQUIRY_STA: 0x11,
  CHECK_DEVICE: 0x12,
  START_PRINT: 0x13,
  STOP_PRINT: 0x14,
  RETURN_MAT: 0x30,
  NEXTFRM_BULK: 0x5c,
  SET_RFID_DATA: 0x5d,
} as const;

export const SUPVAN_BLE_SERVICE_UUIDS = [
  '0000e0ff-3c17-d293-8e48-14fe2e4da212',
  '0000fee7-0000-1000-8000-00805f9b34fb',
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
  '0000ffe0-0000-1000-8000-00805f9b34fb',
  '0000ff00-0000-1000-8000-00805f9b34fb',
  '0000fff0-0000-1000-8000-00805f9b34fb',
  '49535343-fe7d-4ae5-8fa9-9fafd205e455',
  '6e400001-b5a3-f393-e0a9-e50e24dcca9e',
  '0000180f-0000-1000-8000-00805f9b34fb',
  '0000180a-0000-1000-8000-00805f9b34fb',
];

const PREFERRED_WRITE_UUID_HINTS = [
  'ffe9',
  'fec1',
  'ffe2',
  'fff2',
  'ff02',
  '6e400002',
  '49535343-8841',
];

export class PrinterError extends Error {
  constructor(
    message: string,
    public readonly code: 'timeout' | 'cancelled' | 'status' | 'transport' | 'protocol' = 'transport'
  ) {
    super(message);
    this.name = 'PrinterError';
  }
}

export const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(new PrinterError('Cancelled', 'cancelled'));
    const t = setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(t);
        reject(new PrinterError('Cancelled', 'cancelled'));
      },
      { once: true }
    );
  });

export function padReport(data: Uint8Array): Uint8Array<ArrayBuffer> {
  if (data.length === REPORT_SIZE) {
    const out = new Uint8Array(REPORT_SIZE);
    out.set(data);
    return out;
  }
  const out = new Uint8Array(REPORT_SIZE);
  out.set(data.subarray(0, REPORT_SIZE));
  return out;
}

/**
 * The 8-byte "vendor request" framing used by the T50/T80, SP and G families:
 * C0 40 <value hi> <value lo> <command> 00 08 00 [extra hi, extra lo]
 */
export function vendorCommand(command: number, value = 0, extra?: number): Uint8Array<ArrayBuffer> {
  const len = extra === undefined ? 8 : 10;
  const d = new Uint8Array(len);
  d[0] = 0xc0;
  d[1] = 0x40;
  d[2] = (value >> 8) & 0xff;
  d[3] = value & 0xff;
  d[4] = command & 0xff;
  d[5] = 0x00;
  d[6] = 0x08;
  d[7] = 0x00;
  if (extra !== undefined) {
    d[8] = (extra >> 8) & 0xff;
    d[9] = extra & 0xff;
  }
  return d;
}

export interface PrinterStatus {
  raw: Uint8Array;
  bufferFull: boolean;
  busy: boolean;
  printing: boolean;
  coverOpen: boolean;
  charging: boolean;
  pagesPrinted: number;
  errors: string[];
  warnings: string[];
}

export function parseT5080Status(r: Uint8Array): PrinterStatus {
  const b = r.subarray(1, 9);
  const errors: string[] = [];
  const warnings: string[] = [];
  // Same precedence as the official devCheckErrMsg else-if chain
  const chain: [boolean, string, boolean][] = [
    [Boolean(b[2] & 0x08), 'Label cover is open', true],
    [Boolean(b[0] & 0x10), 'Label roll is not installed correctly', true],
    [Boolean(b[0] & 0x02), 'No label detected', true],
    [Boolean(b[0] & 0x08), 'Label not recognized', false],
    [Boolean(b[0] & 0x04), 'Out of labels', true],
    [Boolean(b[0] & 0x40), 'Low battery, please charge', false],
    [Boolean(b[0] & 0x20), 'Check remaining labels', false],
    [Boolean(b[1] & 0x08), 'Print head is too hot', true],
  ];
  const hit = chain.find(([on]) => on);
  if (hit) (hit[2] ? errors : warnings).push(hit[1]);
  return {
    raw: r,
    bufferFull: Boolean(b[0] & 0x01),
    busy: Boolean(b[1] & 0x04),
    printing: Boolean(b[2] & 0x40),
    coverOpen: Boolean(b[2] & 0x08),
    charging: Boolean(b[3] & 0x80),
    pagesPrinted: (b[4] ?? 0) | ((b[5] ?? 0) << 8),
    errors,
    warnings,
  };
}

export interface MediaInfo {
  labelId: number;
  paperType: number;
  lengthMm: number;
  widthMm: number;
  gap: number;
  uuid: string;
  deviceSerial: string;
}

export function parseT5080Media(r: Uint8Array): MediaInfo | null {
  if (r.length < 22) return null;
  const labelId = r[16] | (r[17] << 8);
  const paperType = r[18];
  const lengthMm = r[19];
  const widthMm = r[20];
  const gap = r[21];
  if (widthMm === 0 && lengthMm === 0 && labelId === 0) return null;

  let uuid = '';
  for (let i = 1; i <= 7 && i < r.length; i++) {
    if (r[i] === 0) break;
    uuid += r[i].toString(16).toUpperCase().padStart(2, '0');
  }
  uuid = uuid.padEnd(14, '0');

  let deviceSerial = '';
  for (let i = 40; i <= 55 && i < r.length; i++) {
    if (r[i] === 0) break;
    if (r[i] >= 32 && r[i] <= 126) deviceSerial += String.fromCharCode(r[i]);
  }

  return { labelId, paperType, lengthMm, widthMm, gap, uuid, deviceSerial };
}

export function mediaInfoToRollSpec(media: MediaInfo): LabelRollSpec {
  // Match closest official roll by dimensions (allowing ±2 mm tolerance)
  const matched = T50M_ROLL_CATALOG.find(
    (r) =>
      (Math.abs(r.widthMm - media.widthMm) <= 2 &&
        Math.abs(r.heightMm - media.lengthMm) <= 2) ||
      (Math.abs(r.widthMm - media.lengthMm) <= 2 &&
        Math.abs(r.heightMm - media.widthMm) <= 2)
  );
  if (matched) {
    return {
      ...matched,
      rfidTag: media.uuid && !/^0+$/.test(media.uuid) ? `RF-${media.uuid.slice(0, 8)}` : matched.rfidTag,
    };
  }
  const w = Math.max(12, Math.min(50, media.widthMm || 40));
  const h = Math.max(12, Math.min(120, media.lengthMm || 30));
  return {
    id: `rfid-${w}x${h}-${media.labelId}`,
    rfidTag: media.uuid && !/^0+$/.test(media.uuid) ? `RF-${media.uuid.slice(0, 8)}` : `ID-${media.labelId}`,
    name: `${w} × ${h} mm RFID Roll`,
    widthMm: w,
    heightMm: h,
    printableWidthMm: Math.max(8, w - 4),
    printableHeightMm: Math.max(8, h - 4),
    shape: 'rectangle',
    mediaType: media.paperType === 1 ? 'Clear Transparent PET' : 'Matte White Thermal',
    cornerRadiusMm: 2,
    backgroundHex: '#FFFFFF',
    borderHex: '#CBD2DA',
    notes: `Auto-read from printer (Label ID ${media.labelId}, gap ${media.gap} mm)`,
  };
}

/** Page register byte pair (PAGE_REG_BITS.toByteArray with deviceType 0). */
export function pageRegister(opts: {
  pageStart: boolean;
  pageEnd: boolean;
  printEnd: boolean;
  density: number;
  mat: number;
}): [number, number] {
  let b0 = 0;
  if (opts.pageStart) b0 |= 0x02;
  if (opts.pageEnd) b0 |= 0x04;
  if (opts.printEnd) b0 |= 0x08;
  const b1 = ((opts.mat << 6) | ((opts.density & 0x0f) << 2)) & 0xff;
  return [b0 & 0x0f, b1];
}

export interface Grid {
  width: number;
  height: number;
  /** Row-major 0 (white) or 1 (black/burned) dots. */
  data: Uint8Array;
}

export function rotateGrid(g: Grid, deg: -90 | 90 | 180): Grid {
  if (deg === 180) {
    const out = new Uint8Array(g.width * g.height);
    for (let y = 0; y < g.height; y++) {
      for (let x = 0; x < g.width; x++) {
        out[(g.height - 1 - y) * g.width + (g.width - 1 - x)] = g.data[y * g.width + x];
      }
    }
    return { width: g.width, height: g.height, data: out };
  }
  if (deg === -90) {
    // Counter-clockwise 90°: (x, y) -> (y, width - 1 - x)
    const outW = g.height;
    const outH = g.width;
    const out = new Uint8Array(outW * outH);
    for (let y = 0; y < g.height; y++) {
      for (let x = 0; x < g.width; x++) {
        const nx = y;
        const ny = g.width - 1 - x;
        out[ny * outW + nx] = g.data[y * g.width + x];
      }
    }
    return { width: outW, height: outH, data: out };
  }
  // Clockwise 90°: (x, y) -> (height - 1 - y, x)
  const outW = g.height;
  const outH = g.width;
  const out = new Uint8Array(outW * outH);
  for (let y = 0; y < g.height; y++) {
    for (let x = 0; x < g.width; x++) {
      const nx = g.height - 1 - y;
      const ny = x;
      out[ny * outW + nx] = g.data[y * g.width + x];
    }
  }
  return { width: outW, height: outH, data: out };
}

export function cropRowsCentered(g: Grid, targetHeight: number): Grid {
  if (g.height === targetHeight) return g;
  const out = new Uint8Array(g.width * targetHeight);
  const srcStartY = g.height > targetHeight ? Math.floor((g.height - targetHeight) / 2) : 0;
  const dstStartY = g.height < targetHeight ? Math.floor((targetHeight - g.height) / 2) : 0;
  const copyRows = Math.min(g.height, targetHeight);
  for (let y = 0; y < copyRows; y++) {
    const srcOff = (srcStartY + y) * g.width;
    const dstOff = (dstStartY + y) * g.width;
    out.set(g.data.subarray(srcOff, srcOff + g.width), dstOff);
  }
  return { width: g.width, height: targetHeight, data: out };
}

export function packColumns(g: Grid): { data: Uint8Array; columns: number; bytesPerColumn: number } {
  const bytesPerColumn = Math.ceil(g.height / 8);
  const columns = g.width;
  const data = new Uint8Array(columns * bytesPerColumn);
  for (let x = 0; x < columns; x++) {
    const colBase = x * bytesPerColumn;
    for (let y = 0; y < g.height; y++) {
      if (g.data[y * g.width + x]) {
        data[colBase + (y >> 3)] |= 1 << (y & 7);
      }
    }
  }
  return { data, columns, bytesPerColumn };
}

export interface T5080Buffers {
  buffers: Uint8Array[];
  columns: number;
  bytesPerColumn: number;
}

export function mapDensityToLevel(density: PrintDensity): number {
  switch (density) {
    case 'light':
      return 2;
    case 'medium':
      return 4;
    case 'dark':
      return 7;
  }
}

/** Build raw T50/T80 print buffers (14-byte header + column data, checksummed). */
export function buildT5080Buffers(opts: {
  pixelGrid: Uint8Array;
  widthDots: number;
  heightDots: number;
  pageStart?: boolean;
  pageEnd?: boolean;
  printEnd?: boolean;
  density: number;
  mat: number;
  bufferLength?: number;
}): T5080Buffers {
  const bufferLength = opts.bufferLength ?? BUF_LENGTH;
  let g: Grid = {
    width: opts.widthDots,
    height: opts.heightDots,
    data: opts.pixelGrid,
  };
  // Standard T5080 raster orientation: rotate -90° onto 384-dot printhead
  g = rotateGrid(g, -90);
  g = cropRowsCentered(g, T5080_HEAD_DOTS);

  const packed = packColumns(g);
  const { bytesPerColumn, columns } = packed;
  const maxCols = Math.max(1, Math.floor((bufferLength - 22) / bytesPerColumn));
  const buffers: Uint8Array[] = [];

  const totalBuffers = Math.max(1, Math.ceil(columns / maxCols));
  for (let idx = 0; idx < totalBuffers; idx++) {
    const startCol = idx * maxCols;
    const cols = Math.min(maxCols, columns - startCol);
    const len = cols * bytesPerColumn + 14;
    const buf = new Uint8Array(bufferLength);
    const [reg0, reg1] = pageRegister({
      pageStart: idx === 0 && (opts.pageStart ?? true),
      pageEnd: idx === totalBuffers - 1 && (opts.pageEnd ?? true),
      printEnd: idx === totalBuffers - 1 && (opts.printEnd ?? true),
      density: opts.density,
      mat: opts.mat,
    });
    buf[2] = reg0;
    buf[3] = reg1;
    buf[4] = cols & 0xff;
    buf[5] = (cols >> 8) & 0xff;
    buf[6] = bytesPerColumn & 0xff;
    buf[8] = 1;
    buf[10] = 1;
    buf[12] = 0;
    buf[13] = 0;

    const srcOff = startCol * bytesPerColumn;
    buf.set(packed.data.subarray(srcOff, srcOff + cols * bytesPerColumn), 14);

    // Exact T5080 checksum: sum(buf[2..13]) + sum(buf[(k+1)*256 - 1])
    let sum = 0;
    for (let i = 2; i < 14; i++) sum += buf[i];
    const blocks = Math.floor(len / 256);
    for (let k = 0; k < blocks; k++) {
      sum += buf[(k + 1) * 256 - 1];
    }
    sum &= 0xffff;
    buf[0] = sum & 0xff;
    buf[1] = (sum >> 8) & 0xff;

    buffers.push(buf);
  }

  return { buffers, columns, bytesPerColumn };
}

export function compressT5080Buffer(buf: Uint8Array): Uint8Array<ArrayBuffer> {
  const arr = lzmaCompress(buf, 9);
  const out = new Uint8Array(arr.length);
  for (let i = 0; i < arr.length; i++) out[i] = arr[i] & 0xff;
  return out;
}

export interface T5080EncodedChunk {
  data: Uint8Array<ArrayBuffer>;
  speed: number;
}

export type BleChunkMode = 'one-stream' | 'single-buf' | 'merged-51' | 'merged';

const BLE_CHUNK_MODE_KEY = 't50m_ble_chunk_mode';

export const BLE_CHUNK_MODE_OPTIONS: ReadonlyArray<{
  id: BleChunkMode;
  label: string;
  desc: string;
}> = [
  { id: 'one-stream', label: '1 Stream', desc: 'Single LZMA chunk (≤8 bufs, spd=51)' },
  { id: 'single-buf', label: '1 Buf / Chunk', desc: '4 KB per chunk (USB-style, spd=51)' },
  { id: 'merged-51', label: 'Merged ≤2 KB', desc: 'Max 4 frames/chunk, spd=51' },
  { id: 'merged', label: 'Legacy ≤4 KB', desc: 'Original split, spd=n*6+3' },
];

export function getBleChunkMode(): BleChunkMode {
  try {
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(BLE_CHUNK_MODE_KEY) : null;
    if (
      saved === 'one-stream' ||
      saved === 'single-buf' ||
      saved === 'merged-51' ||
      saved === 'merged'
    ) {
      return saved;
    }
  } catch {
    // Ignore storage access errors
  }
  return 'one-stream';
}

export function setBleChunkMode(mode: BleChunkMode): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(BLE_CHUNK_MODE_KEY, mode);
    }
  } catch {
    // Ignore storage access errors
  }
}

/**
 * Compress T5080 page buffers into LZMA chunks.
 * Supports selectable BLE chunking modes for hardware compatibility on T50M Pro (`T50ProJ`).
 */
export function encodeT5080PageChunks(
  buffers: Uint8Array[],
  useBtChunking: boolean,
  mode: BleChunkMode = 'one-stream'
): T5080EncodedChunk[] {
  if (!useBtChunking || mode === 'single-buf') {
    return buffers.map((buf) => ({
      data: compressT5080Buffer(buf),
      speed: 51,
    }));
  }

  if (mode === 'one-stream') {
    const out: T5080EncodedChunk[] = [];
    for (let offset = 0; offset < buffers.length; offset += 8) {
      const n = Math.min(8, buffers.length - offset);
      const merged = new Uint8Array(n * buffers[offset].length);
      for (let i = 0; i < n; i++) merged.set(buffers[offset + i], i * buffers[offset].length);
      out.push({
        data: compressT5080Buffer(merged),
        speed: 51,
      });
    }
    return out;
  }

  const maxCompBytes = mode === 'merged-51' ? 2000 : 4000;
  const fixedSpeed51 = mode === 'merged-51';
  const out: T5080EncodedChunk[] = [];
  let offset = 0;
  let firstN = 0;
  while (offset < buffers.length) {
    const maxN = Math.min(8, buffers.length - offset);
    let chosen: Uint8Array<ArrayBuffer> | null = null;
    let chosenN = 1;
    for (let n = maxN; n >= 1; n--) {
      const merged = new Uint8Array(n * buffers[offset].length);
      for (let i = 0; i < n; i++) merged.set(buffers[offset + i], i * buffers[offset].length);
      const comp = compressT5080Buffer(merged);
      if (comp.length <= maxCompBytes || n === 1) {
        chosen = comp;
        chosenN = n;
        break;
      }
    }
    if (offset === 0) firstN = chosenN;
    out.push({
      data: chosen ?? compressT5080Buffer(buffers[offset]),
      speed: fixedSpeed51 || firstN >= buffers.length ? 51 : firstN * 6 + 3,
    });
    offset += chosenN;
  }
  return out;
}

/** Convenience helper used by PrintJobSheet to display real T5080 LZMA payload size. */
export function estimateT5080CompressedBytes(
  pixelGrid: Uint8Array,
  widthDots: number,
  heightDots: number,
  settings: PrintJobSettings
): number {
  const { buffers } = buildT5080Buffers({
    pixelGrid,
    widthDots,
    heightDots,
    density: mapDensityToLevel(settings.density),
    mat: 0,
    bufferLength: BUF_LENGTH,
  });
  const chunks = encodeT5080PageChunks(buffers, true);
  return chunks.reduce((acc, c) => acc + c.data.length, 0);
}

/**
 * Minimal report-level transport (matches `khromov/supvan-katasymbol-printer-web-ui/src/lib/printer/transport.ts`).
 */
export interface Transport {
  readonly productId: number;
  readonly vendorId: number;
  readonly productName: string;
  sendReport(data: Uint8Array): Promise<void>;
  onReport(listener: (data: Uint8Array) => void): () => void;
  close(): Promise<void>;
}

interface HidInputReportEventLike {
  data: DataView;
}

interface HidDeviceLike {
  productId: number;
  vendorId: number;
  productName: string;
  opened: boolean;
  open: () => Promise<void>;
  close: () => Promise<void>;
  sendReport: (reportId: number, data: BufferSource) => Promise<void>;
  addEventListener: (type: string, listener: (e: HidInputReportEventLike) => void) => void;
  removeEventListener: (type: string, listener: (e: HidInputReportEventLike) => void) => void;
}

export class WebHidTransport implements Transport {
  private listeners = new Set<(data: Uint8Array) => void>();
  private handler = (e: HidInputReportEventLike) => {
    const data = new Uint8Array(e.data.buffer, e.data.byteOffset, e.data.byteLength).slice();
    for (const l of this.listeners) l(data);
  };

  constructor(readonly device: HidDeviceLike) {
    device.addEventListener('inputreport', this.handler);
  }

  get productId() {
    return this.device.productId;
  }
  get vendorId() {
    return this.device.vendorId;
  }
  get productName() {
    return this.device.productName;
  }

  static async open(device: HidDeviceLike): Promise<WebHidTransport> {
    if (!device.opened) await device.open();
    return new WebHidTransport(device);
  }

  async sendReport(data: Uint8Array) {
    await this.device.sendReport(0, padReport(data));
  }

  onReport(listener: (data: Uint8Array) => void) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  async close() {
    this.device.removeEventListener('inputreport', this.handler);
    this.listeners.clear();
    if (this.device.opened) await this.device.close();
  }
}

/**
 * Serialized request/response channel (matches `channel.ts`).
 */
export class CommandChannel {
  private queue: Promise<unknown> = Promise.resolve();
  private waiter: ((d: Uint8Array) => void) | null = null;
  private unsubscribe: () => void;
  private drainBeforeNext = false;

  constructor(readonly transport: Transport) {
    this.unsubscribe = transport.onReport((d) => {
      const w = this.waiter;
      this.waiter = null;
      w?.(d);
    });
  }

  dispose() {
    this.unsubscribe();
  }

  request(reports: Uint8Array[], timeoutMs = 5000): Promise<Uint8Array> {
    const run = async () => {
      if (this.drainBeforeNext) {
        this.drainBeforeNext = false;
        await sleep(300);
      }
      let timer: ReturnType<typeof setTimeout> | undefined;
      const response = new Promise<Uint8Array>((resolve, reject) => {
        timer = setTimeout(() => {
          this.waiter = null;
          this.drainBeforeNext = true;
          reject(new PrinterError('Printer did not respond', 'timeout'));
        }, timeoutMs);
        this.waiter = (d) => {
          clearTimeout(timer);
          resolve(d);
        };
      });
      try {
        for (const r of reports) {
          await this.transport.sendReport(r);
        }
      } catch (e) {
        clearTimeout(timer);
        this.waiter = null;
        response.catch(() => {});
        throw e;
      }
      return response;
    };
    const p = this.queue.then(run, run);
    this.queue = p.catch(() => {});
    return p;
  }

  send(reports: Uint8Array[]): Promise<void> {
    const run = async () => {
      for (const r of reports) await this.transport.sendReport(r);
    };
    const p = this.queue.then(run, run);
    this.queue = p.catch(() => {});
    return p;
  }

  static chunk(data: Uint8Array | number[]): Uint8Array<ArrayBuffer>[] {
    const bytes = data instanceof Uint8Array ? data : Uint8Array.from(data, (b) => b & 0xff);
    const out: Uint8Array<ArrayBuffer>[] = [];
    for (let i = 0; i < bytes.length; i += REPORT_SIZE) {
      const r = new Uint8Array(REPORT_SIZE);
      r.set(bytes.subarray(i, i + REPORT_SIZE));
      out.push(r);
    }
    return out;
  }
}

export interface BleGattCharInfo {
  serviceUuid: string;
  uuid: string;
  props: string[];
}

export interface ProtocolLogEntry {
  dir: 'TX' | 'RX' | 'INFO';
  label: string;
  hex: string;
}

export interface BleDiagnostics {
  deviceName: string;
  selectedWriteUuid: string | null;
  selectedNotifyUuid: string | null;
  activeProfileLabel: string | null;
  discoveredChars: BleGattCharInfo[];
  rxPacketCount: number;
  txBytesSent: number;
  logs: ProtocolLogEntry[];
}

export function bytesToHex(bytes: Uint8Array, maxBytes = 24): string {
  const slice = bytes.subarray(0, maxBytes);
  const hex = Array.from(slice, (b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' ');
  return bytes.length > maxBytes ? `${hex} … (+${bytes.length - maxBytes}B)` : hex;
}

export interface PrintJobInput {
  pixelGrid: Uint8Array;
  widthDots: number;
  heightDots: number;
  settings: PrintJobSettings;
  onStatus?: (message: string, currentCopy: number, totalCopies: number) => void;
  signal?: AbortSignal;
}

export interface PrintJobResult {
  bytesSent: number;
  rxDelta: number;
  chunksSent: number;
  statusMessage: string;
}

export interface ConnectedPrinterSession {
  transport: PrinterTransportMode;
  deviceName: string;
  firmwareVersion: string;
  batteryPercent: number;
  coverClosed: boolean;
  detectedRoll: LabelRollSpec;
  printLabel: (job: PrintJobInput) => Promise<PrintJobResult>;
  readMaterialRoll: () => Promise<LabelRollSpec>;
  getDiagnostics: () => BleDiagnostics | null;
  probeProtocol: () => Promise<BleDiagnostics | null>;
  disconnect: () => Promise<void>;
}

export interface BrowserTransportCapabilities {
  bleSupported: boolean;
  hidSupported: boolean;
  usbSupported: boolean;
  isSecureContext: boolean;
  isSamsungInternet: boolean;
}

export function getBrowserTransportCapabilities(): BrowserTransportCapabilities {
  const nav =
    typeof navigator !== 'undefined'
      ? (navigator as Navigator & { bluetooth?: unknown; hid?: unknown; usb?: unknown })
      : undefined;
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  return {
    bleSupported: Boolean(nav && 'bluetooth' in nav && nav.bluetooth),
    hidSupported: Boolean(nav && 'hid' in nav && nav.hid),
    usbSupported: Boolean(nav && 'usb' in nav && nav.usb),
    isSecureContext: typeof window !== 'undefined' ? window.isSecureContext : false,
    isSamsungInternet: /SamsungBrowser/i.test(ua),
  };
}

/**
 * Shared T50/T80 print sequence matching `khromov/supvan-katasymbol-printer-web-ui/src/lib/printer/families/t5080.ts`.
 */
async function executeT5080PrintSequence(opts: {
  job: PrintJobInput;
  bufferLength: number;
  useBtChunking: boolean;
  paperType: number;
  sendCommand: (cmd: number, value?: number, extra?: number, timeoutMs?: number) => Promise<Uint8Array>;
  sendBulk: (chunk: Uint8Array<ArrayBuffer>, speed: number) => Promise<void>;
  getRxCount: () => number;
  onLog: (entry: ProtocolLogEntry) => void;
}): Promise<PrintJobResult> {
  const { job, bufferLength, useBtChunking, paperType, sendCommand, sendBulk, getRxCount, onLog } = opts;
  const totalCopies = Math.max(1, Math.min(99, job.settings.copies));
  const rxBefore = getRxCount();
  let bytesSent = 0;
  let chunksSent = 0;
  let startedPrinting = false;

  try {
    // 1. CHECK_DEVICE (0x12)
    job.onStatus?.('Checking printer status...', 0, totalCopies);
    await sendCommand(CMD.CHECK_DEVICE, 0, undefined, 2500);

    // 2. Poll INQUIRY_STA (0x11) until !busy (up to 20 tries @ 500 ms)
    let readyStatus: PrinterStatus | null = null;
    for (let i = 0; i < 20; i++) {
      const r = await sendCommand(CMD.INQUIRY_STA, 0, undefined, 2500);
      const st = parseT5080Status(r);
      readyStatus = st;
      if (!st.busy) break;
      await sleep(500, job.signal);
    }

    if (readyStatus) {
      if (readyStatus.errors.length > 0) {
        throw new PrinterError(readyStatus.errors[0], 'status');
      }
      if (readyStatus.printing) {
        throw new PrinterError('Printer is already printing another job.', 'status');
      }
      if (readyStatus.warnings.length > 0) {
        onLog({ dir: 'INFO', label: 'WARN', hex: readyStatus.warnings[0] });
      }
    }

    // 3. START_PRINT (0x13, value = 1)
    job.onStatus?.('Starting print job...', 1, totalCopies);
    await sendCommand(CMD.START_PRINT, 1, undefined, 3000);
    startedPrinting = true;

    // 4. Stream each copy's compressed T5080 buffers
    const densityLevel = mapDensityToLevel(job.settings.density);
    for (let copy = 1; copy <= totalCopies; copy++) {
      const isLast = copy === totalCopies;
      job.onStatus?.(`Sending copy ${copy} of ${totalCopies}...`, copy, totalCopies);

      const { buffers } = buildT5080Buffers({
        pixelGrid: job.pixelGrid,
        widthDots: job.widthDots,
        heightDots: job.heightDots,
        pageStart: true,
        pageEnd: true,
        printEnd: isLast,
        density: densityLevel,
        mat: paperType,
        bufferLength,
      });
      const chunks = encodeT5080PageChunks(buffers, useBtChunking);

      if (copy > 1) {
        for (let t = 0; t < 60; t++) {
          const r = await sendCommand(CMD.INQUIRY_STA, 0, undefined, 2500);
          const st = parseT5080Status(r);
          if (!st.printing) throw new PrinterError('Printer stopped unexpectedly.', 'status');
          if (!st.bufferFull) break;
          await sleep(100, job.signal);
        }
      }

      for (let ci = 0; ci < chunks.length; ci++) {
        const chunk = chunks[ci];
        // Wait for buffer space
        for (let t = 0; t < 60; t++) {
          const r = await sendCommand(CMD.INQUIRY_STA, 0, undefined, 2500);
          const st = parseT5080Status(r);
          if (st.errors.length > 0) throw new PrinterError(st.errors[0], 'status');
          if (!st.bufferFull) break;
          await sleep(20, job.signal);
        }

        // NEXTFRM_BULK (0x5C, value = chunk.length)
        await sendCommand(CMD.NEXTFRM_BULK, chunk.data.length, undefined, 3000);
        await sleep(100, job.signal);

        // Send LZMA stream bytes
        bytesSent += chunk.data.length;
        chunksSent++;
        await sendBulk(chunk.data, chunk.speed);
        await sleep(100, job.signal);

        // BUF_FULL (0x10, value = chunk.length, extra = speed)
        await sendCommand(CMD.BUF_FULL, chunk.data.length, chunk.speed, 3000);
        await sleep(100, job.signal);
      }
    }

    // 5. Poll INQUIRY_STA until !printing (up to 240 tries @ 500 ms)
    job.onStatus?.('Waiting for printer to finish...', totalCopies, totalCopies);
    for (let i = 0; i < 240; i++) {
      await sleep(500, job.signal);
      const r = await sendCommand(CMD.INQUIRY_STA, 0, undefined, 2500);
      const st = parseT5080Status(r);
      if (st.errors.length > 0) throw new PrinterError(st.errors[0], 'status');
      if (!st.printing) break;
    }

    const rxDelta = getRxCount() - rxBefore;
    return {
      bytesSent,
      rxDelta,
      chunksSent,
      statusMessage: `Printed ${totalCopies} ${totalCopies === 1 ? 'label' : 'labels'} (${bytesSent} B LZMA, ${rxDelta} replies).`,
    };
  } catch (err) {
    if (startedPrinting) {
      try {
        await sendCommand(CMD.STOP_PRINT, 0, undefined, 1500);
      } catch {
        // Best-effort abort
      }
    }
    throw err;
  }
}

export interface BleConnectOptions {
  acceptAllDevices?: boolean;
}

interface BleCharLike {
  uuid: string;
  properties: {
    read?: boolean;
    write?: boolean;
    writeWithoutResponse?: boolean;
    notify?: boolean;
  };
  readValue?: () => Promise<DataView>;
  writeValue?: (v: BufferSource) => Promise<void>;
  writeValueWithResponse?: (v: BufferSource) => Promise<void>;
  writeValueWithoutResponse?: (v: BufferSource) => Promise<void>;
  startNotifications?: () => Promise<unknown>;
  addEventListener?: (evt: string, fn: (e: Event) => void) => void;
}

export const BT_CMD = {
  ...CMD,
  RD_DEV_NAME: 0x16,
  READ_REV: 0x17,
  READ_FWVER: 0xc5,
} as const;

const sum16 = (b: Uint8Array, from: number, to: number): number => {
  let s = 0;
  for (let i = from; i < to; i++) s += b[i];
  return s & 0xffff;
};

/** 16-byte BT command frame: 7E 5A 0C 00 10 01 AA <cmd> <sum LE> 00 01 <a LE16> <b LE16>. */
export function btCommandFrame(cmd: number, a = 0, b = 0): Uint8Array<ArrayBuffer> {
  const f = new Uint8Array(16);
  f.set([
    0x7e,
    0x5a,
    0x0c,
    0x00,
    0x10,
    0x01,
    0xaa,
    cmd & 0xff,
    0x00,
    0x00,
    0x00,
    0x01,
    a & 0xff,
    (a >> 8) & 0xff,
    b & 0xff,
    (b >> 8) & 0xff,
  ]);
  const s = sum16(f, 10, 16);
  f[8] = s & 0xff;
  f[9] = (s >> 8) & 0xff;
  return f;
}

/**
 * Split an LZMA stream into 512-byte BT data frames:
 * 7E 5A FC 01 10 02 | AA BB <sum LE> <index> <count> <500 data bytes>, sum over index..end.
 */
export function btDataFrames(stream: Uint8Array): Uint8Array<ArrayBuffer>[] {
  const count = Math.ceil(stream.length / 500);
  const frames: Uint8Array<ArrayBuffer>[] = [];
  for (let i = 0; i < count; i++) {
    const f = new Uint8Array(512);
    f.set([0x7e, 0x5a, 0xfc, 0x01, 0x10, 0x02, 0xaa, 0xbb]);
    f[10] = i & 0xff;
    f[11] = count & 0xff;
    f.set(stream.subarray(i * 500, Math.min(stream.length, (i + 1) * 500)), 12);
    const s = sum16(f, 10, 512);
    f[8] = s & 0xff;
    f[9] = (s >> 8) & 0xff;
    frames.push(f);
  }
  return frames;
}

/** Status block of a 7E 5A reply frame ([14..21]) mapped to USB report bytes ([1..8]). */
function asUsbReportFromBtFrame(frame: Uint8Array): Uint8Array {
  const r = new Uint8Array(64);
  r.set(frame.subarray(14, 22), 1);
  return r;
}

/** Battery bars (0..4) from INQUIRY voltage (one- or two-cell scale), mapped to %. */
function btBatteryPercentFromVoltage(volts: number): number {
  const steps = volts < 5 ? [3.7, 3.8, 3.9, 3.95] : [6.8, 7.4, 7.6, 7.88];
  const bars = steps.filter((s) => volts > s).length;
  return [10, 25, 50, 75, 100][bars] ?? 100;
}

/** Official devCheckErrMsg for Bluetooth printing: every condition aborts the job. */
function btPrintErrors(s: PrinterStatus): string | null {
  const b = s.raw.subarray(1, 9);
  if (b[1] & 0x08) return 'Print head is too hot';
  if (b[2] & 0x08) return 'Label cover is open';
  if (b[0] & 0x10) return 'Label roll is not installed correctly';
  if (b[0] & 0x20) return 'Check remaining labels';
  if (b[0] & 0x02) return 'No label detected';
  if (b[0] & 0x08) return 'Label not recognized';
  if (b[0] & 0x04) return 'Out of labels';
  return null;
}

/** Parse RETURN_MAT 7E 5A reply (data starts at [22], i.e. USB offset + 21). */
function parseBtMediaFrame(f: Uint8Array): MediaInfo | null {
  if (f.length < 43) return null;
  const at = (usbOffset: number) => f[usbOffset + 21] ?? 0;
  const labelId = at(16) | (at(17) << 8);
  const paperType = at(18);
  const lengthMm = at(19);
  const widthMm = at(20);
  const rawGap = at(21);
  if (widthMm === 0 && lengthMm === 0 && labelId === 0) return null;

  const uuidBytes: number[] = [];
  for (let i = 1; i <= 7 && at(i); i++) uuidBytes.push(at(i));
  const uuid = uuidBytes
    .map((b) => b.toString(16).toUpperCase().padStart(2, '0'))
    .join('')
    .padEnd(14, '0');

  return {
    labelId,
    paperType,
    lengthMm,
    widthMm,
    gap: rawGap > 8 ? 3 : rawGap,
    uuid,
    deviceSerial: '',
  };
}

/**
 * Reassembles 7E 5A frames arriving across multiple BLE notification chunks.
 * Matches replies to their request by echoed command byte at index [7].
 */
class BtFrameDecoder {
  private pending = new Uint8Array(0);
  private frames: Uint8Array[] = [];
  private wake: (() => void) | null = null;
  private onFrameCallback?: (f: Uint8Array) => void;

  constructor(onFrame?: (f: Uint8Array) => void) {
    this.onFrameCallback = onFrame;
  }

  receive(chunk: Uint8Array) {
    const buf = new Uint8Array(this.pending.length + chunk.length);
    buf.set(this.pending);
    buf.set(chunk, this.pending.length);
    let i = 0;
    for (;;) {
      while (i + 1 < buf.length && !(buf[i] === 0x7e && buf[i + 1] === 0x5a)) i++;
      if (i + 4 > buf.length) break;
      const total = (buf[i + 2] | (buf[i + 3] << 8)) + 4;
      if (total < 8 || total > 2048) {
        i++;
        continue;
      }
      if (i + total > buf.length) break;
      const frame = buf.slice(i, i + total);
      this.frames.push(frame);
      this.onFrameCallback?.(frame);
      i += total;
    }
    this.pending = buf.slice(i);
    this.wake?.();
  }

  clear() {
    this.frames = [];
    this.pending = new Uint8Array(0);
  }

  async next(
    match: (f: Uint8Array) => boolean,
    timeoutMs: number,
    signal?: AbortSignal
  ): Promise<Uint8Array | null> {
    const deadline = Date.now() + timeoutMs;
    for (;;) {
      while (this.frames.length) {
        const f = this.frames.shift()!;
        if (match(f)) return f;
      }
      const left = deadline - Date.now();
      if (left <= 0) return null;
      if (signal?.aborted) throw new PrinterError('Cancelled', 'cancelled');
      await new Promise<void>((resolve) => {
        const done = () => {
          clearTimeout(t);
          signal?.removeEventListener('abort', done);
          resolve();
        };
        const t = setTimeout(done, left);
        this.wake = done;
        signal?.addEventListener('abort', done, { once: true });
      });
      this.wake = null;
      if (signal?.aborted) throw new PrinterError('Cancelled', 'cancelled');
    }
  }
}

interface BleWriteProfile {
  char: BleCharLike;
  protocol: 'bt7e5a' | 'usb-c040';
  framing: 'raw' | 'pad64';
  preferAck: boolean;
  label: string;
}

export async function connectBlePrinter(
  options: BleConnectOptions = {}
): Promise<ConnectedPrinterSession> {
  const nav = navigator as Navigator & {
    bluetooth?: {
      requestDevice: (options: Record<string, unknown>) => Promise<{
        name?: string;
        gatt?: {
          connected: boolean;
          connect: () => Promise<{
            getPrimaryServices: () => Promise<
              Array<{
                uuid: string;
                getCharacteristics: () => Promise<BleCharLike[]>;
              }>
            >;
          }>;
          disconnect: () => void;
        };
      }>;
    };
  };

  if (!nav.bluetooth) {
    throw new Error(
      'Web Bluetooth is unavailable in this browser. Open this link in Google Chrome for Android (not Samsung Internet or an in-app browser) over HTTPS.'
    );
  }

  let device;
  try {
    device = await nav.bluetooth.requestDevice(
      options.acceptAllDevices
        ? {
            acceptAllDevices: true,
            optionalServices: SUPVAN_BLE_SERVICE_UUIDS,
          }
        : {
            filters: [
              { services: ['0000e0ff-3c17-d293-8e48-14fe2e4da212'] },
              { services: ['e7810a71-73ae-499d-8c15-faa9aef0c3f2'] },
              { services: ['0000ffe0-0000-1000-8000-00805f9b34fb'] },
              { namePrefix: 'T50' },
              { namePrefix: 'T5' },
              { namePrefix: 'T0' },
              { namePrefix: 'T8' },
              { namePrefix: 'SUPVAN' },
              { namePrefix: 'SPV' },
              { namePrefix: 'Katasymbol' },
              { namePrefix: 'E1' },
              { namePrefix: 'TP' },
            ],
            optionalServices: SUPVAN_BLE_SERVICE_UUIDS,
          }
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/cancelled|canceled/i.test(msg)) {
      throw new Error(
        'No printer selected. If your T50M Pro did not appear in the list, tap "Scan All Nearby Devices" below or close the Katasymbol app first.'
      );
    }
    throw new Error(`Bluetooth scan failed: ${msg}`);
  }

  if (!device.gatt) {
    throw new Error('Selected Bluetooth device does not expose GATT services.');
  }

  const server = await device.gatt.connect();
  const services = await server.getPrimaryServices();

  let writeChar: BleCharLike | null = null;
  let fallbackWriteChar: BleCharLike | null = null;
  const allWriteChars: BleCharLike[] = [];
  const notifyUuids: string[] = [];
  let batteryPercent = 88;
  let coverClosed = true;
  let detectedPaperType = 0;
  let lastNotifyPayload: Uint8Array<ArrayBuffer> = new Uint8Array(0);
  let rxPacketCount = 0;
  let txBytesSent = 0;
  let activeProfile: BleWriteProfile | null = null;
  let rxWaiter: ((d: Uint8Array<ArrayBuffer>) => void) | null = null;

  const discoveredServiceIds: string[] = [];
  const discoveredChars: BleGattCharInfo[] = [];
  const logs: ProtocolLogEntry[] = [];

  const pushLog = (entry: ProtocolLogEntry) => {
    logs.push(entry);
    if (logs.length > 240) logs.shift();
  };
  let suppressPollLog = false;
  let lastLoggedStaKey = '';
  let jobStartMs = 0;
  let jobMinMv = Number.POSITIVE_INFINITY;
  let jobMaxTmp = 0;
  let jobLastMv = 0;
  let jobLastTmp = 0;

  for (const service of services) {
    discoveredServiceIds.push(service.uuid.slice(0, 8));
    let chars: BleCharLike[] = [];
    try {
      chars = await service.getCharacteristics();
    } catch {
      continue;
    }

    for (const ch of chars) {
      const uuidLower = ch.uuid.toLowerCase();
      const props: string[] = [];
      if (ch.properties.read) props.push('R');
      if (ch.properties.write) props.push('W');
      if (ch.properties.writeWithoutResponse) props.push('WNR');
      if (ch.properties.notify) props.push('N');
      discoveredChars.push({
        serviceUuid: service.uuid,
        uuid: ch.uuid,
        props,
      });

      if (uuidLower.includes('2a19') && ch.properties.read && ch.readValue) {
        try {
          const val = await ch.readValue();
          if (val.byteLength >= 1) batteryPercent = val.getUint8(0);
        } catch {
          // Ignore battery read failure
        }
      }

      if (ch.properties.writeWithoutResponse || ch.properties.write) {
        allWriteChars.push(ch);
        if (PREFERRED_WRITE_UUID_HINTS.some((hint) => uuidLower.includes(hint))) {
          if (!writeChar || uuidLower.includes('ffe9') || uuidLower.includes('fec1')) {
            writeChar = ch;
          }
        } else if (!fallbackWriteChar) {
          fallbackWriteChar = ch;
        }
      }

      if (ch.properties.notify && ch.startNotifications && ch.addEventListener) {
        try {
          await ch.startNotifications();
          notifyUuids.push(ch.uuid);
          ch.addEventListener('characteristicvaluechanged', (ev: Event) => {
            const target = ev.target as { value?: DataView };
            if (!target.value) return;
            const view = target.value;
            const copy = new Uint8Array(view.byteLength);
            copy.set(new Uint8Array(view.buffer, view.byteOffset, view.byteLength));
            lastNotifyPayload = copy;
            rxPacketCount++;
            if (!suppressPollLog) {
              pushLog({
                dir: 'RX',
                label: ch.uuid.slice(4, 8),
                hex: bytesToHex(copy),
              });
            }
            decoder.receive(copy);
            const w = rxWaiter;
            rxWaiter = null;
            w?.(copy);
          });
        } catch {
          pushLog({ dir: 'INFO', label: 'notify-err', hex: ch.uuid.slice(4, 8) });
        }
      }
    }
  }

  // Sort write chars so `ffe9` is tried before `ffe1`
  allWriteChars.sort((a, b) => {
    const aPref = a.uuid.toLowerCase().includes('ffe9') ? 0 : 1;
    const bPref = b.uuid.toLowerCase().includes('ffe9') ? 0 : 1;
    return aPref - bPref;
  });

  const defaultWriteChar = writeChar ?? fallbackWriteChar;
  if (!defaultWriteChar) {
    device.gatt.disconnect();
    const svcList = discoveredServiceIds.length > 0 ? discoveredServiceIds.join(', ') : 'none';
    throw new Error(
      `Connected to "${device.name || 'device'}", but no writable print characteristic was found (services: ${svcList}). Your printer may be using Classic Bluetooth instead of BLE.`
    );
  }

  const deviceName = device.name || 'SUPVAN T50M Pro (BLE)';
  const decoder = new BtFrameDecoder();
  let commandQueue: Promise<unknown> = Promise.resolve();
  let resolvedDeviceName = deviceName;

  const serializeBle = <T,>(run: () => Promise<T>): Promise<T> => {
    const p = commandQueue.then(run, run);
    commandQueue = p.catch(() => {});
    return p;
  };

  const writePiece = async (
    targetChar: BleCharLike,
    piece: Uint8Array<ArrayBuffer>,
    preferAck: boolean
  ) => {
    const sendSingle = async (data: Uint8Array<ArrayBuffer>) => {
      if (preferAck && targetChar.properties.write) {
        if (targetChar.writeValueWithResponse) {
          await targetChar.writeValueWithResponse(data);
        } else if (targetChar.writeValue) {
          await targetChar.writeValue(data);
        }
      } else if (targetChar.properties.writeWithoutResponse && targetChar.writeValueWithoutResponse) {
        await targetChar.writeValueWithoutResponse(data);
      } else if (targetChar.writeValueWithResponse) {
        await targetChar.writeValueWithResponse(data);
      } else if (targetChar.writeValue) {
        await targetChar.writeValue(data);
      }
    };

    try {
      await sendSingle(piece);
    } catch (err) {
      // Fallback to 20-byte sub-writes only if phone/controller enforces a tiny MTU
      if (piece.length > 20) {
        for (let off = 0; off < piece.length; off += 20) {
          await sendSingle(piece.slice(off, off + 20));
          await sleep(8);
        }
      } else {
        throw err;
      }
    }
  };

  const writeRaw = async (
    targetChar: BleCharLike,
    payload: Uint8Array<ArrayBuffer>,
    chunkSize: number,
    preferAck: boolean,
    label: string,
    pauseMs = 0
  ) => {
    txBytesSent += payload.length;
    if (!suppressPollLog) {
      pushLog({
        dir: 'TX',
        label: `${targetChar.uuid.slice(4, 8)}:${label}`,
        hex: bytesToHex(payload),
      });
    }
    for (let offset = 0; offset < payload.length; offset += chunkSize) {
      if (offset > 0 && pauseMs > 0) await sleep(pauseMs);
      const piece = payload.slice(offset, offset + chunkSize);
      await writePiece(targetChar, piece, preferAck);
    }
  };

  const waitForRx = (timeoutMs: number): Promise<Uint8Array<ArrayBuffer> | null> =>
    new Promise((resolve) => {
      const timer = setTimeout(() => {
        rxWaiter = null;
        resolve(null);
      }, timeoutMs);
      rxWaiter = (data) => {
        clearTimeout(timer);
        resolve(data);
      };
    });

  const getDiagnostics = (): BleDiagnostics => ({
    deviceName: resolvedDeviceName,
    selectedWriteUuid: activeProfile?.char.uuid ?? defaultWriteChar.uuid,
    selectedNotifyUuid: notifyUuids.length > 0 ? notifyUuids.join(', ') : null,
    activeProfileLabel: activeProfile?.label ?? null,
    discoveredChars: [...discoveredChars],
    rxPacketCount,
    txBytesSent,
    logs: [...logs],
  });

  const probeProtocol = async (): Promise<BleDiagnostics> => {
    logs.length = 0;
    decoder.clear();

    const attempts: Array<{
      label: string;
      protocol: 'bt7e5a' | 'usb-c040';
      framing: 'raw' | 'pad64';
      chunkSize: number;
      preferAck: boolean;
      payload: Uint8Array<ArrayBuffer>;
    }> = [
      // Exact T5080 Bluetooth 7E 5A 16-byte command frames (t5080-bt.ts)
      { label: '7E-INQ-W', protocol: 'bt7e5a', framing: 'raw', chunkSize: 16, preferAck: true, payload: btCommandFrame(BT_CMD.INQUIRY_STA) },
      { label: '7E-INQ-WNR', protocol: 'bt7e5a', framing: 'raw', chunkSize: 16, preferAck: false, payload: btCommandFrame(BT_CMD.INQUIRY_STA) },
      { label: '7E-CHK-W', protocol: 'bt7e5a', framing: 'raw', chunkSize: 16, preferAck: true, payload: btCommandFrame(BT_CMD.CHECK_DEVICE) },
      { label: '7E-CHK-WNR', protocol: 'bt7e5a', framing: 'raw', chunkSize: 16, preferAck: false, payload: btCommandFrame(BT_CMD.CHECK_DEVICE) },
      { label: '7E-MAT-W', protocol: 'bt7e5a', framing: 'raw', chunkSize: 16, preferAck: true, payload: btCommandFrame(BT_CMD.RETURN_MAT) },
      { label: '7E-MAT-WNR', protocol: 'bt7e5a', framing: 'raw', chunkSize: 16, preferAck: false, payload: btCommandFrame(BT_CMD.RETURN_MAT) },
      // Fallback USB-style C0 40 vendor commands (just in case bridge forwards HID frames)
      { label: 'C0-INQ-8-W', protocol: 'usb-c040', framing: 'raw', chunkSize: 8, preferAck: true, payload: vendorCommand(CMD.INQUIRY_STA) },
      { label: 'C0-INQ-64-W', protocol: 'usb-c040', framing: 'pad64', chunkSize: 64, preferAck: true, payload: padReport(vendorCommand(CMD.INQUIRY_STA)) },
    ];

    // Give the printer's BLE link a brief moment to settle after startNotifications()
    await sleep(180);

    for (const ch of allWriteChars) {
      for (const a of attempts) {
        if (a.preferAck && !ch.properties.write) continue;
        if (!a.preferAck && !ch.properties.writeWithoutResponse) continue;
        decoder.clear();
        const rxPromise = waitForRx(750);
        try {
          await writeRaw(ch, a.payload, a.chunkSize, a.preferAck, a.label);
        } catch (err) {
          rxWaiter = null;
          pushLog({
            dir: 'INFO',
            label: `${ch.uuid.slice(4, 8)}-ERR`,
            hex: err instanceof Error ? err.message : String(err),
          });
          continue;
        }
        const reply = await rxPromise;
        if (reply) {
          const isBt = reply.length >= 2 && reply[0] === 0x7e && reply[1] === 0x5a ? true : a.protocol === 'bt7e5a';
          const modeLabel = `${ch.uuid.slice(4, 8)} · ${isBt ? '7E5A-BT' : 'C040'} · ${a.preferAck ? 'W' : 'WNR'}`;
          activeProfile = {
            char: ch,
            protocol: isBt ? 'bt7e5a' : 'usb-c040',
            framing: a.framing,
            preferAck: a.preferAck,
            label: modeLabel,
          };
          pushLog({ dir: 'INFO', label: 'HIT', hex: `${modeLabel} via ${a.label}` });
          return getDiagnostics();
        }
      }
    }

    pushLog({
      dir: 'INFO',
      label: 'NO-RX',
      hex: 'No notify reply to 7E 5A or C0 40 probes on ffe9/ffe1',
    });
    return getDiagnostics();
  };

  await probeProtocol();

  const btCommand = (
    cmd: number,
    a = 0,
    b = 0,
    timeoutMs = 4000,
    retry = true,
    quiet = false
  ): Promise<Uint8Array> =>
    serializeBle(async () => {
      const profile = activeProfile ?? {
        char: defaultWriteChar,
        protocol: 'bt7e5a' as const,
        framing: 'raw' as const,
        preferAck: true,
        label: 'default-7e5a',
      };
      const frame = btCommandFrame(cmd, a, b);
      const prevSuppress = suppressPollLog;
      if (quiet) suppressPollLog = true;
      try {
        for (let attempt = 0; attempt < (retry ? 2 : 1); attempt++) {
          decoder.clear();
          await writeRaw(
            profile.char,
            frame,
            16,
            profile.preferAck,
            `7E-${cmd.toString(16).toUpperCase()}`
          );
          await sleep(10);
          const reply = await decoder.next((f) => f[7] === cmd, timeoutMs);
          if (reply) return reply;
        }
      } finally {
        suppressPollLog = prevSuppress;
      }
      throw new PrinterError(
        `Printer did not respond to 7E 5A command 0x${cmd.toString(16).toUpperCase()} over Bluetooth.`,
        'timeout'
      );
    });

  /**
   * Send one LZMA chunk over BLE matching T5080BtDriver / BasePrint.transferSplitData:
   * - Announce with 0x5C(512, frameCount) and await reply echoing 0x5C.
   * - Send each 512-byte frame in 128-byte pieces, 10 ms apart.
   * - acksDataFrames is false on BLE (printer does not reply to individual 512B frames).
   */
  const btSendChunk = (
    stream: Uint8Array,
    signal?: AbortSignal,
    chunkLabel = '1/1'
  ): Promise<void> =>
    serializeBle(async () => {
      const profile = activeProfile ?? {
        char: defaultWriteChar,
        protocol: 'bt7e5a' as const,
        framing: 'raw' as const,
        preferAck: false,
        label: 'default-7e5a',
      };
      const frames = btDataFrames(stream);
      decoder.clear();
      await writeRaw(
        profile.char,
        btCommandFrame(BT_CMD.NEXTFRM_BULK, 512, frames.length),
        16,
        profile.preferAck,
        `5C(${chunkLabel}:${frames.length}f)`
      );
      await sleep(10, signal);
      const ack5c = await decoder.next((f) => f[7] === BT_CMD.NEXTFRM_BULK, 4000, signal);
      if (!ack5c) {
        pushLog({
          dir: 'INFO',
          label: '5C-TIMEOUT',
          hex: `No ack for chunk ${chunkLabel} (${stream.length}B, ${frames.length}f)`,
        });
        throw new PrinterError(
          `Printer did not acknowledge data transfer header for chunk ${chunkLabel}.`,
          'timeout'
        );
      }

      // Use GATT write-with-response when supported so Android flow-controls large multi-frame
      // QR transfers instead of flooding the printer's BLE-to-UART receive buffer.
      const useAckWrites = profile.preferAck && Boolean(profile.char.properties.write);
      const piecePauseMs = useAckWrites ? 10 : 22;
      const framePauseMs = useAckWrites ? 25 : 45;

      for (let i = 0; i < frames.length; i++) {
        if (signal?.aborted) throw new PrinterError('Cancelled', 'cancelled');
        await writeRaw(
          profile.char,
          frames[i],
          128,
          useAckWrites,
          `D${i + 1}/${frames.length}`,
          piecePauseMs
        );
        await sleep(framePauseMs, signal);
      }
    });

  const getBtStatus = async (quiet = false): Promise<PrinterStatus> => {
    const f = await btCommand(BT_CMD.INQUIRY_STA, 0, 0, 4000, true, quiet);
    const s = parseT5080Status(asUsbReportFromBtFrame(f));
    coverClosed = !s.coverOpen;
    if (f.length >= 24) {
      const tmp = f[22] | (f[23] << 8);
      jobLastTmp = tmp;
      if (jobStartMs > 0 && tmp > jobMaxTmp) jobMaxTmp = tmp;
    }
    if (f.length >= 26) {
      const mv = f[24] | (f[25] << 8);
      jobLastMv = mv;
      if (jobStartMs > 0 && mv > 0 && mv < jobMinMv) jobMinMv = mv;
      const volts = mv / 1000;
      if (volts > 0) batteryPercent = btBatteryPercentFromVoltage(volts);
    }
    if (quiet) {
      const key = bytesToHex(f.subarray(14, 17));
      if (key !== lastLoggedStaKey) {
        lastLoggedStaKey = key;
        const t = jobStartMs > 0 ? Date.now() - jobStartMs : 0;
        pushLog({
          dir: 'INFO',
          label: 'STA',
          hex: `t=${t}ms ${bytesToHex(f.subarray(14, 17))} tmp=${jobLastTmp} mv=${jobLastMv} pg=${s.pagesPrinted}`,
        });
      }
    }
    return s;
  };

  const readMaterialRoll = async (): Promise<LabelRollSpec> => {
    try {
      const f = await btCommand(BT_CMD.RETURN_MAT, 0, 0, 4000, false);
      const media = parseBtMediaFrame(f);
      if (media) {
        detectedPaperType = media.paperType;
        pushLog({
          dir: 'INFO',
          label: 'MAT',
          hex: `${media.widthMm}x${media.lengthMm}mm type=${media.paperType} id=${media.labelId} gap=${media.gap}`,
        });
        return mediaInfoToRollSpec(media);
      }
    } catch {
      // Fallback to raw notification payload if available
    }
    const fallback = parseT5080Media(lastNotifyPayload);
    if (fallback) {
      detectedPaperType = fallback.paperType;
      return mediaInfoToRollSpec(fallback);
    }
    return T50M_ROLL_CATALOG[0];
  };

  let detectedRoll = T50M_ROLL_CATALOG[0];
  const matchedProfile = activeProfile as BleWriteProfile | null;
  if (matchedProfile?.protocol === 'bt7e5a') {
    try {
      await getBtStatus();
    } catch {
      // Ignore initial status error
    }
    try {
      const nameFrame = await btCommand(BT_CMD.RD_DEV_NAME, 0, 0, 2000, false);
      const len = Math.max(0, (nameFrame[2] | (nameFrame[3] << 8)) - 18);
      const parsedName = String.fromCharCode(
        ...Array.from(nameFrame.subarray(22, 22 + len)).filter((c) => c >= 0x20 && c < 0x7f)
      ).trim();
      if (parsedName) resolvedDeviceName = parsedName;
    } catch {
      // Ignore device name read error
    }
    detectedRoll = await readMaterialRoll();
  }

  const sendUsbFallbackCommand = async (
    cmd: number,
    value = 0,
    extra?: number,
    timeoutMs = 2500
  ): Promise<Uint8Array> => {
    const profile = matchedProfile ?? {
      char: defaultWriteChar,
      protocol: 'usb-c040' as const,
      framing: 'pad64' as const,
      preferAck: true,
      label: 'default-pad64',
    };
    const raw = vendorCommand(cmd, value, extra);
    const payload = profile.framing === 'pad64' ? padReport(raw) : raw;
    const rxPromise = waitForRx(timeoutMs);
    await writeRaw(profile.char, payload, profile.framing === 'pad64' ? 64 : 8, profile.preferAck, `C0-${cmd.toString(16).toUpperCase()}`);
    const reply = await rxPromise;
    if (!reply) {
      throw new PrinterError(
        `Printer did not acknowledge command 0x${cmd.toString(16).toUpperCase()}.`,
        'timeout'
      );
    }
    return reply;
  };

  /** Full T5080BtDriver.print() flow matching com.supvan.katasymbol 1.4.29 over BLE. */
  const printBtLabel = async (job: PrintJobInput): Promise<PrintJobResult> => {
    const totalCopies = Math.max(1, Math.min(99, job.settings.copies));
    const density = mapDensityToLevel(job.settings.density);
    const rxBefore = rxPacketCount;
    let bytesSent = 0;
    let chunksSent = 0;

    job.onStatus?.('Preparing T5080 LZMA buffers...', 0, totalCopies);
    lastLoggedStaKey = '';
    jobStartMs = Date.now();
    jobMinMv = Number.POSITIVE_INFINITY;
    jobMaxTmp = 0;
    const chunkMode = getBleChunkMode();
    const sequence: T5080EncodedChunk[][] = [];
    let totalBufs = 0;
    for (let c = 0; c < totalCopies; c++) {
      const { buffers } = buildT5080Buffers({
        pixelGrid: job.pixelGrid,
        widthDots: job.widthDots,
        heightDots: job.heightDots,
        pageStart: true,
        pageEnd: true,
        printEnd: c === totalCopies - 1,
        density,
        mat: detectedPaperType,
        bufferLength: BUF_LENGTH,
      });
      totalBufs += buffers.length;
      sequence.push(encodeT5080PageChunks(buffers, true, chunkMode));
    }
    pushLog({
      dir: 'INFO',
      label: 'JOB',
      hex: `${PROTOCOL_BUILD_TAG} mode=${chunkMode} ${job.widthDots}x${job.heightDots}px mat=${detectedPaperType} dens=${density} bufs=${totalBufs} chunks=${sequence.map((x) => x.length).join(',')}`,
    });

    const assertPrintable = (s: PrinterStatus, phase: string) => {
      const err = btPrintErrors(s);
      if (err) {
        const raw = bytesToHex(s.raw.subarray(1, 9));
        pushLog({ dir: 'INFO', label: 'ERR-STA', hex: `${phase}: ${err} [${raw}]` });
        throw new PrinterError(`${err} (${phase}).`, 'status');
      }
    };

    // 1. CHECK_DEVICE, then poll INQUIRY_STA (100 ms, up to 60 tries) until !busy
    job.onStatus?.('Checking printer...', 0, totalCopies);
    await btCommand(BT_CMD.CHECK_DEVICE);
    let s: PrinterStatus;
    for (let tries = 0; ; tries++) {
      await sleep(100, job.signal);
      s = await getBtStatus(true);
      if (s.printing) {
        throw new PrinterError('Printer is already printing, try again shortly.', 'status');
      }
      if (!s.busy) break;
      if (tries >= 60) throw new PrinterError('Printer stayed busy.', 'timeout');
    }
    assertPrintable(s, 'before start');

    // 2. START_PRINT(0) — arg 0 on Bluetooth! Wait until printing bit turns on.
    job.onStatus?.('Starting print job...', 1, totalCopies);
    await btCommand(BT_CMD.START_PRINT, 0);
    try {
      for (let tries = 0; ; tries++) {
        await sleep(100, job.signal);
        s = await getBtStatus(true);
        assertPrintable(s, 'during start/retract');
        if (s.printing) break;
        if (tries >= 60) throw new PrinterError('Printer did not start printing.', 'timeout');
      }

      // 3. Stream each LZMA chunk when buffer is not full (20 ms polls)
      for (let p = 0; p < sequence.length; p++) {
        const chunks = sequence[p];
        job.onStatus?.(`Sending copy ${p + 1} of ${totalCopies}...`, p + 1, totalCopies);
        for (let ci = 0; ci < chunks.length; ci++) {
          const chunk = chunks[ci];
          const chunkLabel = `${ci + 1}/${chunks.length}`;
          let bufferReady = false;
          for (let guard = 0; guard < 400; guard++) {
            s = await getBtStatus(true);
            assertPrintable(s, `before chunk ${chunkLabel}`);
            if (!s.printing && !s.busy && !s.warnings.includes('Low battery, please charge')) {
              throw new PrinterError('Printing was stopped on the device.', 'status');
            }
            if (!s.bufferFull) {
              bufferReady = true;
              break;
            }
            await sleep(20, job.signal);
          }
          if (!bufferReady) {
            throw new PrinterError(
              `Printer buffer stayed full before sending chunk ${chunkLabel}.`,
              'timeout'
            );
          }

          if (chunks.length > 1) {
            job.onStatus?.(
              `Sending copy ${p + 1} of ${totalCopies} (part ${chunkLabel})...`,
              p + 1,
              totalCopies
            );
          }
          pushLog({
            dir: 'INFO',
            label: 'CHUNK',
            hex: `t=${Date.now() - jobStartMs}ms ${chunkLabel} ${chunk.data.length}B spd=${chunk.speed}`,
          });

          bytesSent += chunk.data.length;
          chunksSent++;
          await btSendChunk(chunk.data, job.signal, chunkLabel);
          await sleep(50, job.signal);
          const bufReply = await btCommand(BT_CMD.BUF_FULL, chunk.data.length, chunk.speed);
          const bufStatus = parseT5080Status(asUsbReportFromBtFrame(bufReply));
          pushLog({
            dir: 'INFO',
            label: 'BUF-ACK',
            hex: `t=${Date.now() - jobStartMs}ms ${chunkLabel} full=${bufStatus.bufferFull ? 1 : 0} busy=${bufStatus.busy ? 1 : 0} prn=${bufStatus.printing ? 1 : 0}`,
          });
          assertPrintable(bufStatus, `after chunk ${chunkLabel}`);
          if (ci < chunks.length - 1 || p < sequence.length - 1) {
            await sleep(120, job.signal);
          }
        }
      }

      // 4. Wait until printing finishes (100 ms polls, up to 1200 = ~2 min)
      job.onStatus?.('Printing...', totalCopies, totalCopies);
      let finishedCleanly = false;
      let finishPolls = 0;
      for (let tries = 0; tries < 1200; tries++) {
        await sleep(100, job.signal);
        finishPolls++;
        s = await getBtStatus(true);
        assertPrintable(s, 'while printing');
        job.onStatus?.(
          `Printing ${Math.min(totalCopies, s.pagesPrinted + 1)} of ${totalCopies}...`,
          Math.min(totalCopies, s.pagesPrinted + 1),
          totalCopies
        );
        if (!s.printing && !s.busy) {
          finishedCleanly = true;
          break;
        }
      }

      const elapsedMs = Date.now() - jobStartMs;
      const minMvText = Number.isFinite(jobMinMv) ? `${jobMinMv}mV` : 'n/a';
      pushLog({
        dir: 'INFO',
        label: 'END-STA',
        hex: `ok=${finishedCleanly} t=${elapsedMs}ms polls=${finishPolls} minMv=${minMvText} maxTmp=${jobMaxTmp} pg=${s.pagesPrinted} [${bytesToHex(s.raw.subarray(1, 9))}]`,
      });
      jobStartMs = 0;

      if (!finishedCleanly) {
        throw new PrinterError(
          'Print timed out — the printer stayed busy or got stuck mid-print. Check the paper roll and retry.',
          'timeout'
        );
      }

      const rxDelta = rxPacketCount - rxBefore;
      return {
        bytesSent,
        rxDelta,
        chunksSent,
        statusMessage: `Printed ${totalCopies} ${totalCopies === 1 ? 'label' : 'labels'} (${(elapsedMs / 1000).toFixed(1)}s, ${bytesSent} B LZMA, ${chunksSent} ${chunksSent === 1 ? 'chunk' : 'chunks'}).`,
      };
    } catch (err) {
      try {
        const cur = await getBtStatus();
        if (cur.printing) {
          await btCommand(BT_CMD.STOP_PRINT, 0, 0, 2000, false);
          for (let i = 0; i < 50; i++) {
            await sleep(20);
            const after = await getBtStatus();
            if (!after.printing) break;
          }
        }
      } catch {
        // Best-effort abort
      }
      throw err;
    } finally {
      jobStartMs = 0;
    }
  };

  return {
    transport: 'ble',
    deviceName: resolvedDeviceName,
    firmwareVersion: matchedProfile?.label ?? defaultWriteChar.uuid.slice(0, 8),
    batteryPercent,
    coverClosed,
    detectedRoll,
    printLabel: async (job) => {
      const current = activeProfile as BleWriteProfile | null;
      if (current?.protocol === 'usb-c040') {
        return executeT5080PrintSequence({
          job,
          bufferLength: BUF_LENGTH,
          useBtChunking: true,
          paperType: detectedPaperType,
          sendCommand: sendUsbFallbackCommand,
          sendBulk: async (chunk) => {
            await writeRaw(current.char, chunk, 128, false, 'DATA', 10);
          },
          getRxCount: () => rxPacketCount,
          onLog: pushLog,
        });
      }
      return printBtLabel(job);
    },
    readMaterialRoll,
    getDiagnostics,
    probeProtocol,
    disconnect: async () => {
      if (device.gatt?.connected) {
        device.gatt.disconnect();
      }
    },
  };
}

/**
 * WebHID transport (MacBook / Desktop Chrome & Edge) — byte-for-byte match with
 * `khromov/supvan-katasymbol-printer-web-ui` `WebHidTransport` + `CommandChannel` + `T5080Driver`.
 */
export async function connectHidPrinter(): Promise<ConnectedPrinterSession> {
  const nav = navigator as Navigator & {
    hid?: {
      requestDevice: (opts: { filters: Array<{ vendorId: number }> }) => Promise<HidDeviceLike[]>;
    };
  };

  if (!nav.hid) {
    throw new Error(
      'WebHID is unavailable in this browser. On MacBook/Desktop use Google Chrome or Edge with USB-C; on Android use Bluetooth Low Energy.'
    );
  }

  const devices = await nav.hid.requestDevice({
    filters: [{ vendorId: SUPVAN_USB_VENDOR_ID }],
  });
  if (!devices.length) {
    throw new Error('No SUPVAN printer selected.');
  }

  const hid = await WebHidTransport.open(devices[0]);
  const channel = new CommandChannel(hid);
  const bufferLength = hid.productId === T50M_PRODUCT_ID ? T50M_BUF_LENGTH : BUF_LENGTH;
  let rxPacketCount = 0;
  let txBytesSent = 0;
  let detectedPaperType = 0;
  let coverClosed = true;
  const logs: ProtocolLogEntry[] = [];

  const pushLog = (entry: ProtocolLogEntry) => {
    logs.push(entry);
    if (logs.length > 64) logs.shift();
  };

  hid.onReport((d) => {
    rxPacketCount++;
    pushLog({ dir: 'RX', label: 'HID-IN', hex: bytesToHex(d) });
  });

  const sendCommand = async (cmd: number, value = 0, extra?: number, timeoutMs = 5000) => {
    const packet = vendorCommand(cmd, value, extra);
    txBytesSent += REPORT_SIZE;
    pushLog({
      dir: 'TX',
      label: `HID:${cmd.toString(16).toUpperCase()}`,
      hex: bytesToHex(packet),
    });
    return channel.request([packet], timeoutMs);
  };

  const sendBulk = async (chunk: Uint8Array<ArrayBuffer>) => {
    const reports = CommandChannel.chunk(chunk);
    txBytesSent += reports.length * REPORT_SIZE;
    pushLog({ dir: 'TX', label: `BULK(${chunk.length}B)`, hex: bytesToHex(chunk, 16) });
    await channel.request(reports, 8000);
  };

  const readMaterialRoll = async (): Promise<LabelRollSpec> => {
    try {
      const r = await sendCommand(CMD.RETURN_MAT, 0, undefined, 2500);
      const media = parseT5080Media(r);
      if (media) {
        detectedPaperType = media.paperType;
        return mediaInfoToRollSpec(media);
      }
    } catch {
      // Fallback to default roll
    }
    return T50M_ROLL_CATALOG[0];
  };

  try {
    const stReply = await sendCommand(CMD.INQUIRY_STA, 0, undefined, 2000);
    coverClosed = !parseT5080Status(stReply).coverOpen;
  } catch {
    // Ignore initial status failure
  }

  const detectedRoll = await readMaterialRoll();
  const deviceName = hid.productName || `SUPVAN T50M (${hid.productId.toString(16).toUpperCase()})`;

  const getDiagnostics = (): BleDiagnostics => ({
    deviceName,
    selectedWriteUuid: `hid-vid-${hid.vendorId.toString(16)}-pid-${hid.productId.toString(16)}`,
    selectedNotifyUuid: 'hid-inputreport-64B',
    activeProfileLabel: `WebHID · 64B report · buf ${bufferLength}`,
    discoveredChars: [],
    rxPacketCount,
    txBytesSent,
    logs: [...logs],
  });

  return {
    transport: 'hid',
    deviceName,
    firmwareVersion: `HID-${hid.productId.toString(16).toUpperCase()}`,
    batteryPercent: 100,
    coverClosed,
    detectedRoll,
    printLabel: async (job) =>
      executeT5080PrintSequence({
        job,
        bufferLength,
        useBtChunking: false,
        paperType: detectedPaperType,
        sendCommand,
        sendBulk,
        getRxCount: () => rxPacketCount,
        onLog: pushLog,
      }),
    readMaterialRoll,
    getDiagnostics,
    probeProtocol: async () => {
      try {
        await sendCommand(CMD.INQUIRY_STA, 0, undefined, 2000);
        await sendCommand(CMD.RETURN_MAT, 0, undefined, 2000);
      } catch (err) {
        pushLog({
          dir: 'INFO',
          label: 'HID-ERR',
          hex: err instanceof Error ? err.message : String(err),
        });
      }
      return getDiagnostics();
    },
    disconnect: async () => {
      channel.dispose();
      await hid.close();
    },
  };
}

/**
 * WebUSB fallback transport using the exact T5080 vendor commands + 64-byte padded reports.
 */
export async function connectUsbPrinter(): Promise<ConnectedPrinterSession> {
  const nav = navigator as Navigator & {
    usb?: {
      requestDevice: (options: { filters: Array<{ vendorId: number }> }) => Promise<{
        productId?: number;
        productName?: string;
        opened: boolean;
        open: () => Promise<void>;
        close: () => Promise<void>;
        selectConfiguration: (n: number) => Promise<void>;
        claimInterface: (n: number) => Promise<void>;
        configuration?: {
          interfaces: Array<{
            interfaceNumber: number;
            alternate: {
              endpoints: Array<{ endpointNumber: number; direction: 'in' | 'out' }>;
            };
          }>;
        };
        transferOut: (endpointNumber: number, data: BufferSource) => Promise<unknown>;
        transferIn: (endpointNumber: number, length: number) => Promise<{ data?: DataView }>;
      }>;
    };
  };

  if (!nav.usb) {
    throw new Error(
      'WebUSB is unavailable in this browser. Connect via WebHID on Desktop Chrome/Edge, BLE on Android Chrome, or use Virtual T50M Pro mode.'
    );
  }

  const device = await nav.usb.requestDevice({
    filters: [{ vendorId: SUPVAN_USB_VENDOR_ID }],
  });

  await device.open();
  if (!device.configuration) await device.selectConfiguration(1);

  const iface = device.configuration?.interfaces[0];
  await device.claimInterface(iface?.interfaceNumber ?? 0);

  const outEndpoint = iface?.alternate.endpoints.find((e) => e.direction === 'out')?.endpointNumber ?? 1;
  const inEndpoint = iface?.alternate.endpoints.find((e) => e.direction === 'in')?.endpointNumber ?? 1;
  const bufferLength = device.productId === T50M_PRODUCT_ID ? T50M_BUF_LENGTH : BUF_LENGTH;

  let rxPacketCount = 0;
  let txBytesSent = 0;
  let detectedPaperType = 0;
  const logs: ProtocolLogEntry[] = [];

  const pushLog = (entry: ProtocolLogEntry) => {
    logs.push(entry);
    if (logs.length > 64) logs.shift();
  };

  const sendCommand = async (cmd: number, value = 0, extra?: number) => {
    const packet = padReport(vendorCommand(cmd, value, extra));
    txBytesSent += packet.length;
    pushLog({ dir: 'TX', label: `USB:${cmd.toString(16).toUpperCase()}`, hex: bytesToHex(packet, 12) });
    await device.transferOut(outEndpoint, packet);
    const res = await device.transferIn(inEndpoint, REPORT_SIZE);
    if (!res.data) throw new PrinterError('Empty USB response', 'timeout');
    const copy = new Uint8Array(res.data.byteLength);
    copy.set(new Uint8Array(res.data.buffer, res.data.byteOffset, res.data.byteLength));
    rxPacketCount++;
    pushLog({ dir: 'RX', label: 'USB-IN', hex: bytesToHex(copy) });
    return copy;
  };

  const sendBulk = async (chunk: Uint8Array<ArrayBuffer>) => {
    const reports = CommandChannel.chunk(chunk);
    for (const r of reports) {
      txBytesSent += r.length;
      await device.transferOut(outEndpoint, r);
    }
    try {
      const res = await device.transferIn(inEndpoint, REPORT_SIZE);
      if (res.data) {
        const copy = new Uint8Array(res.data.byteLength);
        copy.set(new Uint8Array(res.data.buffer, res.data.byteOffset, res.data.byteLength));
        rxPacketCount++;
        pushLog({ dir: 'RX', label: 'USB-ACK', hex: bytesToHex(copy) });
      }
    } catch {
      // Ignore silent bulk ACK
    }
  };

  const readMaterialRoll = async (): Promise<LabelRollSpec> => {
    try {
      const r = await sendCommand(CMD.RETURN_MAT);
      const media = parseT5080Media(r);
      if (media) {
        detectedPaperType = media.paperType;
        return mediaInfoToRollSpec(media);
      }
    } catch {
      // Fallback
    }
    return T50M_ROLL_CATALOG[0];
  };

  const detectedRoll = await readMaterialRoll();
  const deviceName = device.productName || 'SUPVAN T50M Pro (USB-C)';

  const getDiagnostics = (): BleDiagnostics => ({
    deviceName,
    selectedWriteUuid: `usb-ep-out-${outEndpoint}`,
    selectedNotifyUuid: `usb-ep-in-${inEndpoint}`,
    activeProfileLabel: `WebUSB · 64B report · buf ${bufferLength}`,
    discoveredChars: [],
    rxPacketCount,
    txBytesSent,
    logs: [...logs],
  });

  return {
    transport: 'usb',
    deviceName,
    firmwareVersion: 'T50M-USB',
    batteryPercent: 100,
    coverClosed: true,
    detectedRoll,
    printLabel: async (job) =>
      executeT5080PrintSequence({
        job,
        bufferLength,
        useBtChunking: false,
        paperType: detectedPaperType,
        sendCommand,
        sendBulk,
        getRxCount: () => rxPacketCount,
        onLog: pushLog,
      }),
    readMaterialRoll,
    getDiagnostics,
    probeProtocol: async () => {
      try {
        await sendCommand(CMD.INQUIRY_STA);
        await sendCommand(CMD.RETURN_MAT);
      } catch (err) {
        pushLog({ dir: 'INFO', label: 'USB-ERR', hex: err instanceof Error ? err.message : String(err) });
      }
      return getDiagnostics();
    },
    disconnect: async () => {
      if (device.opened) await device.close();
    },
  };
}

export async function connectVirtualPrinter(
  initialRoll: LabelRollSpec = T50M_ROLL_CATALOG[0]
): Promise<ConnectedPrinterSession> {
  await sleep(260);
  const currentRoll = initialRoll;

  return {
    transport: 'virtual',
    deviceName: 'T50M Pro · Demo Unit',
    firmwareVersion: 'v2.4.1',
    batteryPercent: 86,
    coverClosed: true,
    detectedRoll: currentRoll,
    printLabel: async (job) => {
      const total = Math.max(1, Math.min(99, job.settings.copies));
      const { buffers } = buildT5080Buffers({
        pixelGrid: job.pixelGrid,
        widthDots: job.widthDots,
        heightDots: job.heightDots,
        density: mapDensityToLevel(job.settings.density),
        mat: 0,
        bufferLength: BUF_LENGTH,
      });
      const chunks = encodeT5080PageChunks(buffers, true);
      const bytesSent = chunks.reduce((a, c) => a + c.data.length, 0) * total;

      for (let copy = 1; copy <= total; copy++) {
        job.onStatus?.(`Simulating copy ${copy} of ${total}...`, copy, total);
        await sleep(job.settings.speed === 'slow' ? 420 : job.settings.speed === 'fast' ? 160 : 260);
      }
      return {
        bytesSent,
        rxDelta: total * 2,
        chunksSent: chunks.length * total,
        statusMessage: `Simulated ${total} ${total === 1 ? 'label' : 'labels'} (${bytesSent} B T5080 LZMA) on T50M Pro · Demo Unit.`,
      };
    },
    readMaterialRoll: async () => {
      await sleep(140);
      return currentRoll;
    },
    getDiagnostics: () => null,
    probeProtocol: async () => null,
    disconnect: async () => {
      await sleep(50);
    },
  };
}

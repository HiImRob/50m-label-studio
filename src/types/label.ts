export type PrinterTransportMode = 'ble' | 'hid' | 'usb' | 'virtual';

export type PrinterConnectionStatus =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'printing'
  | 'error';

export type LabelShape = 'rectangle' | 'round' | 'cable';

export type MediaType =
  | 'Matte White Thermal'
  | 'Clear Transparent PET'
  | 'Brushed Silver Matte'
  | 'Waterproof Cable Wrap'
  | 'High-Tack Industrial';

export interface LabelRollSpec {
  id: string;
  rfidTag: string;
  name: string;
  widthMm: number;
  heightMm: number;
  printableWidthMm: number;
  printableHeightMm: number;
  shape: LabelShape;
  mediaType: MediaType;
  cornerRadiusMm: number;
  backgroundHex: string;
  borderHex: string;
  notes: string;
}

export interface PrinterDeviceState {
  status: PrinterConnectionStatus;
  transport: PrinterTransportMode | null;
  deviceName: string | null;
  firmwareVersion: string | null;
  batteryPercent: number | null;
  coverClosed: boolean;
  errorMessage: string | null;
  lastHeartbeatAt: number | null;
}

export type BlockAlignment = 'left' | 'center' | 'right';

export type TextFontStyle = 'readable' | 'monospace';
export type TextWeight = 'normal' | 'bold';

export interface TextBlock {
  id: string;
  type: 'text';
  text: string;
  fontStyle: TextFontStyle;
  weight: TextWeight;
  sizePt: number;
  align: BlockAlignment;
}

export type QrMode = 'fields' | 'vcard' | 'wifi' | 'text';
export type QrErrorCorrection = 'L' | 'M' | 'Q' | 'H';
export type WifiSecurity = 'WPA' | 'WEP' | 'nopass';

export interface QrKeyValueField {
  id: string;
  label: string;
  value: string;
}

export interface QrVCardData {
  fullName: string;
  organization: string;
  title: string;
  phone: string;
  email: string;
  website: string;
}

export interface QrWifiData {
  ssid: string;
  password: string;
  security: WifiSecurity;
  hidden: boolean;
}

export interface QrBlock {
  id: string;
  type: 'qr';
  mode: QrMode;
  fields: QrKeyValueField[];
  vcard: QrVCardData;
  wifi: QrWifiData;
  plainText: string;
  ecc: QrErrorCorrection;
  sizeMm: number;
  align: BlockAlignment;
}

export interface IconBlock {
  id: string;
  type: 'icon';
  iconId: string;
  sizeMm: number;
  align: BlockAlignment;
}

export type LabelBlock = TextBlock | QrBlock | IconBlock;

export type PrintDensity = 'light' | 'medium' | 'dark';
export type PrintSpeed = 'slow' | 'normal' | 'fast';

export interface PrintJobSettings {
  copies: number;
  density: PrintDensity;
  speed: PrintSpeed;
  invert: boolean;
}

export interface PrintJobProgress {
  active: boolean;
  currentCopy: number;
  totalCopies: number;
  phase: 'rasterizing' | 'compressing' | 'streaming' | 'complete' | 'failed';
  message: string;
}

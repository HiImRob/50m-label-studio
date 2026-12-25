import QRCode from 'qrcode';
import { QrBlock, QrErrorCorrection } from '../types/label';

function escapeWifiField(value: string): string {
  return value.replace(/([\\;,:"])/g, '\\$1');
}

function escapeVCardField(value: string): string {
  return value.replace(/\n/g, '\\n').replace(/;/g, '\\;').replace(/,/g, '\\,');
}

export function buildQrPayloadString(block: QrBlock): string {
  switch (block.mode) {
    case 'fields': {
      const validRows = block.fields.filter(
        (f) => f.label.trim().length > 0 || f.value.trim().length > 0
      );
      if (validRows.length === 0) return 'EMPTY';
      return validRows
        .map((f) => {
          const k = f.label.trim();
          const v = f.value.trim();
          return k ? `${k}: ${v}` : v;
        })
        .join('\n');
    }

    case 'vcard': {
      const { fullName, organization, title, phone, email, website } = block.vcard;
      const lines = ['BEGIN:VCARD', 'VERSION:3.0'];
      if (fullName.trim()) {
        lines.push(`FN:${escapeVCardField(fullName.trim())}`);
        lines.push(`N:${escapeVCardField(fullName.trim())};;;;`);
      }
      if (organization.trim()) lines.push(`ORG:${escapeVCardField(organization.trim())}`);
      if (title.trim()) lines.push(`TITLE:${escapeVCardField(title.trim())}`);
      if (phone.trim()) lines.push(`TEL;TYPE=WORK,VOICE:${phone.trim()}`);
      if (email.trim()) lines.push(`EMAIL:${email.trim()}`);
      if (website.trim()) lines.push(`URL:${website.trim()}`);
      lines.push('END:VCARD');
      return lines.join('\n');
    }

    case 'wifi': {
      const { ssid, password, security, hidden } = block.wifi;
      const s = escapeWifiField(ssid.trim() || 'Network');
      const p = security === 'nopass' ? '' : escapeWifiField(password);
      const h = hidden ? 'H:true;' : '';
      return `WIFI:T:${security};S:${s};P:${p};${h};`;
    }

    case 'text':
    default: {
      return block.plainText.trim() || 'T50M PRO';
    }
  }
}

export interface QrMatrixResult {
  size: number;
  modules: boolean[][];
  payload: string;
  error?: string;
}

export function generateQrMatrix(
  payload: string,
  ecc: QrErrorCorrection
): QrMatrixResult {
  const safeText = payload.length > 0 ? payload : 'T50M PRO';
  try {
    const qr = QRCode.create(safeText, {
      errorCorrectionLevel: ecc,
    });
    const size = qr.modules.size;
    const modules: boolean[][] = [];
    for (let r = 0; r < size; r++) {
      const row: boolean[] = [];
      for (let c = 0; c < size; c++) {
        row.push(Boolean(qr.modules.get(r, c)));
      }
      modules.push(row);
    }
    return { size, modules, payload: safeText };
  } catch (err) {
    return {
      size: 21,
      modules: Array.from({ length: 21 }, () => Array(21).fill(false)),
      payload: safeText,
      error: err instanceof Error ? err.message : 'Payload exceeds QR capacity',
    };
  }
}

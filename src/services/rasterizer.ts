import { getIconById } from '../data/icons';
import { DOTS_PER_MM, MAX_PRINTHEAD_DOTS } from '../data/rolls';
import {
  LabelBlock,
  LabelRollSpec,
  PrintDensity,
  PrintJobSettings,
} from '../types/label';
import { buildQrPayloadString, generateQrMatrix } from './qrPayload';

export interface RasterizedLabelOutput {
  widthDots: number;
  heightDots: number;
  /** 1 byte per dot (0 = white, 1 = black/burned), row-major widthDots × heightDots */
  pixelGrid: Uint8Array;
  bitmap1Bit: Uint8Array;
  previewDataUrl: string;
  contentHeightMm: number;
  overflowed: boolean;
}

function getDensityContrastGain(density: PrintDensity): number {
  switch (density) {
    case 'light':
      return 165; // Lighter threshold (fewer dark pixels)
    case 'medium':
      return 192;
    case 'dark':
      return 225; // Darker threshold (heavier strokes)
  }
}

export function estimateStackHeightMm(
  blocks: LabelBlock[],
  roll: LabelRollSpec
): { totalMm: number; overflowed: boolean } {
  const gapMm = 1.6;
  let total = 0;

  blocks.forEach((block, idx) => {
    if (idx > 0) total += gapMm;
    if (block.type === 'text') {
      const lines = Math.max(1, block.text.split('\n').length);
      const mmPerLine = (block.sizePt * 0.3528) * 1.28;
      total += lines * mmPerLine;
    } else if (block.type === 'qr') {
      total += Math.min(block.sizeMm, roll.printableWidthMm);
    } else if (block.type === 'icon') {
      total += Math.min(block.sizeMm, roll.printableWidthMm);
    }
  });

  return {
    totalMm: Number(total.toFixed(1)),
    overflowed: total > roll.printableHeightMm + 0.5,
  };
}

/**
 * Renders the ordered LabelBlock stack onto an exact 203 DPI (8 dots/mm)
 * offscreen canvas, applies density thresholding and light/dark inversion,
 * and packs MSB-first 1-bit rows for Supvan T50M Pro raster streaming.
 */
export function rasterizeLabelToBitmap(
  blocks: LabelBlock[],
  roll: LabelRollSpec,
  settings: PrintJobSettings
): RasterizedLabelOutput {
  const widthDots = Math.min(
    MAX_PRINTHEAD_DOTS,
    Math.round(roll.widthMm * DOTS_PER_MM)
  );
  const heightDots = Math.round(roll.heightMm * DOTS_PER_MM);
  const padX = Math.round(((roll.widthMm - roll.printableWidthMm) / 2) * DOTS_PER_MM);
  const padY = Math.round(((roll.heightMm - roll.printableHeightMm) / 2) * DOTS_PER_MM);
  const printableW = widthDots - padX * 2;
  const printableH = heightDots - padY * 2;

  const canvas = document.createElement('canvas');
  canvas.width = widthDots;
  canvas.height = heightDots;
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    return {
      widthDots,
      heightDots,
      pixelGrid: new Uint8Array(widthDots * heightDots),
      bitmap1Bit: new Uint8Array(Math.ceil(widthDots / 8) * heightDots),
      previewDataUrl: '',
      contentHeightMm: 0,
      overflowed: false,
    };
  }

  // Paint white base first (thermal unheated paper = white)
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, widthDots, heightDots);

  // Foreground ink is pure black on canvas; inversion happens during 1-bit conversion
  ctx.fillStyle = '#000000';
  ctx.strokeStyle = '#000000';
  ctx.textBaseline = 'top';

  const gapPx = Math.round(1.6 * DOTS_PER_MM);
  let cursorY = padY;

  blocks.forEach((block, index) => {
    if (index > 0) cursorY += gapPx;

    if (block.type === 'text') {
      const fontPx = Math.max(12, Math.round((block.sizePt * 0.3528) * DOTS_PER_MM));
      const lineHeight = Math.round(fontPx * 1.24);
      const weight = block.weight === 'bold' ? '700' : '400';
      const family =
        block.fontStyle === 'monospace'
          ? '"IBM Plex Mono", ui-monospace, monospace'
          : '"Public Sans", system-ui, sans-serif';
      ctx.font = `${weight} ${fontPx}px ${family}`;

      const rawLines = (block.text || ' ').split('\n');
      for (const line of rawLines) {
        const words = line.split(' ');
        let current = '';
        const wrapped: string[] = [];

        for (const w of words) {
          const test = current ? `${current} ${w}` : w;
          if (ctx.measureText(test).width > printableW && current) {
            wrapped.push(current);
            current = w;
          } else {
            current = test;
          }
        }
        wrapped.push(current);

        for (const outLine of wrapped) {
          let x = padX;
          if (block.align === 'center') {
            x = padX + printableW / 2;
            ctx.textAlign = 'center';
          } else if (block.align === 'right') {
            x = padX + printableW;
            ctx.textAlign = 'right';
          } else {
            ctx.textAlign = 'left';
          }
          ctx.fillText(outLine, x, cursorY, printableW);
          cursorY += lineHeight;
        }
      }
    } else if (block.type === 'qr') {
      const payload = buildQrPayloadString(block);
      const qr = generateQrMatrix(payload, block.ecc);
      const requestedPx = Math.min(
        printableW,
        Math.round(block.sizeMm * DOTS_PER_MM)
      );
      const drawnSize = Math.min(printableW, Math.max(requestedPx, Math.min(printableW, qr.size)));
      const step = drawnSize / qr.size;

      let startX = padX;
      if (block.align === 'center') {
        startX = padX + Math.floor((printableW - drawnSize) / 2);
      } else if (block.align === 'right') {
        startX = padX + (printableW - drawnSize);
      }

      for (let r = 0; r < qr.size; r++) {
        const y0 = Math.round(cursorY + r * step);
        const y1 = Math.round(cursorY + (r + 1) * step);
        const h = Math.max(1, y1 - y0);
        for (let c = 0; c < qr.size; c++) {
          if (qr.modules[r][c]) {
            const x0 = Math.round(startX + c * step);
            const x1 = Math.round(startX + (c + 1) * step);
            ctx.fillRect(x0, y0, Math.max(1, x1 - x0), h);
          }
        }
      }
      cursorY += drawnSize;
    } else if (block.type === 'icon') {
      const icon = getIconById(block.iconId);
      const targetPx = Math.min(
        printableW,
        Math.round(block.sizeMm * DOTS_PER_MM)
      );
      const scale = targetPx / 24;

      let startX = padX;
      if (block.align === 'center') {
        startX = padX + (printableW - targetPx) / 2;
      } else if (block.align === 'right') {
        startX = padX + (printableW - targetPx);
      }

      ctx.save();
      ctx.translate(startX, cursorY);
      ctx.scale(scale, scale);
      ctx.lineWidth = settings.density === 'dark' ? 2.3 : settings.density === 'light' ? 1.7 : 2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      for (const pathStr of icon.strokes) {
        const p = new Path2D(pathStr);
        ctx.stroke(p);
      }
      if (icon.fills) {
        for (const fillStr of icon.fills) {
          const p = new Path2D(fillStr);
          ctx.fill(p);
        }
      }
      if (icon.textLabel) {
        ctx.font = `700 ${icon.textLabel.fontSize}px "Public Sans", system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(icon.textLabel.text, icon.textLabel.x, icon.textLabel.y);
      }
      ctx.restore();
      cursorY += targetPx;
    }
  });

  const contentHeightMm = Number(((cursorY - padY) / DOTS_PER_MM).toFixed(1));
  const overflowed = cursorY - padY > printableH + 4;

  // Convert canvas RGBA pixels into 1-bit packed Supvan bitmap & clean thresholded preview
  const imageData = ctx.getImageData(0, 0, widthDots, heightDots);
  const rgba = imageData.data;
  const threshold = getDensityContrastGain(settings.density);
  const bytesPerRow = Math.ceil(widthDots / 8);
  const bitmap1Bit = new Uint8Array(bytesPerRow * heightDots);
  const pixelGrid = new Uint8Array(widthDots * heightDots);

  for (let y = 0; y < heightDots; y++) {
    for (let x = 0; x < widthDots; x++) {
      const idx = (y * widthDots + x) * 4;
      const lum = rgba[idx] * 0.299 + rgba[idx + 1] * 0.587 + rgba[idx + 2] * 0.114;
      let isBurned = lum < threshold;

      // Apply shape mask for round labels so outside die-cut corner stays unburned
      if (roll.shape === 'round') {
        const cx = widthDots / 2;
        const cy = heightDots / 2;
        const radius = Math.min(widthDots, heightDots) / 2;
        const dist = Math.hypot(x - cx, y - cy);
        if (dist > radius) {
          isBurned = false;
        }
      } else if (settings.invert) {
        isBurned = !isBurned;
      }

      if (roll.shape === 'round' && settings.invert) {
        const cx = widthDots / 2;
        const cy = heightDots / 2;
        const radius = Math.min(widthDots, heightDots) / 2;
        if (Math.hypot(x - cx, y - cy) <= radius) {
          isBurned = !(lum < threshold);
        }
      }

      if (isBurned) {
        pixelGrid[y * widthDots + x] = 1;
        const byteIdx = y * bytesPerRow + (x >> 3);
        bitmap1Bit[byteIdx] |= 0x80 >> (x & 7);
        rgba[idx] = 17;
        rgba[idx + 1] = 19;
        rgba[idx + 2] = 21;
      } else {
        rgba[idx] = 255;
        rgba[idx + 1] = 255;
        rgba[idx + 2] = 255;
      }
      rgba[idx + 3] = 255;
    }
  }

  ctx.putImageData(imageData, 0, 0);

  return {
    widthDots,
    heightDots,
    pixelGrid,
    bitmap1Bit,
    previewDataUrl: canvas.toDataURL('image/png'),
    contentHeightMm,
    overflowed,
  };
}

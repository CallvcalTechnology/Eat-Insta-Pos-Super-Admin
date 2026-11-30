'use client';

/**
 * The activation key as a QR code (EATINSTA_O1 plan, W2).
 *
 * - Made with qrcode-generator 2.0.4: `qrcode(0, 'M')` (the smallest version
 *   that fits, error correction M), `addData(token, 'Alphanumeric')`, `make()`.
 *   The key's alphabet (EIK1 + Crockford base 32, upper case) is inside QR's
 *   alphanumeric set, so the code stays small: 142 characters fit version 6.
 * - Drawn as one `<svg viewBox>` holding one `<path>`, one 1×1 square per dark
 *   module, read from `isDark(row, col)`. Nothing is parsed from a string and
 *   nothing is written through `innerHTML`.
 * - "Download QR" saves the same SVG: the same viewBox and path, made by the
 *   same function.
 *
 * QR is for in person (our laptop's screen, the restaurant's phone camera).
 * Remotely, the WhatsApp message carries the key as text.
 */

import * as React from 'react';
import qrcode from 'qrcode-generator';
import { cn } from '@/lib/utils';

/** The quiet zone QR readers need around the code, in modules. */
const QUIET = 4;

export interface QrDrawing {
  /** Modules across, quiet zone included. */
  size: number;
  /** One `M c r h1v1h-1z` square per dark module. */
  path: string;
}

export function drawQr(token: string): QrDrawing {
  const code = qrcode(0, 'M');
  code.addData(token, 'Alphanumeric');
  code.make();
  const n = code.getModuleCount();
  const parts: string[] = [];
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (code.isDark(r, c)) parts.push(`M${c + QUIET} ${r + QUIET}h1v1h-1z`);
    }
  }
  return { size: n + 2 * QUIET, path: parts.join('') };
}

/** The standalone SVG file "Download QR" saves. */
export function qrSvgFile({ size, path }: QrDrawing): string {
  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size * 8}" height="${size * 8}" shape-rendering="crispEdges">` +
    `<rect width="${size}" height="${size}" fill="#ffffff"/>` +
    `<path d="${path}" fill="#000000"/>` +
    `</svg>\n`
  );
}

/** Save the QR as `<shortName>.svg`. */
export function downloadQr(drawing: QrDrawing, fileName: string) {
  const blob = new Blob([qrSvgFile(drawing)], { type: 'image/svg+xml' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}

export function KeyQr({ token, drawing, className }: { token: string; drawing?: QrDrawing; className?: string }) {
  const own = React.useMemo(() => (drawing ? null : drawQr(token)), [drawing, token]);
  const { size, path } = drawing ?? own!;
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label="QR code of the activation key"
      shapeRendering="crispEdges"
      className={cn('block h-auto w-full', className)}
    >
      <rect width={size} height={size} fill="#ffffff" />
      <path d={path} fill="#000000" />
    </svg>
  );
}

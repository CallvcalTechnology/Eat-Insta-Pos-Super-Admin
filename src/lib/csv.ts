// One CSV download for every Export button.

/** A cell a spreadsheet would read as a formula is made text (a leading quote), then quoted. */
export function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function toCsv(rows: ReadonlyArray<Record<string, unknown>>): string {
  const heads = Object.keys(rows[0] ?? {});
  return [heads, ...rows.map((r) => heads.map((h) => r[h]))].map((line) => line.map(csvCell).join(',')).join('\r\n');
}

export function downloadCsv(name: string, rows: ReadonlyArray<Record<string, unknown>>): void {
  downloadBlob(name, new Blob(['﻿', toCsv(rows)], { type: 'text/csv;charset=utf-8' }));
}

export function downloadBlob(name: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

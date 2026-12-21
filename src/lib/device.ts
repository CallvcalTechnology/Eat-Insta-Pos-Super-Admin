// What a device said about itself, in words. Every value is optional: an iPhone does not tell its
// free storage, a PC has no mobile operator, and an odd answer is left out by the phone.

import type { DeviceDetails, InstallPlatform } from '@/lib/api/types';
import { displayText } from '@/lib/format';

const OS_NAMES: Record<InstallPlatform, string> = { ANDROID: 'Android', IOS: 'iOS', WINDOWS: 'Windows' };

/** "Android 15" / "iOS 18" / "Windows 11 (26100)", or null once erased or never sent. */
export function osText(i: { platform: InstallPlatform | null; osVersion: string | null }): string | null {
  if (!i.osVersion) return null;
  return `${OS_NAMES[i.platform ?? 'ANDROID']} ${displayText(i.osVersion)}`;
}

const KINDS = { PHONE: 'Phone', TABLET: 'Tablet', DESKTOP: 'Computer' } as const;
const NETWORKS = { WIFI: 'Wi-Fi', MOBILE: 'Mobile data', ETHERNET: 'Cable', OTHER: 'Other', NONE: 'None' } as const;
const CONNECTIONS: Record<string, string> = { BLUETOOTH: 'Bluetooth', NETWORK: 'Network', USB: 'USB', SYSTEM: 'The device’s own print service' };
/** As each device names the store it was installed from. */
const SOURCES: Record<string, string> = {
  'com.android.vending': 'Google Play',
  'com.google.android.packageinstaller': 'An APK file',
  'com.android.packageinstaller': 'An APK file',
  appstore: 'App Store',
  testflight: 'TestFlight',
};

const gb = (mb: number) => `${(mb / 1024).toFixed(mb < 10 * 1024 ? 1 : 0)} GB`;

function languageText(tag: string): string {
  try {
    return new Intl.DisplayNames(['en'], { type: 'language' }).of(tag) ?? tag;
  } catch {
    return displayText(tag);
  }
}

function storageText(d: DeviceDetails): string | null {
  if (d.storageTotalMb === undefined) return null;
  return d.storageFreeMb === undefined ? gb(d.storageTotalMb) : `${gb(d.storageFreeMb)} free of ${gb(d.storageTotalMb)}`;
}

function screenText(d: DeviceDetails): string | null {
  const pixels = d.screenWidthPx !== undefined && d.screenHeightPx !== undefined ? `${d.screenWidthPx} × ${d.screenHeightPx}` : null;
  const inches = d.screenInches === undefined ? null : `${d.screenInches} inches`;
  return [pixels, inches].filter(Boolean).join(', ') || null;
}

function batteryText(d: DeviceDetails): string | null {
  if (d.batteryPercent === undefined) return null;
  return `${d.batteryPercent}%${d.charging ? ', charging' : ''}`;
}

function printerText(d: DeviceDetails): string | null {
  const p = d.printer;
  if (!p) return null;
  const parts = [p.name && displayText(p.name), p.connection && (CONNECTIONS[p.connection] ?? displayText(p.connection)), p.paperMm && `${p.paperMm} mm`];
  return parts.filter(Boolean).join(', ') || null;
}

/** The details that were said, in the order the page shows them. */
export function deviceFacts(d: DeviceDetails): Array<{ label: string; value: string }> {
  const facts: Array<[string, string | null | undefined]> = [
    ['Kind', d.kind && KINDS[d.kind]],
    ['Processor', d.cpu && displayText(d.cpu)],
    ['Memory', d.ramMb === undefined ? null : gb(d.ramMb)],
    ['Storage', storageText(d)],
    ['Screen', screenText(d)],
    ['Security update', d.securityPatch],
    ['Battery', batteryText(d)],
    ['Network', d.network && NETWORKS[d.network]],
    ['Mobile operator', d.carrier && displayText(d.carrier)],
    ['Language', d.language && languageText(d.language)],
    ['Time zone', d.timezone && displayText(d.timezone)],
    ['Bill printer', printerText(d)],
    ['Installed from', d.installedFrom && (SOURCES[d.installedFrom] ?? displayText(d.installedFrom))],
  ];
  return facts.flatMap(([label, value]) => (value ? [{ label, value }] : []));
}

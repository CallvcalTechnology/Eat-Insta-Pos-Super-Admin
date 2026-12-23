// How the website's app files (pos-backend D78) read in the console, and what is wrong with a chosen
// file before it is sent. The server reads the file itself and has the last word.

import { ApiError } from '@/lib/api/client';
import type { AppRelease, AppReleaseWarning, ReferralApp } from '@/lib/api/types';

/** The server's own limit. */
const MAX_BYTES = 250 * 1024 * 1024;

/** The website's link that always gives the file live now; it is the one to share. */
export const DOWNLOAD_LINK: Record<ReferralApp, string> = {
  IQ: 'https://business.eatinsta.com/download/eatinsta-pos-iq',
  LABH: 'https://business.eatinsta.com/download/labh-iq-pos',
};

export const releaseName = (r: Pick<AppRelease, 'appName' | 'versionName'>) => `${r.appName} ${r.versionName}`;

const ANDROID: Record<number, string> = {
  21: '5', 22: '5.1', 23: '6', 24: '7', 25: '7.1', 26: '8', 27: '8.1', 28: '9', 29: '10', 30: '11', 31: '12', 32: '12L', 33: '13', 34: '14', 35: '15', 36: '16',
};

/** API level 24 → "Android 7 or later". */
export const androidText = (minSdk: number): string => `Android ${ANDROID[minSdk] ?? `API ${minSdk}`} or later`;

/** Why a chosen file is not worth sending; null when it may be. */
export function fileProblem(file: Pick<File, 'name' | 'size'>): string | null {
  if (/\.aab$/i.test(file.name)) return 'This is an app bundle (.aab), which only Google Play can use. Choose the APK.';
  if (!/\.apk$/i.test(file.name)) return 'Choose an Android app file (.apk).';
  if (file.size === 0) return 'This file is empty.';
  if (file.size > MAX_BYTES) return 'This file is over 250 MB. Choose the release build.';
  return null;
}

/** The reasons, when the server asks to look twice before a file goes on the website. */
export function warningsIn(err: unknown): AppReleaseWarning[] | null {
  return err instanceof ApiError && err.details?.reason === 'CHECK_FIRST' ? (err.details.warnings as AppReleaseWarning[]) : null;
}

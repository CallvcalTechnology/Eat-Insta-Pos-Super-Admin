// The Server Settings form's draft (src/app/(app)/server-settings/page.tsx), kept apart so it can be tested.

import type { ServerSetting, ServerSettingsChange } from '@/lib/api/types';

/** What the form holds for one setting: its text (empty for a saved secret = keep it), or clear. */
export type Draft = Record<string, { text: string; clear: boolean }>;

export function initialDraft(settings: ServerSetting[]): Draft {
  return Object.fromEntries(settings.map((s) => [s.name, { text: s.secret ? '' : (s.value ?? ''), clear: false }]));
}

/** Only what changed, in the server's shape: a value sets it, null clears it. */
export function serverChange(settings: ServerSetting[], draft: Draft): ServerSettingsChange {
  const out: ServerSettingsChange = {};
  for (const s of settings) {
    const d = draft[s.name];
    if (!d) continue;
    if (d.clear) {
      if (s.saved) out[s.name] = null;
      continue;
    }
    const text = d.text.trim();
    if (s.secret) {
      if (text !== '') out[s.name] = text;
    } else if (text !== (s.value ?? '')) {
      out[s.name] = text === '' ? null : text;
    }
  }
  return out;
}

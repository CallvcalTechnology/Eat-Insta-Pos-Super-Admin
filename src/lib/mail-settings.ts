// The Email form's draft (src/components/admin/mail-settings.tsx), kept apart so it can be tested.

import type { MailProvider, MailSettings, MailSettingsChange, SmtpSecurity } from '@/lib/api/types';

export interface MailDraft {
  enabled: boolean;
  provider: MailProvider;
  fromEmail: string;
  fromName: string;
  replyTo: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  removeKey: boolean;
  smtpHost: string;
  smtpPort: string;
  smtpSecurity: SmtpSecurity;
  smtpUser: string;
  smtpPassword: string;
}

export const DEFAULT_PORT: Record<SmtpSecurity, number> = { TLS: 465, STARTTLS: 587, NONE: 25 };

export function mailDraft(s: MailSettings): MailDraft {
  return {
    enabled: s.enabled,
    provider: s.provider,
    fromEmail: s.fromEmail ?? '',
    fromName: s.fromName ?? '',
    replyTo: s.replyTo ?? '',
    region: s.region ?? '',
    accessKeyId: '',
    secretAccessKey: '',
    removeKey: false,
    smtpHost: s.smtpHost ?? '',
    smtpPort: s.smtpPort === null ? '' : String(s.smtpPort),
    smtpSecurity: s.smtpSecurity,
    smtpUser: s.smtpUser ?? '',
    smtpPassword: '',
  };
}

const orNull = (v: string) => (v.trim() === '' ? null : v.trim());

/** Only what changed, in the server's shape. An empty secret field keeps the saved secret. */
export function mailChange(s: MailSettings, d: MailDraft): MailSettingsChange {
  const out: MailSettingsChange = {};
  if (d.enabled !== s.enabled) out.enabled = d.enabled;
  if (d.provider !== s.provider) out.provider = d.provider;
  if (orNull(d.fromEmail) !== s.fromEmail) out.fromEmail = orNull(d.fromEmail);
  if (orNull(d.fromName) !== s.fromName) out.fromName = orNull(d.fromName);
  if (orNull(d.replyTo) !== s.replyTo) out.replyTo = orNull(d.replyTo);
  // Amazon SES
  if (orNull(d.region) !== s.region) out.region = orNull(d.region);
  if (d.removeKey) out.accessKeyId = null;
  else {
    if (d.accessKeyId.trim() !== '') out.accessKeyId = d.accessKeyId.trim();
    if (d.secretAccessKey.trim() !== '') out.secretAccessKey = d.secretAccessKey.trim();
  }
  // SMTP
  if (orNull(d.smtpHost) !== s.smtpHost) out.smtpHost = orNull(d.smtpHost);
  const port = d.smtpPort.trim() === '' ? null : Number(d.smtpPort);
  if (port !== s.smtpPort && (port === null || Number.isInteger(port))) out.smtpPort = port;
  if (d.smtpSecurity !== s.smtpSecurity) out.smtpSecurity = d.smtpSecurity;
  if (orNull(d.smtpUser) !== s.smtpUser) out.smtpUser = orNull(d.smtpUser);
  if (d.smtpPassword !== '' && orNull(d.smtpUser) !== null) out.smtpPassword = d.smtpPassword;
  return out;
}

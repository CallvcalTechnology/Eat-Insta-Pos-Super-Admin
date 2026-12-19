// Email settings form: SMTP or Amazon SES, and secrets are sent only when typed.

import { describe, expect, it } from 'vitest';
import type { MailSettings } from '@/lib/api/types';
import { mailChange, mailDraft } from '@/lib/mail-settings';

const saved: MailSettings = {
  enabled: true,
  provider: 'SES',
  fromEmail: 'no-reply@x.test',
  fromName: null,
  replyTo: null,
  region: 'ap-south-1',
  accessKeyIdEnding: 'WXYZ',
  secretSaved: true,
  secretUnreadable: false,
  smtpHost: null,
  smtpPort: null,
  smtpSecurity: 'STARTTLS',
  smtpUser: null,
  smtpPasswordSaved: false,
  smtpPasswordUnreadable: false,
  sendingWith: 'SES',
  lastTest: null,
  updatedAt: '2026-12-19T00:00:00Z',
};

describe('email settings form', () => {
  it('sends nothing untouched, and never an empty secret', () => {
    expect(mailChange(saved, mailDraft(saved))).toEqual({});
  });

  it('switches to SMTP with its server, port, login and password', () => {
    const d = { ...mailDraft(saved), provider: 'SMTP' as const, smtpHost: 'smtp.zoho.in', smtpPort: '465', smtpSecurity: 'TLS' as const, smtpUser: 'a@x.test', smtpPassword: 'pw' };
    expect(mailChange(saved, d)).toEqual({ provider: 'SMTP', smtpHost: 'smtp.zoho.in', smtpPort: 465, smtpSecurity: 'TLS', smtpUser: 'a@x.test', smtpPassword: 'pw' });
  });

  it('drops a password typed without a user name', () => {
    const d = { ...mailDraft(saved), provider: 'SMTP' as const, smtpHost: 'mail.x.test', smtpPassword: 'pw' };
    expect(mailChange(saved, d)).toEqual({ provider: 'SMTP', smtpHost: 'mail.x.test' });
  });
});

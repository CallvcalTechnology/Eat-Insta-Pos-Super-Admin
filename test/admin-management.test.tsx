// Admin Management: admin users, roles, the trail, settings, the palette, and exports.

import * as React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { unverified } from './business-fixtures';
import userEvent from '@testing-library/user-event';
import { jsonErr, jsonOk, pickOption, renderWithProviders } from './utils';
import AdminActivityPage from '@/app/(app)/admin-activity/page';
import AdminAuditPage from '@/app/(app)/admin-audit/page';
import AdminUsersPage from '@/app/(app)/admin-users/page';
import ApiLogsPage from '@/app/(app)/api-logs/page';
import PermissionsPage from '@/app/(app)/permissions/page';
import RoleTemplatesPage from '@/app/(app)/role-templates/page';
import RolesPage from '@/app/(app)/roles/page';
import ServerLogsPage from '@/app/(app)/server-logs/page';
import SettingsPage from '@/app/(app)/settings/page';
import { CommandPalette } from '@/components/shell/command-palette';
import { csvCell, toCsv } from '@/lib/csv';
import { actionText } from '@/lib/admin-actions';
import { activeNavItem, navFor, NAV_ITEMS } from '@/lib/nav';

const push = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push }),
  usePathname: () => '/admin-users',
  useSearchParams: () => new URLSearchParams(),
}));

const SUPER = { id: 'r-super', key: 'super_admin', name: 'Super Admin', color: '#5b45da', isSuperAdmin: true };
const SUPPORT = { id: 'r-support', key: 'support_agent', name: 'Support Agent', color: '#92610a', isSuperAdmin: false };
const PERMS = [
  { key: 'keys', label: 'Activation keys' },
  { key: 'team', label: 'Team' },
];
const role = (r: typeof SUPER, over: object = {}) => ({
  ...r,
  description: null,
  permissions: r.isSuperAdmin ? ['keys', 'team'] : ['keys'],
  isSystem: true,
  adminCount: 1,
  deletedAt: null,
  ...over,
});
const CUSTOM = role({ id: 'r-custom', key: 'custom', name: 'Custom', color: '#15724a', isSuperAdmin: false }, { isSystem: false });
const BOARD = { roles: [role(SUPER), role(SUPPORT), CUSTOM], permissions: PERMS };
const admin = (over: object) => ({
  id: 'a1',
  name: 'Asha Rao',
  email: 'asha@eatinsta.test',
  role: SUPER,
  status: 'ACTIVE',
  lastActiveAt: '2026-12-01T10:00:00.000Z',
  addedAt: '2026-11-30T10:00:00.000Z',
  isYou: false,
  ...over,
});
const paged = (items: unknown[], total = items.length) => ({ items, total, page: 1, limit: 50 });
const entry = (over: object = {}) => ({
  id: 'e1',
  at: '2026-12-01T10:00:00.000Z',
  actorName: 'Asha Rao',
  category: 'ROLE',
  action: 'role.update',
  entityType: 'Role',
  entityId: 'r-custom',
  entityLabel: 'Custom',
  changes: [{ field: 'permissions', before: 'keys', after: 'keys, team' }],
  ipAddress: '10.0.0.1',
  ...over,
});

let calls: Array<{ method: string; path: string; query: Record<string, string>; body: unknown }>;
let answers: Record<string, () => Response>;

beforeEach(() => {
  push.mockReset();
  calls = [];
  answers = {
    'GET /v1/platform/admins': () => jsonOk(paged([admin({ isYou: true }), admin({ id: 'a2', name: 'Ravi', email: 'ravi@eatinsta.test', role: SUPPORT, status: 'INVITED', lastActiveAt: null })])),
    'GET /v1/platform/roles': () => jsonOk(BOARD),
    'GET /v1/platform/role-templates': () => jsonOk({ roles: [role(SUPPORT, { isOwner: true, isSuperAdmin: undefined, name: 'Owner', permissions: ['keys', 'team'] })], permissions: PERMS }),
    'GET /v1/platform/audit-logs': () => jsonOk(paged([entry()])),
    // Who is signed in: Settings shows the One-time payment tab only with `subscriptions`.
    'GET /v1/platform/me': () =>
      jsonOk({ userId: 'u-me', name: 'Asha Rao', email: 'asha@eatinsta.test', grantedAt: '2026-12-01T00:00:00.000Z', role: SUPER, permissions: ['keys', 'team', 'settings'] }),
  };
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init: RequestInit = {}) => {
      const u = new URL(url);
      const method = init.method ?? 'GET';
      calls.push({ method, path: u.pathname, query: Object.fromEntries(u.searchParams), body: init.body ? JSON.parse(String(init.body)) : undefined });
      return Promise.resolve((answers[`${method} ${u.pathname}`] ?? (() => jsonOk({})))());
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

const sent = (method: string, path: string) => calls.filter((c) => c.method === method && c.path === path);

describe('Admin User', () => {
  it('lists admins with role, status and login, and never offers to suspend or remove yourself', async () => {
    const user = userEvent.setup();
    renderWithProviders(<AdminUsersPage />);
    expect(await screen.findByText('Ravi')).toBeInTheDocument();
    expect(screen.getByText('ravi@eatinsta.test')).toBeInTheDocument();
    expect(screen.getByText('Invited')).toBeInTheDocument();
    expect(screen.getByText('you')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Actions for Asha Rao' }));
    expect((await screen.findAllByRole('menuitem')).map((m) => m.textContent?.trim())).toEqual(['Change role']);
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Actions for Ravi' }));
    expect((await screen.findAllByRole('menuitem')).map((m) => m.textContent?.trim())).toEqual(['Change role', 'Suspend', 'Remove']);
  });

  it('adds an admin by their Google email, never defaulting to Super Admin, and asks for no password', async () => {
    answers['POST /v1/platform/admins/invite'] = () => jsonOk(admin({ id: 'a3', name: 'New Person', status: 'INVITED' }));
    const user = userEvent.setup();
    renderWithProviders(<AdminUsersPage />);
    await screen.findByText('Ravi');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Add admin' })).toBeEnabled());
    expect(screen.queryByRole('button', { name: /Invite by mobile/ })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Add admin' }));

    const dialog = await screen.findByRole('dialog');
    const add = within(dialog).getByRole('button', { name: 'Add admin' });
    expect(within(dialog).queryByLabelText(/password|mobile/i)).toBeNull();
    await user.type(within(dialog).getByLabelText(/^Name/), 'New Person');
    expect(add).toBeDisabled();
    await user.type(within(dialog).getByLabelText(/^Google account email/), 'new@eatinsta.test');
    await user.click(add);
    await waitFor(() =>
      expect(sent('POST', '/v1/platform/admins/invite')[0]?.body).toEqual({ name: 'New Person', email: 'new@eatinsta.test', roleId: SUPPORT.id }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it("shows the server's sentence on the field it blames, and stays open", async () => {
    answers['POST /v1/platform/admins/invite'] = () =>
      new Response(JSON.stringify({ success: false, code: 'CONFLICT', message: 'This person is already an admin', details: { field: 'email' } }), {
        status: 409,
        headers: { 'content-type': 'application/json' },
      });
    const user = userEvent.setup();
    renderWithProviders(<AdminUsersPage />);
    await screen.findByText('Ravi');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Add admin' })).toBeEnabled());
    await user.click(screen.getByRole('button', { name: 'Add admin' }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(/^Name/), 'Ravi');
    await user.type(within(dialog).getByLabelText(/^Google account email/), 'ravi@eatinsta.test');
    await user.click(within(dialog).getByRole('button', { name: 'Add admin' }));
    expect(await within(dialog).findByText('This person is already an admin')).toBeInTheDocument();
  });

  it('changes a role, suspends, and asks before removing', async () => {
    answers['PATCH /v1/platform/admins/a2'] = () => jsonOk(admin({ id: 'a2', name: 'Ravi' }));
    answers['DELETE /v1/platform/admins/a2'] = () => jsonOk(admin({ id: 'a2', name: 'Ravi', status: 'REMOVED' }));
    const user = userEvent.setup();
    renderWithProviders(<AdminUsersPage />);
    await screen.findByText('Ravi');
    const act = async (name: string) => {
      await user.click(screen.getByRole('button', { name: 'Actions for Ravi' }));
      await user.click(await screen.findByRole('menuitem', { name }));
    };
    await act('Change role');
    const dialog = await screen.findByRole('dialog');
    await pickOption(user, within(dialog).getByRole('combobox'), 'Custom');
    await user.click(within(dialog).getByRole('button', { name: 'Save role' }));
    await waitFor(() => expect(sent('PATCH', '/v1/platform/admins/a2')[0]?.body).toEqual({ roleId: CUSTOM.id }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await act('Suspend');
    await waitFor(() => expect(sent('PATCH', '/v1/platform/admins/a2')[1]?.body).toEqual({ status: 'SUSPENDED' }));

    await act('Remove');
    expect(sent('DELETE', '/v1/platform/admins/a2')).toHaveLength(0);
    await user.click(await screen.findByRole('button', { name: 'Remove admin' }));
    await waitFor(() => expect(sent('DELETE', '/v1/platform/admins/a2')).toHaveLength(1));
  });

  it('the filters reach the API, and return to page 1', async () => {
    const user = userEvent.setup();
    renderWithProviders(<AdminUsersPage />);
    await screen.findByText('Ravi');
    await user.click(screen.getByRole('button', { name: /^Filters/ }));
    await user.click(screen.getByRole('tab', { name: 'Removed' }));
    await waitFor(() => expect(sent('GET', '/v1/platform/admins').at(-1)?.query).toMatchObject({ status: 'REMOVED', page: '1' }));
  });
});

describe('Role', () => {
  it('locks Super Admin, saves only what changed, and forgets an undone change', async () => {
    answers['PATCH /v1/platform/roles/r-support'] = () => jsonOk(role(SUPPORT, { permissions: ['keys', 'team'] }));
    const user = userEvent.setup();
    renderWithProviders(<RolesPage />);
    expect(await screen.findByRole('switch', { name: 'Super Admin: Team' })).toBeDisabled();
    const team = screen.getByRole('switch', { name: 'Support Agent: Team' });
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    await user.click(team);
    expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();
    await user.click(team);
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    await user.click(team);
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(sent('PATCH', '/v1/platform/roles/r-support')[0]?.body).toEqual({ permissions: ['keys', 'team'] }));
  });

  it('only a custom role can be deleted, after a question; a deleted one is restored', async () => {
    answers['DELETE /v1/platform/roles/r-custom'] = () => jsonErr('IN_USE', '1 admin has this role — give them another one first', 409);
    answers['POST /v1/platform/roles/r-custom/restore'] = () => jsonOk(CUSTOM);
    const user = userEvent.setup();
    renderWithProviders(<RolesPage />);
    await screen.findByRole('button', { name: 'Delete Custom' });
    expect(screen.queryByRole('button', { name: 'Delete Support Agent' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Delete Custom' }));
    await user.click(await screen.findByRole('button', { name: 'Delete role' }));
    expect(await screen.findByText(/give them another one first/)).toBeInTheDocument();

    answers['GET /v1/platform/roles'] = () => jsonOk({ roles: [{ ...CUSTOM, deletedAt: '2026-12-01T10:00:00.000Z' }], permissions: PERMS });
    await user.click(screen.getByRole('button', { name: 'Deleted' }));
    await user.click(await screen.findByRole('button', { name: 'Restore' }));
    await waitFor(() => expect(sent('POST', '/v1/platform/roles/r-custom/restore')).toHaveLength(1));
    expect(sent('GET', '/v1/platform/roles').some((c) => c.query.deleted === 'true')).toBe(true);
  });

  it('adds a role with a name; store role templates use the same page at their own address', async () => {
    answers['POST /v1/platform/roles'] = () => jsonOk(CUSTOM);
    const user = userEvent.setup();
    const { unmount } = renderWithProviders(<RolesPage />);
    await screen.findByRole('switch', { name: 'Super Admin: Team' });
    await user.click(screen.getByRole('button', { name: 'Add role' }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(/^Name/), 'Finance');
    await user.click(within(dialog).getByRole('button', { name: 'Add role' }));
    await waitFor(() => expect(sent('POST', '/v1/platform/roles')[0]?.body).toEqual({ name: 'Finance' }));
    unmount();

    renderWithProviders(<RoleTemplatesPage />);
    expect(await screen.findByRole('switch', { name: 'Owner: Team' })).toBeDisabled();
    expect(sent('GET', '/v1/platform/role-templates')).toHaveLength(1);
  });

  it('Permission shows which role has what', async () => {
    renderWithProviders(<PermissionsPage />);
    const row = (await screen.findByText('Team')).closest('tr') as HTMLElement;
    expect(within(row).getAllByLabelText(/^(Yes|No)$/).map((e) => e.getAttribute('aria-label'))).toEqual(['Yes', 'No', 'No']);
  });
});

describe('the trail and the logs', () => {
  it('Admin Activity words each action; Audit Logs shows what changed', async () => {
    const { unmount } = renderWithProviders(<AdminActivityPage />);
    expect(await screen.findByText('Updated a role')).toBeInTheDocument();
    expect(screen.getByText('Asha Rao · Custom · 10.0.0.1')).toBeInTheDocument();
    unmount();

    renderWithProviders(<AdminAuditPage />);
    const row = (await screen.findByText('role.update')).closest('tr') as HTMLElement;
    expect(within(row).getByText('keys')).toHaveClass('line-through');
    expect(within(row).getByText('keys, team')).toBeInTheDocument();
    expect(actionText('something.new')).toBe('something.new');
  });

  it('API Logs says what is recorded, and marks an answer of a second as slow', async () => {
    const row = (id: string, latencyMs: number) => ({ id, at: '2026-12-01T10:00:00.000Z', method: 'GET', path: '/v1/platform/me', status: 200, latencyMs, clientApp: null, actorName: 'Asha Rao', ipAddress: null });
    answers['GET /v1/platform/api-logs'] = () => jsonOk(paged([row('1', 1000), row('2', 999)]));
    renderWithProviders(<ApiLogsPage />);
    expect(await screen.findByText('1000 ms')).toHaveClass('text-danger');
    expect(screen.getByText('999 ms')).not.toHaveClass('text-danger');
    expect(screen.getByText('All of this console’s requests, and failed or slow ones from phones and websites')).toBeInTheDocument();
  });

  it('API Logs and Server Logs filter on the server', async () => {
    answers['GET /v1/platform/api-logs'] = () =>
      jsonOk(paged([{ id: '1', at: '2026-12-01T10:00:00.000Z', method: 'GET', path: '/v1/platform/me', status: 403, latencyMs: 1200, clientApp: 'Labh IQ POS', actorName: null, ipAddress: null }]));
    answers['GET /v1/platform/server-logs'] = () =>
      jsonOk({ items: [{ id: 1, at: '2026-12-01T10:00:00.000Z', level: 'warn', service: 'server', message: 'careful' }] });
    const user = userEvent.setup();
    const { unmount } = renderWithProviders(<ApiLogsPage />);
    expect(await screen.findByText('/v1/platform/me')).toBeInTheDocument();
    expect(screen.getByText('1200 ms')).toHaveClass('text-danger');
    // Which app sent it (X-Client-App, backend D85).
    expect(screen.getByText('Labh IQ POS')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Filters/ }));
    await user.click(screen.getByRole('tab', { name: '4xx' }));
    await waitFor(() => expect(sent('GET', '/v1/platform/api-logs').at(-1)?.query).toMatchObject({ status: '4xx' }));
    await user.click(screen.getByRole('tab', { name: 'EatInsta POS IQ' }));
    await waitFor(() => expect(sent('GET', '/v1/platform/api-logs').at(-1)?.query).toMatchObject({ status: '4xx', app: 'EatInsta POS IQ' }));
    unmount();

    renderWithProviders(<ServerLogsPage />);
    expect(await screen.findByText('careful')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Filters/ }));
    await user.click(screen.getByRole('tab', { name: 'ERROR' }));
    await waitFor(() => expect(sent('GET', '/v1/platform/server-logs').at(-1)?.query).toMatchObject({ level: 'error' }));
  });

  it('an export cannot smuggle a formula into a spreadsheet', () => {
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(['+1', '-1', '@x'].map(csvCell)).toEqual([`"'+1"`, `"'-1"`, `"'@x"`]);
    expect(csvCell(null)).toBe('""');
    expect(toCsv([{ A: 1, B: 'x,y' }])).toBe('"A","B"\r\n"1","x,y"');
  });
});

describe('Admin Settings', () => {
  it('saves only the changed setting', async () => {
    const SETTINGS = { sessionHours: 720, auditRetentionDays: null, apiLogRetentionDays: 7, updatedAt: '2026-12-01T10:00:00.000Z' };
    answers['GET /v1/platform/settings'] = () => jsonOk(SETTINGS);
    answers['PATCH /v1/platform/settings'] = () => jsonOk({ ...SETTINGS, sessionHours: 8 });
    const user = userEvent.setup();
    renderWithProviders(<SettingsPage />);
    const select = await screen.findByRole('combobox', { name: 'Session timeout' });
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled();
    await pickOption(user, select, '8 hours');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(sent('PATCH', '/v1/platform/settings')[0]?.body).toEqual({ sessionHours: 8 }));
  });
});

describe('Admin Settings · Email (SMTP or Amazon SES)', () => {
  const MAIL = {
    enabled: false,
    provider: 'SES',
    region: null,
    fromEmail: null,
    fromName: null,
    replyTo: null,
    accessKeyIdEnding: null,
    secretSaved: false,
    secretUnreadable: false,
    smtpHost: null,
    smtpPort: null,
    smtpSecurity: 'STARTTLS',
    smtpUser: null,
    smtpPasswordSaved: false,
    smtpPasswordUnreadable: false,
    sendingWith: 'NONE',
    lastTest: null,
    updatedAt: '2026-12-18T10:00:00.000Z',
  };

  it('turns SES on with a key, sending only what changed, and never shows the secret', async () => {
    answers['GET /v1/platform/mail-settings'] = () => jsonOk(MAIL);
    const after = { ...MAIL, enabled: true, region: 'ap-south-1', fromEmail: 'no-reply@eatinsta.com', accessKeyIdEnding: 'WXYZ', secretSaved: true, sendingWith: 'SES', updatedAt: '2026-12-18T10:05:00.000Z' };
    answers['PATCH /v1/platform/mail-settings'] = () => {
      answers['GET /v1/platform/mail-settings'] = () => jsonOk(after);
      return jsonOk(after);
    };
    const user = userEvent.setup();
    renderWithProviders(<SettingsPage />);
    await user.click(screen.getByRole('tab', { name: /Email/ }));
    expect(await screen.findByText('Not sending email: sign-in by email code is off')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled();

    await user.click(screen.getByRole('switch', { name: 'Send email' }));
    await pickOption(user, screen.getByRole('combobox', { name: 'SES region' }), 'Asia Pacific (Mumbai) ap-south-1');
    await user.type(screen.getByLabelText('From address'), 'no-reply@eatinsta.com');
    await user.type(screen.getByLabelText('Access key ID'), 'AKIATESTKEY1234WXYZ');
    await user.type(screen.getByLabelText('Secret access key'), 'secret/abcdefghijklmnop');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() =>
      expect(sent('PATCH', '/v1/platform/mail-settings')[0]?.body).toEqual({
        enabled: true,
        region: 'ap-south-1',
        fromEmail: 'no-reply@eatinsta.com',
        accessKeyId: 'AKIATESTKEY1234WXYZ',
        secretAccessKey: 'secret/abcdefghijklmnop',
      }),
    );
    expect(await screen.findByText('Sending with Amazon SES')).toBeInTheDocument();
    expect(screen.getByLabelText('Secret access key')).toHaveValue('');
    expect(screen.getByText('Saved. Leave empty to keep it.')).toBeInTheDocument();
  });

  it('sends a test email and shows why it failed', async () => {
    const saved = { ...MAIL, enabled: true, region: 'ap-south-1', fromEmail: 'no-reply@eatinsta.com', sendingWith: 'SES' };
    answers['GET /v1/platform/mail-settings'] = () => jsonOk(saved);
    const tested = { ...saved, lastTest: { at: '2026-12-18T10:06:00.000Z', ok: false, error: 'MessageRejected: Email address is not verified.' }, updatedAt: '2026-12-18T10:06:00.000Z' };
    answers['POST /v1/platform/mail-settings/test'] = () => {
      answers['GET /v1/platform/mail-settings'] = () => jsonOk(tested);
      return jsonOk(tested);
    };
    const user = userEvent.setup();
    renderWithProviders(<SettingsPage />);
    await user.click(screen.getByRole('tab', { name: /Email/ }));
    await user.type(await screen.findByLabelText('Send a test email to'), 'owner@example.com');
    await user.click(screen.getByRole('button', { name: 'Send test email' }));
    await waitFor(() => expect(sent('POST', '/v1/platform/mail-settings/test')[0]?.body).toEqual({ to: 'owner@example.com' }));
    expect(await screen.findByText(/MessageRejected: Email address is not verified\./)).toBeInTheDocument();
  });

  it('switches to SMTP, and checks the credentials without sending', async () => {
    answers['GET /v1/platform/mail-settings'] = () => jsonOk(MAIL);
    const smtp = { ...MAIL, enabled: true, provider: 'SMTP', fromEmail: 'no-reply@eatinsta.com', smtpHost: 'smtp.zoho.in', smtpPort: 465, smtpSecurity: 'TLS', smtpUser: 'a@eatinsta.com', smtpPasswordSaved: true, sendingWith: 'SMTP', updatedAt: '2026-12-19T10:05:00.000Z' };
    answers['PATCH /v1/platform/mail-settings'] = () => {
      answers['GET /v1/platform/mail-settings'] = () => jsonOk(smtp);
      return jsonOk(smtp);
    };
    const checked = { ...smtp, lastTest: { at: '2026-12-19T10:06:00.000Z', ok: true, error: null, note: 'smtp.zoho.in:465 accepted the connection and the login.' } };
    answers['POST /v1/platform/mail-settings/check'] = () => {
      answers['GET /v1/platform/mail-settings'] = () => jsonOk(checked);
      return jsonOk(checked);
    };
    const user = userEvent.setup();
    renderWithProviders(<SettingsPage />);
    await user.click(screen.getByRole('tab', { name: /Email/ }));
    await user.click(await screen.findByRole('tab', { name: 'SMTP' }));
    await user.click(screen.getByRole('switch', { name: 'Send email' }));
    await user.type(screen.getByLabelText('From address'), 'no-reply@eatinsta.com');
    await user.type(screen.getByLabelText('Server'), 'smtp.zoho.in');
    await pickOption(user, screen.getByRole('combobox', { name: 'Security' }), 'SSL/TLS (port 465)');
    await user.type(screen.getByLabelText('User name'), 'a@eatinsta.com');
    await user.type(screen.getByLabelText('Password'), 'app-password');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() =>
      expect(sent('PATCH', '/v1/platform/mail-settings')[0]?.body).toEqual({
        enabled: true,
        provider: 'SMTP',
        fromEmail: 'no-reply@eatinsta.com',
        smtpHost: 'smtp.zoho.in',
        smtpPort: 465,
        smtpSecurity: 'TLS',
        smtpUser: 'a@eatinsta.com',
        smtpPassword: 'app-password',
      }),
    );
    expect(await screen.findByText('Sending with SMTP')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Check credentials' }));
    expect(await screen.findByText('smtp.zoho.in:465 accepted the connection and the login.')).toBeInTheDocument();
    expect(sent('POST', '/v1/platform/mail-settings/test')).toHaveLength(0);
  });
});

describe('⌘K and the sections', () => {
  it('offers and searches only what the role opens', async () => {
    answers['GET /v1/platform/businesses'] = () => jsonOk(paged([unverified({ id: 's1', name: 'Spice Route' })]));
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    renderWithProviders(<CommandPalette open onOpenChange={onOpenChange} permissions={['businesses']} />);
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getAllByRole('button').map((b) => b.textContent)).toEqual(['All Business', 'Active Business', 'Deleted Business', 'Business Types', 'Live Operations']);
    // A business is found by its key too, and there is one group of them.
    await user.type(within(dialog).getByRole('textbox', { name: 'Search' }), 'eik-008');
    expect(await within(dialog).findByText('Spice Route')).toBeInTheDocument();
    expect(within(dialog).getByText('EIK-008J')).toBeInTheDocument();
    expect(within(dialog).getByText('Jump to business')).toBeInTheDocument();
    expect(within(dialog).queryByText('Jump to store')).toBeNull();
    expect(new Set(calls.map((c) => c.path))).toEqual(new Set(['/v1/platform/businesses']));
    await user.keyboard('{Enter}');
    expect(push).toHaveBeenCalledWith('/businesses/s1');
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('a record lights its list, and a group with nothing left is dropped', () => {
    expect(activeNavItem('/businesses/abc')?.href).toBe('/businesses');
    expect(activeNavItem('/installs/abc')).toMatchObject({ href: '/businesses', capability: 'installs' });
    expect(activeNavItem('/keys/abc')).toMatchObject({ href: '/businesses', capability: 'keys' });
    expect(activeNavItem('/roles')?.href).toBe('/roles');
    expect(activeNavItem('/role-templates')?.href).toBe('/role-templates');
    expect(activeNavItem('/account')).toBeNull();
    expect(navFor(['keys'])).toEqual([]);
    expect(navFor(['businesses']).map((g) => g.label)).toEqual(['Business management', 'Live Operations']);
    expect(navFor(['overview', 'health']).map((g) => g.label)).toEqual(['Overview', 'System Health', 'Admin Management']);
    expect(navFor([])).toEqual([]);
    expect(new Set(NAV_ITEMS.map((n) => n.href)).size).toBe(NAV_ITEMS.length);
  });
});

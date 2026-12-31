// The daily copy (pos-backend D82): a business's own card, its column in the list, and Admin Settings.

import * as React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { jsonErr, jsonOk, pickOption, renderWithProviders } from './utils';
import BusinessPage from '@/app/(app)/businesses/[id]/page';
import BusinessesPage from '@/app/(app)/businesses/page';
import SettingsPage from '@/app/(app)/settings/page';
import { OverviewTab } from '@/components/business/record/overview-tab';
import { ShellContext } from '@/components/shell/shell-context';
import { actionText } from '@/lib/admin-actions';
import type { BusinessSummary, CopyDetail, DataCopySettings, PlatformMe } from '@/lib/api/types';
import { downloadCsv } from '@/lib/csv';
import { formatDateTime } from '@/lib/format';
import { appDetail, appPart, appSummary, copyDetail, copyHeld, copyStatus, webSummary } from './business-fixtures';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => '/businesses/a1',
  useSearchParams: () => new URLSearchParams('tab=backups'),
  useParams: () => ({ id: 'a1' }),
}));
vi.mock('@/lib/csv', () => ({ downloadCsv: vi.fn() }));

const A1 = '/v1/platform/businesses/a1';
const SETTINGS = '/v1/platform/settings/data-copy';
const settings = (over: Partial<DataCopySettings> = {}): DataCopySettings => ({
  available: true,
  mode: 'CHOSEN',
  everyHours: 24,
  manualBackupsPerDay: 3,
  shops: { all: 1240, chosen: 5, yes: 3, no: 1, saved: 2 },
  ...over,
});
const me = (key: string): PlatformMe => ({
  userId: 'me',
  name: 'Me',
  email: null,
  grantedAt: '2026-11-30T10:00:00.000Z',
  role: { id: 'r', key, name: 'Role', color: '#5b45da', isSuperAdmin: key === 'super_admin' },
  permissions: ['businesses', 'installs', 'settings', 'health'],
});

let calls: Array<{ method: string; path: string; body: unknown }>;
let answers: Record<string, () => Response | Promise<Response>>;

beforeEach(() => {
  calls = [];
  answers = { 'GET /v1/platform/me': () => jsonOk(me('super_admin')), [`GET ${SETTINGS}`]: () => jsonOk(settings()) };
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init: RequestInit = {}) => {
      const { pathname } = new URL(url);
      const method = init.method ?? 'GET';
      calls.push({ method, path: pathname, body: init.body ? JSON.parse(String(init.body)) : undefined });
      return Promise.resolve((answers[`${method} ${pathname}`] ?? (() => jsonOk({})))());
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

const sent = (method: string, path: string) => calls.filter((c) => c.method === method && c.path === path);
const show = (ui: React.ReactElement, role = 'super_admin') =>
  renderWithProviders(<ShellContext.Provider value={{ me: me(role), openPalette: vi.fn(), signOut: async () => {} }}>{ui}</ShellContext.Provider>);
/** An answer that comes only when it is let go. */
function later(data: unknown) {
  let release!: () => void;
  const answer = new Promise<Response>((resolve) => (release = () => resolve(jsonOk(data))));
  return { answer: () => answer, release };
}

describe("a business's daily copy", () => {
  const detail = (copy: Partial<CopyDetail> = {}, over: Partial<BusinessSummary> = {}) => appDetail({ ...over, app: appPart({ dataCopy: copyDetail(copy) }) });
  const open = async (copy: Partial<CopyDetail> = {}, over: Partial<BusinessSummary> = {}, role?: string) => {
    answers[`GET ${A1}`] = () => jsonOk(detail(copy, over));
    const shown = show(<BusinessPage />, role);
    const card = (await screen.findByRole('heading', { level: 2, name: 'Daily copy' })).closest('[data-section]') as HTMLElement;
    return { ...shown, card };
  };
  const savedHere = () => screen.queryByRole('heading', { level: 2, name: 'Saved here' })?.closest<HTMLElement>('[data-section]') ?? null;

  it('is on top of the Saved data tab, at its old address; its numbers come last, so they move nothing', async () => {
    await open();
    expect(screen.getByRole('link', { name: 'Saved data' })).toHaveAttribute('href', '/businesses/a1?tab=backups');
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Daily copy', 'Cloud backups', 'PINs', 'Saved here']);
  });

  const NOTHING = { savedAt: null, complete: false, held: null };
  it.each<[state: string, says: string, copy: Partial<CopyDetail>, over?: Partial<BusinessSummary>]>([
    // Nothing to explain: the next row follows at once.
    ['Saved', 'StateSavedLast saved', {}],
    // Never a plain green "Saved" while something is missing from it.
    ['Saved, records missing', 'StateSaved, records missingLast saved', { warning: 'SHORT' }],
    ['Saved, records missing', 'could not be read', { held: copyHeld({ skipped: 2 }) }],
    ['First copy not finished', 'sends the rest by itself', { savedAt: null, complete: false }],
    ['Not saved yet', 'the owner said yes', NOTHING],
    ['Owner said no', 'they can still say yes', { ...NOTHING, answer: 'NO' }],
    ['No answer yet', 'saves nothing without a yes', { ...NOTHING, answer: null, answeredAt: null }],
    // Closed, whatever was answered and saved before; and why.
    ['Closed for this shop', 'only chosen shops may save', { on: false, chosen: false }],
    ['Closed for this shop', 'Off for every shop', { on: false, mode: 'OFF' }],
    ['Closed for this shop', 'a suspended or closed business saves nothing', { on: false }, { status: 'SUSPENDED' }],
  ])('says "%s": %s', async (state, says, copy, over) => {
    const { card } = await open(copy, over);
    expect(within(card).getByText(state)).toBeInTheDocument();
    expect(card).toHaveTextContent(says);
  });

  it('says when, up to which day, by which phone and how much, and links to that phone', async () => {
    const { card } = await open();
    expect(card).toHaveTextContent(`Last saved${formatDateTime('2026-12-24T08:00:00.000Z')}`);
    expect(card).toHaveTextContent('Everything up to23 Dec 2026');
    expect(within(card).getByRole('link', { name: 'Phone A' })).toHaveAttribute('href', '/installs/i1');
    expect(card).toHaveTextContent('realme RMX3660 · app 1.2.0 (9)');
    expect(card).toHaveTextContent(`Owner’s answerYes, ${formatDateTime('2026-12-20T07:00:00.000Z')}`);
    const numbers = within(savedHere()!).getAllByRole('row').map((r) => within(r).getAllByRole('cell').map((c) => c.textContent));
    expect(numbers).toEqual([
      ['Menu items', '42'],
      ['Customers', '1,310'],
      ['Team members', '4'],
      ['Suppliers', '6'],
      ['Materials', '18'],
      ['Orders', '1,240'],
      ['Bills', '1,198'],
      ['Current stock of materials', '17'],
    ]);
  });

  it('with nothing held there are no numbers, no phone and nothing to erase', async () => {
    const { card } = await open({ ...NOTHING, answer: null, answeredAt: null });
    expect(card).toHaveTextContent('Last savedNot yet');
    expect(card).toHaveTextContent('Phone that saves—');
    expect(savedHere()).toBeNull();
    expect(within(card).queryByRole('button', { name: 'Erase saved data' })).toBeNull();
  });

  it('warns in plain words, and only when there is something to look at', async () => {
    const { card, unmount } = await open({ warning: 'LATE', held: copyHeld({ skipped: 1 }) });
    expect(card).toHaveTextContent('Its phones are in use, but nothing was saved for 3 days.');
    expect(card).toHaveTextContent('1 record could not be read when it came, so it is not in the copy.');
    unmount();
    const short = await open({ warning: 'SHORT', held: copyHeld({ skipped: 1200 }) });
    expect(short.card).toHaveTextContent('Some records are missing on our side');
    expect(short.card).toHaveTextContent('1,200 records could not be read when they came, so they are not in the copy.');
    short.unmount();
    expect((await open()).card).not.toHaveTextContent(/nothing was saved for|missing on our side|could not be read/);
  });

  it('is opened and closed for one shop while chosen shops may save, and the button waits for the answer', async () => {
    const user = userEvent.setup();
    const { card } = await open({ ...NOTHING, on: false, chosen: false, answer: null, answeredAt: null });
    const opened = later(detail({ ...NOTHING, answer: null, answeredAt: null }));
    answers[`PUT ${A1}/data-copy`] = opened.answer;
    await user.click(within(card).getByRole('button', { name: 'Open for this shop' }));
    expect(within(card).getByRole('button', { name: 'Open for this shop' })).toBeDisabled();
    expect(sent('PUT', `${A1}/data-copy`)[0]!.body).toEqual({ on: true });

    answers[`GET ${A1}`] = () => jsonOk(detail({ ...NOTHING, answer: null, answeredAt: null }));
    opened.release();
    expect(await within(card).findByText('No answer yet')).toBeInTheDocument();
    expect(await screen.findByText('Daily copy opened for this shop')).toBeInTheDocument();
    answers[`PUT ${A1}/data-copy`] = () => jsonOk(detail({ on: false, chosen: false }));
    await user.click(within(card).getByRole('button', { name: 'Close for this shop' }));
    await waitFor(() => expect(sent('PUT', `${A1}/data-copy`)[1]!.body).toEqual({ on: false }));
    expect(await screen.findByText('Daily copy closed for this shop')).toBeInTheDocument();
  });

  it.each(['OFF', 'ALL'] as const)('offers no switch for one shop while the mode is %s', async (mode) => {
    const { card } = await open({ mode, on: mode === 'ALL' });
    expect(within(card).queryByRole('button', { name: /for this shop/ })).toBeNull();
  });

  it('erasing asks first, says it is for an owner’s request and that it needs a new yes, then shows it gone', async () => {
    const user = userEvent.setup();
    const { card } = await open();
    await user.click(within(card).getByRole('button', { name: 'Erase saved data' }));
    const dialog = await screen.findByRole('dialog', { name: 'Erase the saved data of Cafe Nila?' });
    for (const text of ['Only when its owner asked us to', 'is deleted for good', 'This cannot be undone.', 'only after the owner says yes again']) expect(dialog).toHaveTextContent(text);
    expect(dialog.querySelector('p p, p div')).toBeNull();
    expect(sent('POST', `${A1}/data/erase`)).toHaveLength(0);

    answers[`POST ${A1}/data/erase`] = answers[`GET ${A1}`] = () =>
      jsonOk(detail({ ...NOTHING, answer: null, answeredAt: null, erasedAt: '2026-12-24T09:00:00.000Z' }));
    await user.click(within(dialog).getByRole('button', { name: 'Erase saved data' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(sent('POST', `${A1}/data/erase`)[0]!.body).toEqual({});
    expect(card).toHaveTextContent('No answer yet');
    expect(card).toHaveTextContent(`Erased on${formatDateTime('2026-12-24T09:00:00.000Z')}`);
    expect(within(card).queryByRole('button', { name: 'Erase saved data' })).toBeNull();
  });

  it("an erase the server refuses says so in its words, and the dialog stays for another try", async () => {
    answers[`POST ${A1}/data/erase`] = () => jsonErr('NOT_FOUND', 'Business not found', 404);
    const user = userEvent.setup();
    const { card } = await open();
    await user.click(within(card).getByRole('button', { name: 'Erase saved data' }));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Erase saved data' }));
    expect(await screen.findByText(/Business not found/)).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('a read-only admin sees all of it, and no buttons', async () => {
    const { card } = await open({ warning: 'LATE' }, {}, 'read_only');
    expect(savedHere()).toHaveTextContent('Menu items42');
    expect(card).toHaveTextContent('nothing was saved for 3 days');
    expect(within(card).queryAllByRole('button')).toHaveLength(0);
  });

  it('a server without D82 breaks neither the tab nor the overview: both show the rest', async () => {
    // Undefined is left out of the JSON, as that server leaves these out.
    const app = appPart({ description: undefined, cuisines: undefined, hours: undefined, hoursStatus: undefined, photos: undefined, dataCopy: undefined });
    const old = appDetail({ dataCopy: undefined, app });
    answers[`GET ${A1}`] = () => jsonOk(old);
    const tab = show(<BusinessPage />);
    await screen.findByRole('heading', { level: 2, name: 'PINs' });
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Cloud backups', 'PINs']);
    tab.unmount();
    show(<OverviewTab business={old} />);
    expect(screen.getByRole('heading', { level: 2, name: 'Store details' }).closest('[data-section]')).toHaveTextContent('No store details');
    expect(screen.getByRole('heading', { level: 2, name: 'Owner' })).toBeInTheDocument();
  });

  it('without backup files it promises none', async () => {
    answers[`GET ${A1}`] = () => jsonOk(appDetail({ app: appPart({ backups: [] }) }));
    show(<BusinessPage />);
    const card = (await screen.findByRole('heading', { level: 2, name: 'Cloud backups' })).closest('[data-section]') as HTMLElement;
    expect(card).toHaveTextContent('The daily copy takes their place.');
    expect(card).not.toHaveTextContent(/once a day|uploads/);
  });
});

describe('the Saved data column of All Business', () => {
  const HOUR = 3_600_000;
  const rows = [
    appSummary({ id: 's1', name: 'Saved Shop', dataCopy: copyStatus({ savedAt: new Date(Date.now() - 2 * HOUR).toISOString() }) }),
    appSummary({ id: 's2', name: 'Late Shop', dataCopy: copyStatus({ savedAt: new Date(Date.now() - 5 * 24 * HOUR).toISOString(), warning: 'LATE' }) }),
    appSummary({ id: 's3', name: 'Short Shop', dataCopy: copyStatus({ savedAt: new Date(Date.now() - 3 * HOUR).toISOString(), warning: 'SHORT' }) }),
    appSummary({ id: 's4', name: 'New Shop', dataCopy: copyStatus({ savedAt: null, complete: false }) }),
    appSummary({ id: 's5', name: 'No Shop', dataCopy: copyStatus({ savedAt: null, complete: false, answer: 'NO' }) }),
    appSummary({ id: 's6', name: 'Quiet Shop', dataCopy: copyStatus({ savedAt: null, complete: false, answer: null }) }),
    appSummary({ id: 's7', name: 'Stopped Shop', dataCopy: copyStatus({ savedAt: new Date(Date.now() - 24 * HOUR).toISOString(), answer: 'NO' }) }),
    webSummary({ id: 'w1', name: 'Web Shop' }),
  ];
  beforeEach(() => {
    answers['GET /v1/platform/businesses'] = () => jsonOk({ items: rows, total: rows.length, page: 1, limit: 50 });
    answers['GET /v1/platform/business-types'] = () => jsonOk({ categories: [] });
  });

  it('says when it was saved, or why not, with a badge for what needs a look; the web has none', async () => {
    show(<BusinessesPage />);
    await screen.findByText('Saved Shop');
    const at = screen.getAllByRole('columnheader').findIndex((h) => h.textContent === 'Saved data');
    const cell = (name: string) => within(screen.getByText(name).closest('tr')!).getAllByRole('cell')[at]!.textContent;
    expect(Object.fromEntries(rows.map((r) => [r.name, cell(r.name)]))).toEqual({
      'Saved Shop': '2 h ago',
      'Late Shop': '5 d agoLate',
      'Short Shop': '3 h agoRecords missing',
      'New Shop': 'Not yet',
      'No Shop': 'Said no',
      'Quiet Shop': 'No answer yet',
      'Stopped Shop': '1 d agoSaid no',
      'Web Shop': '—',
    });
  });

  it('is in the export too', async () => {
    const user = userEvent.setup();
    show(<BusinessesPage />);
    await screen.findByText('Saved Shop');
    await user.click(screen.getByRole('button', { name: 'Export' }));
    await waitFor(() => expect(downloadCsv).toHaveBeenCalledTimes(1));
    const saved = vi.mocked(downloadCsv).mock.calls[0]![1].map((r) => r['Saved data']);
    expect(saved).toEqual([rows[0]!.dataCopy!.savedAt, rows[1]!.dataCopy!.savedAt, rows[2]!.dataCopy!.savedAt, 'Not yet', 'Said no', 'No answer yet', rows[6]!.dataCopy!.savedAt, null]);
  });
});

describe('Admin Settings · Daily copy', () => {
  const open = async (role?: string) => {
    const user = userEvent.setup();
    show(<SettingsPage />, role);
    await user.click(await screen.findByRole('tab', { name: 'Daily copy' }));
    return user;
  };
  const who = () => screen.findByRole('combobox', { name: 'Who may save' });
  const often = () => screen.getByRole('combobox', { name: 'How often a phone saves' });
  const save = () => screen.getByRole('button', { name: 'Save changes' });

  it('shows who may save, how often, and where the shops stand; grey blocks hold their places first', async () => {
    const slow = later(settings());
    answers[`GET ${SETTINGS}`] = slow.answer;
    await open();
    expect(screen.getByText('Active app shops')).toBeInTheDocument();
    expect(document.querySelectorAll('.skeleton')).toHaveLength(8);
    slow.release();
    expect(await who()).toHaveTextContent('Chosen shops');
    expect(document.querySelectorAll('.skeleton')).toHaveLength(0);
    expect(often()).toHaveTextContent('Every 24 hours');
    expect(screen.getByRole('combobox', { name: 'Back up now, a shop a day' })).toHaveTextContent('3 a day');
    const facts = [...document.querySelectorAll('dt')].map((dt) => [dt.textContent, dt.nextElementSibling?.textContent]);
    expect(facts).toEqual([
      ['Active app shops', '1,240'],
      ['Opened one by one', '5'],
      ['Owners who said yes', '3'],
      ['Owners who said no', '1'],
      ['Shops with saved data', '2'],
    ]);
    expect(save()).toBeDisabled();
  });

  it('saves only what changed, without a question while it does not open to every shop', async () => {
    const saving = later(settings({ everyHours: 6 }));
    answers[`PUT ${SETTINGS}`] = saving.answer;
    const user = await open();
    await who();
    await pickOption(user, often(), 'Every 6 hours');
    await user.click(save());
    expect(save()).toBeDisabled();
    expect(sent('PUT', SETTINGS)[0]!.body).toEqual({ everyHours: 6 });
    expect(screen.queryByRole('dialog')).toBeNull();
    answers[`GET ${SETTINGS}`] = () => jsonOk(settings({ everyHours: 6 }));
    saving.release();
    expect(await screen.findByText('Daily copy settings saved')).toBeInTheDocument();
    // Nothing is left to save.
    expect(save()).toBeDisabled();
    expect(often()).toHaveTextContent('Every 6 hours');
  });

  it('opening it to all shops asks first, says to how many, and that each owner is asked', async () => {
    answers[`PUT ${SETTINGS}`] = () => jsonOk(settings({ mode: 'ALL' }));
    const user = await open();
    await pickOption(user, await who(), 'All shops');
    await user.click(save());
    const dialog = await screen.findByRole('dialog', { name: 'Open the daily copy to all shops?' });
    expect(dialog).toHaveTextContent('It opens to 1,240 active app shops');
    expect(dialog).toHaveTextContent('Their owners are asked on their phone first. Nothing is saved without their yes.');
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(sent('PUT', SETTINGS)).toHaveLength(0);

    await user.click(save());
    answers[`GET ${SETTINGS}`] = () => jsonOk(settings({ mode: 'ALL' }));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Open to all shops' }));
    await waitFor(() => expect(sent('PUT', SETTINGS)[0]!.body).toEqual({ mode: 'ALL' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(await who()).toHaveTextContent('All shops');
  });

  it('keeps an unusual saved interval to choose, in its place', async () => {
    answers[`GET ${SETTINGS}`] = () => jsonOk(settings({ everyHours: 48 }));
    const user = await open();
    await who();
    expect(often()).toHaveTextContent('Every 48 hours');
    await user.click(often());
    expect((await screen.findAllByRole('option')).map((o) => o.textContent)).toEqual(['Every 48 hours', 'Every 24 hours', 'Every 12 hours', 'Every 8 hours', 'Every 6 hours', 'Every 4 hours']);
  });

  it('without the server’s key it says why it must stay Off, and offers nothing else', async () => {
    answers[`GET ${SETTINGS}`] = () => jsonOk(settings({ available: false, mode: 'OFF' }));
    const user = await open();
    expect(await screen.findByText(/This server has no “Daily copy key” yet/)).toHaveTextContent('nothing can be saved and this must stay Off');
    await user.click(await who());
    const off = (name: string) => screen.getByRole('option', { name }).hasAttribute('data-disabled');
    await screen.findByRole('listbox');
    expect(['Off', 'Chosen shops', 'All shops'].map(off)).toEqual([false, true, true]);
  });

  it('a read-only admin sees the settings and the counts, and cannot change them', async () => {
    await open('read_only');
    expect(await who()).toBeDisabled();
    expect(often()).toBeDisabled();
    expect(screen.getByText('1,240')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save changes' })).toBeNull();
  });

  it('a failure offers a retry', async () => {
    answers[`GET ${SETTINGS}`] = () => jsonErr('INTERNAL', 'Something broke', 500);
    const user = await open();
    const retry = await screen.findByRole('button', { name: 'Try again' });
    answers[`GET ${SETTINGS}`] = () => jsonOk(settings());
    await user.click(retry);
    expect(await who()).toHaveTextContent('Chosen shops');
  });
});

it('the activity log words the daily copy in plain words', () => {
  for (const action of ['business.data_copy', 'business.erase_data', 'settings.data-copy']) expect(actionText(action)).not.toBe(action);
});

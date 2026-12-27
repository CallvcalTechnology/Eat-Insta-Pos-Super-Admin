// Businesses as the server sends them (pos-backend business-list.read.ts, business-detail.read.ts), for
// every page that shows one.

import type { AppBusinessPart, BusinessDetail, BusinessSummary, CopyDetail, CopyStatus, KeySummary, ShownKey, WebBusinessPart } from '@/lib/api/types';
import vectors from './fixtures/activation-key-vectors.json';

/** Saved today, and nothing wrong with it. */
export const copyStatus = (over: Partial<CopyStatus> = {}): CopyStatus => ({ savedAt: '2026-12-24T08:00:00.000Z', complete: true, answer: 'YES', on: true, warning: null, ...over });

export const copyHeld = (over: Partial<NonNullable<CopyDetail['held']>> = {}): NonNullable<CopyDetail['held']> => ({
  throughDay: 20261223,
  listsWhole: true,
  counts: { items: 42, customers: 1310, team_members: 4, suppliers: 6, stock_items: 18, categories: 7 },
  orders: 1240,
  bills: 1198,
  stockItems: 17,
  skipped: 0,
  checkFailedAt: null,
  installId: 'i1',
  devicePrefix: 'A',
  appVersion: '1.2.0',
  appBuild: 9,
  startedAt: '2026-12-20T08:00:00.000Z',
  ...over,
});

export const copyDetail = (over: Partial<CopyDetail> = {}): CopyDetail => ({
  ...copyStatus(),
  mode: 'CHOSEN',
  chosen: true,
  answeredAt: '2026-12-20T07:00:00.000Z',
  erasedAt: null,
  held: copyHeld(),
  ...over,
});

export const webSummary = (over: Partial<BusinessSummary> = {}): BusinessSummary => ({
  id: 'b1',
  kind: 'WEB',
  name: 'Spice Route',
  status: 'ACTIVE',
  statusReason: null,
  statusChangedAt: null,
  statusChangedBy: null,
  createdAt: '2026-11-01T10:00:00.000Z',
  owner: { userId: 'u1', name: 'Asha Rao', email: 'asha@spice.test', phone: '+919876543210' },
  contactPhone: '+919876543210',
  type: { category: 'Food & Beverage', type: 'Restaurant' },
  place: 'Bhubaneswar, Odisha',
  businessKey: null,
  activationKey: null,
  devices: null,
  members: 3,
  outlets: 2,
  lastBackupAt: null,
  dataCopy: null,
  salesUpload: null,
  last30: { bills: 1234, netMinor: 45600000 },
  lastActiveAt: '2026-12-01T10:00:00.000Z',
  detailsErasedAt: null,
  notStarted: false,
  ownerVerified: true,
  ...over,
});

export const appSummary = (over: Partial<BusinessSummary> = {}): BusinessSummary =>
  webSummary({
    id: 'a1',
    kind: 'APP',
    name: 'Cafe Nila',
    owner: { userId: 'u3', name: 'Nila Iyer', email: 'nila@cafe.test', phone: '+919844455566' },
    contactPhone: '+919844455566',
    type: { category: 'Cafés & Beverages', type: 'Coffee Shop' },
    place: 'Mysuru, Karnataka',
    businessKey: 'EB-7K2M-9QXA',
    activationKey: { id: 'k1', shortName: 'EIK-008J', status: 'ACTIVE' },
    devices: 2,
    members: 4,
    outlets: null,
    lastBackupAt: '2026-12-01T10:00:00.000Z',
    dataCopy: copyStatus(),
    salesUpload: 'ON',
    last30: { bills: 41, netMinor: 1834500 },
    ...over,
  });

/** An app business nobody has signed in on yet. */
export const unverified = (over: Partial<BusinessSummary> = {}): BusinessSummary =>
  appSummary({ id: 'a2', name: 'Corner Store', owner: null, ownerVerified: false, contactPhone: '+919833322211', type: null, place: null, businessKey: 'EB-3T8D-W4HN', salesUpload: 'NONE', lastBackupAt: null, dataCopy: copyStatus({ savedAt: null, complete: false, answer: null }), last30: { bills: 0, netMinor: 0 }, ...over });

export const appPart = (over: Partial<AppBusinessPart> = {}): AppBusinessPart => ({
  legalName: 'Nila Foods',
  addressLine: '1 MG Road',
  city: 'Mysuru',
  state: 'Karnataka',
  pincode: '570001',
  phone: '+919844455566',
  email: 'hello@cafe.test',
  gstin: '29ABCDE1234F1Z5',
  gstRegistration: 'REGULAR',
  fssaiNo: '12345678901234',
  timezone: 'Asia/Kolkata',
  currency: 'INR',
  description: 'Filter coffee and small plates',
  cuisines: ['South Indian', 'Cafe'],
  hours: [
    { closed: false, slots: [['07:00', '11:30'], ['16:00', '23:00']] },
    ...Array.from({ length: 5 }, () => ({ closed: false, slots: [['07:00', '23:00']] as [string, string][] })),
    // The owner closed Sundays; the phone still sends the times it had.
    { closed: true, slots: [['09:00', '23:00']] },
  ],
  hoursStatus: 'mainHours',
  photos: ['https://api.example.test/media/public/business_photo/one.jpg', 'https://api.example.test/media/public/business_photo/two.jpg'],
  registeredFrom: { ip: '203.0.113.7', country: 'IN', region: 'Karnataka', city: 'Mysuru' },
  infoUpdatedAt: '2026-12-01T10:00:00.000Z',
  counts: { items: 42, teamMembers: 4 },
  pin: { ownerPinSet: true, ownerPinChangedAt: null, staffWithPin: 2, lockouts: 0 },
  pinResets: [],
  backups: [{ id: 'bk1', bytes: 2_500_000, schema: 22, createdAt: '2026-12-01T10:00:00.000Z' }],
  dataCopy: copyDetail(),
  deviceList: [
    {
      id: 'i1',
      deviceModel: 'realme RMX3660',
      platform: 'ANDROID',
      osVersion: '15',
      appVersion: '1.0.0',
      appBuild: 1,
      clientApp: 'EatInsta POS IQ',
      device: { kind: 'PHONE', ramMb: 7600 },
      place: { ip: '49.36.10.1', country: 'IN', region: 'Maharashtra', city: 'Pune' },
      verification: 'APPLE',
      keyShortName: 'EIK-008J',
      firstCheckInAt: '2026-11-30T09:00:00.000Z',
      lastCheckInAt: '2026-12-01T09:00:00.000Z',
    },
  ],
  ...over,
});

const ACCOUNT: BusinessDetail['ownerAccount'] = {
  signsInWith: ['EMAIL_OTP'],
  signupPlace: null,
  lastLoginAt: '2026-12-01T09:00:00.000Z',
  createdAt: '2026-11-30T09:00:00.000Z',
  plan: { planName: 'Yearly', endsAt: '2027-11-30T09:00:00.000Z', status: 'ACTIVE' },
};

export const keySummary = (over: Partial<KeySummary> = {}): KeySummary => ({
  id: 'k1',
  shortName: 'EIK-008J',
  label: 'Cafe Nila',
  phone: '+919844455566',
  note: null,
  status: 'ACTIVE',
  origin: 'ADMIN',
  issuedAt: '2026-11-30T09:00:00.000Z',
  revokedAt: null,
  revokedReason: null,
  createdAt: '2026-11-30T09:00:00.000Z',
  installCount: 2,
  activeRestaurants: 1,
  lastCheckInAt: '2026-12-01T09:00:00.000Z',
  user: null,
  business: { id: 'a1', name: 'Cafe Nila', businessKey: 'EB-7K2M-9QXA', held: false, started: true },
  ...over,
});
export const shownKey = (over: Partial<ShownKey> = {}): ShownKey => ({ ...keySummary(), token: vectors.valid[0]!.text, ...over });

const NO_KEYS = { key: null, earlierKeys: [], keyMovedTo: null, subscription: null };

export const appDetail = (over: Partial<BusinessDetail> = {}): BusinessDetail => ({
  ...appSummary(), ownerAccount: ACCOUNT, activity: [], app: appPart(), web: null, ...NO_KEYS, key: shownKey(), subscription: ACCOUNT!.plan, ...over,
});

export const webDetail = (over: Partial<BusinessDetail> = {}, web: Partial<WebBusinessPart> = {}): BusinessDetail => ({
  ...webSummary(),
  ...NO_KEYS,
  ownerAccount: ACCOUNT,
  activity: [],
  app: null,
  web: { brandList: [], outletList: [], legalEntities: [], ...web },
  ...over,
});

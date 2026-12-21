// Businesses as the server sends them (pos-backend business-list.read.ts, business-detail.read.ts), for
// every page that shows one.

import type { AppBusinessPart, BusinessDetail, BusinessSummary, WebBusinessPart } from '@/lib/api/types';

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
  salesUpload: null,
  last30: { bills: 1234, netMinor: 45600000 },
  lastActiveAt: '2026-12-01T10:00:00.000Z',
  detailsErasedAt: null,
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
    salesUpload: 'ON',
    last30: { bills: 41, netMinor: 1834500 },
    ...over,
  });

/** An app business nobody has signed in on yet. */
export const unverified = (over: Partial<BusinessSummary> = {}): BusinessSummary =>
  appSummary({ id: 'a2', name: 'Corner Store', owner: null, contactPhone: '+919833322211', type: null, place: null, businessKey: 'EB-3T8D-W4HN', salesUpload: 'NONE', lastBackupAt: null, last30: { bills: 0, netMinor: 0 }, ...over });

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
  registeredFrom: { ip: '203.0.113.7', country: 'IN', region: 'Karnataka', city: 'Mysuru' },
  infoUpdatedAt: '2026-12-01T10:00:00.000Z',
  counts: { items: 42, teamMembers: 4 },
  pin: { ownerPinSet: true, ownerPinChangedAt: null, staffWithPin: 2, lockouts: 0 },
  pinResets: [],
  backups: [{ id: 'bk1', bytes: 2_500_000, schema: 22, createdAt: '2026-12-01T10:00:00.000Z' }],
  deviceList: [
    {
      id: 'i1',
      deviceModel: 'realme RMX3660',
      platform: 'ANDROID',
      osVersion: '15',
      appVersion: '1.0.0',
      appBuild: 1,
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

export const appDetail = (over: Partial<BusinessDetail> = {}): BusinessDetail => ({ ...appSummary(), ownerAccount: ACCOUNT, activity: [], app: appPart(), web: null, ...over });

export const webDetail = (over: Partial<BusinessDetail> = {}, web: Partial<WebBusinessPart> = {}): BusinessDetail => ({
  ...webSummary(),
  ownerAccount: ACCOUNT,
  activity: [],
  app: null,
  web: { brandList: [], outletList: [], legalEntities: [], ...web },
  ...over,
});

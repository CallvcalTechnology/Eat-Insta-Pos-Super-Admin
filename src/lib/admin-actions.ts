// The audit trail's codes in a person's words, and one colour per category (Callvcal's
// ADMIN_CAT_META, on our tokens). Pages never word these themselves.

import type { AuditCategory } from '@/lib/api/types';

const ACTIONS: Record<string, string> = {
  'admin.invite': 'Invited an admin',
  'admin.create': 'Added an admin',
  'admin.grant': 'Made a Super Admin',
  'admin.role': 'Changed an admin’s role',
  'admin.suspend': 'Suspended an admin',
  'admin.reactivate': 'Reactivated an admin',
  'admin.remove': 'Removed an admin',
  'admin.restore': 'Restored an admin',
  'role.create': 'Added a role',
  'role.update': 'Updated a role',
  'role.delete': 'Deleted a role',
  'role.restore': 'Restored a role',
  'store_role.create': 'Added a store role template',
  'store_role.update': 'Updated a store role template',
  'store_role.delete': 'Deleted a store role template',
  'store_role.restore': 'Restored a store role template',
  'settings.update': 'Changed admin settings',
  'settings.data-copy': 'Changed the daily copy settings',
  'key.create': 'Made an activation key',
  'key.revoke': 'Revoked an activation key',
  'passkey.add': 'Added a passkey',
  'passkey.remove': 'Removed a passkey',
  'key.replace': 'Replaced an activation key',
  'key.move': 'Moved an activation key between businesses',
  'payment.move': 'Moved a payment between businesses',
  'install.erase': 'Erased an install’s personal data',
  'store.erase': 'Erased a store’s sales data',
  'store.device.revoke': 'Revoked a phone’s sales token',
  'store.pin_reset': 'Opened an owner PIN reset',
  'store.pin_reset.cancel': 'Cancelled an owner PIN reset',
  'business.create': 'Created a business',
  'business.suspend': 'Suspended a business',
  'business.reactivate': 'Reactivated a business',
  'business.activate': 'Took a business off trial',
  'business.close': 'Closed a business',
  'business.restore': 'Restored a business',
  'business.erase_details': 'Erased a business’s details',
  'business.data_copy': 'Opened or closed the daily copy for a business',
  'business.erase_data': 'Erased a business’s saved data',
  'member.role': 'Changed a member’s role',
  'member.block': 'Blocked a member in a business',
  'member.unblock': 'Unblocked a member in a business',
  'member.remove': 'Removed a member from a business',
  'member.restore': 'Restored a member to a business',
  'business.type': 'Changed what kind of business a brand is',
  'business_category.create': 'Added a business type',
  'business_type.create': 'Added a business sub-type',
  'business_type.update': 'Changed a business type',
  'user.add': 'Added a user',
  'user.block': 'Blocked a user',
  'user.unblock': 'Unblocked a user',
  'user.delete': 'Deleted a user',
  'user.restore': 'Restored a user',
  'user.rename': 'Corrected a user’s name',
  'user.sign_out': 'Signed a user out everywhere',
  'app-release.upload': 'Uploaded an app file',
  'app-release.publish': 'Put an app file on the website',
  'app-release.withdraw': 'Took an app file off the website',
};

/** An action the console does not know yet is shown as its code. */
export const actionText = (action: string): string => ACTIONS[action] ?? action;

export interface CategoryMeta {
  label: string;
  /** Text and background classes. */
  tone: string;
  dot: string;
}

export const CATEGORIES: Record<AuditCategory, CategoryMeta> = {
  MEMBER: { label: 'Member', tone: 'bg-info-soft text-info', dot: 'bg-info' },
  ROLE: { label: 'Role', tone: 'bg-primary-soft text-primary', dot: 'bg-primary' },
  SETTINGS: { label: 'Settings', tone: 'bg-warning-soft text-warning', dot: 'bg-warning' },
  SECURITY: { label: 'Security', tone: 'bg-danger-soft text-danger', dot: 'bg-danger' },
  STORE: { label: 'Store', tone: 'bg-success-soft text-success', dot: 'bg-success' },
  INSTALL: { label: 'Install', tone: 'bg-info-soft text-info', dot: 'bg-info' },
  KEY: { label: 'Key', tone: 'bg-primary-soft text-primary', dot: 'bg-primary' },
  BUSINESS: { label: 'Business', tone: 'bg-warning-soft text-warning', dot: 'bg-warning' },
  USER: { label: 'User', tone: 'bg-info-soft text-info', dot: 'bg-info' },
  MARKETING: { label: 'Marketing', tone: 'bg-success-soft text-success', dot: 'bg-success' },
  SYSTEM: { label: 'System', tone: 'bg-surface-sunken text-fg-muted', dot: 'bg-fg-muted' },
};

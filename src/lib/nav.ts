// The console's sections, as the sidebar and ⌘K show them, and the capability each one needs
// (pos-backend src/modules/platform/capabilities.ts). Adding a section is one line here.

import {
  Activity,
  KeyRound,
  Layers,
  LockKeyhole,
  ScrollText,
  Server,
  Settings,
  Shield,
  ShieldCheck,
  Smartphone,
  Store,
  Terminal,
  UserCog,
  type LucideIcon,
} from 'lucide-react';
import type { AdminCapability } from '@/lib/api/types';

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  capability: AdminCapability;
}

export interface NavGroup {
  id: string;
  label: string;
  icon: LucideIcon;
  children: NavItem[];
}

export const NAV: NavGroup[] = [
  {
    id: 'stores',
    label: 'Store management',
    icon: Store,
    children: [
      { href: '/restaurants', label: 'Stores', icon: Store, capability: 'stores' },
      { href: '/installs', label: 'Installs', icon: Smartphone, capability: 'installs' },
      { href: '/keys', label: 'Activation keys', icon: KeyRound, capability: 'keys' },
    ],
  },
  {
    id: 'admin',
    label: 'Admin Management',
    icon: Shield,
    children: [
      { href: '/admin-users', label: 'Admin User', icon: UserCog, capability: 'team' },
      { href: '/roles', label: 'Role', icon: ShieldCheck, capability: 'team' },
      { href: '/permissions', label: 'Permission', icon: LockKeyhole, capability: 'team' },
      { href: '/role-templates', label: 'Store Role Templates', icon: Layers, capability: 'settings' },
      { href: '/admin-activity', label: 'Admin Activity', icon: Activity, capability: 'audit' },
      { href: '/admin-audit', label: 'Audit Logs', icon: ScrollText, capability: 'audit' },
      { href: '/api-logs', label: 'API Logs', icon: Terminal, capability: 'health' },
      { href: '/server-logs', label: 'Server Logs', icon: Server, capability: 'health' },
      { href: '/settings', label: 'Admin Settings', icon: Settings, capability: 'settings' },
    ],
  },
];

export const NAV_ITEMS: NavItem[] = NAV.flatMap((g) => g.children);

/** The entry a path belongs to: a record's page (`/keys/…`) lights its list. The longest match wins. */
export function activeNavItem(pathname: string | null): NavItem | null {
  let best: NavItem | null = null;
  for (const item of NAV_ITEMS) {
    const matches = pathname === item.href || pathname?.startsWith(`${item.href}/`);
    if (matches && (best === null || item.href.length > best.href.length)) best = item;
  }
  return best;
}

/** Only what this admin's role opens; a group with nothing left is dropped. */
export function navFor(permissions: readonly AdminCapability[]): NavGroup[] {
  return NAV.map((g) => ({ ...g, children: g.children.filter((c) => permissions.includes(c.capability)) })).filter((g) => g.children.length > 0);
}

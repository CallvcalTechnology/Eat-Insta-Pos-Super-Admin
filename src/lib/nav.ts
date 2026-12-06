// The console's sections, as the sidebar and ⌘K show them, and the capability each one needs
// (pos-backend src/modules/platform/capabilities.ts). The order is Callvcal super admin's. Adding a
// section is one line here.

import {
  Activity,
  BarChart3,
  CreditCard,
  Building2,
  HeartPulse,
  KeyRound,
  Layers,
  LayoutDashboard,
  LockKeyhole,
  Radio,
  Receipt,
  ScrollText,
  Server,
  Settings,
  Shield,
  ShieldCheck,
  Smartphone,
  Store,
  Tags,
  Terminal,
  Trash2,
  TrendingUp,
  UserCog,
  UserMinus,
  Users,
  UserX,
  type LucideIcon,
} from "lucide-react";
import type { AdminCapability } from "@/lib/api/types";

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

export type NavEntry = NavItem | NavGroup;
export const isGroup = (e: NavEntry): e is NavGroup => "children" in e;

export const NAV: NavEntry[] = [
  {
    href: "/overview",
    label: "Overview",
    icon: LayoutDashboard,
    capability: "overview",
  },
  {
    id: "businesses",
    label: "Business management",
    icon: Building2,
    children: [
      {
        href: "/businesses",
        label: "All Business",
        icon: Building2,
        capability: "businesses",
      },
      {
        href: "/active-businesses",
        label: "Active Business",
        icon: TrendingUp,
        capability: "businesses",
      },
      {
        href: "/deleted-businesses",
        label: "Deleted Business",
        icon: Trash2,
        capability: "businesses",
      },
      {
        href: "/business-types",
        label: "Business Types",
        icon: Tags,
        capability: "businesses",
      },
    ],
  },
  {
    id: "users",
    label: "User management",
    icon: Users,
    children: [
      { href: "/users", label: "All Users", icon: Users, capability: "users" },
      {
        href: "/blocked-users",
        label: "Blocked Users",
        icon: UserX,
        capability: "users",
      },
      {
        href: "/deleted-users",
        label: "Deleted Users",
        icon: UserMinus,
        capability: "users",
      },
    ],
  },
  {
    id: "stores",
    label: "Store management",
    icon: Store,
    children: [
      {
        href: "/restaurants",
        label: "Stores",
        icon: Store,
        capability: "stores",
      },
      {
        href: "/installs",
        label: "Installs",
        icon: Smartphone,
        capability: "installs",
      },
      {
        href: "/keys",
        label: "Activation keys",
        icon: KeyRound,
        capability: "keys",
      },
    ],
  },
  {
    id: "subscriptions",
    label: "Subscriptions",
    icon: CreditCard,
    children: [
      {
        href: "/plans",
        label: "Plans",
        icon: Tags,
        capability: "subscriptions",
      },
      {
        href: "/payments",
        label: "Payments",
        icon: Receipt,
        capability: "subscriptions",
      },
    ],
  },
  {
    href: "/live",
    label: "Live Operations",
    icon: Radio,
    capability: "stores",
  },
  {
    href: "/analytics",
    label: "Sales & Analytics",
    icon: BarChart3,
    capability: "analytics",
  },
  {
    href: "/health",
    label: "System Health",
    icon: HeartPulse,
    capability: "health",
  },
  {
    id: "admin",
    label: "Admin Management",
    icon: Shield,
    children: [
      {
        href: "/admin-users",
        label: "Admin User",
        icon: UserCog,
        capability: "team",
      },
      { href: "/roles", label: "Role", icon: ShieldCheck, capability: "team" },
      {
        href: "/permissions",
        label: "Permission",
        icon: LockKeyhole,
        capability: "team",
      },
      {
        href: "/role-templates",
        label: "Store Role Templates",
        icon: Layers,
        capability: "settings",
      },
      {
        href: "/admin-activity",
        label: "Admin Activity",
        icon: Activity,
        capability: "audit",
      },
      {
        href: "/admin-audit",
        label: "Audit Logs",
        icon: ScrollText,
        capability: "audit",
      },
      {
        href: "/api-logs",
        label: "API Logs",
        icon: Terminal,
        capability: "health",
      },
      {
        href: "/server-logs",
        label: "Server Logs",
        icon: Server,
        capability: "health",
      },
      {
        href: "/settings",
        label: "Admin Settings",
        icon: Settings,
        capability: "settings",
      },
    ],
  },
];

const itemsOf = (e: NavEntry): NavItem[] => (isGroup(e) ? e.children : [e]);
export const NAV_ITEMS: NavItem[] = NAV.flatMap(itemsOf);

/** The entry a path belongs to: a record's page (`/keys/…`) lights its list. The longest match wins. */
export function activeNavItem(pathname: string | null): NavItem | null {
  let best: NavItem | null = null;
  for (const item of NAV_ITEMS) {
    const matches =
      pathname === item.href || pathname?.startsWith(`${item.href}/`);
    if (matches && (best === null || item.href.length > best.href.length))
      best = item;
  }
  return best;
}

/** Only what this admin's role opens; a group with nothing left is dropped. */
export function navFor(permissions: readonly AdminCapability[]): NavEntry[] {
  const may = (i: NavItem) => permissions.includes(i.capability);
  return NAV.flatMap((e): NavEntry[] => {
    if (!isGroup(e)) return may(e) ? [e] : [];
    const children = e.children.filter(may);
    return children.length > 0 ? [{ ...e, children }] : [];
  });
}

/** The sections of `navFor`, in order. */
export const itemsFor = (permissions: readonly AdminCapability[]): NavItem[] =>
  navFor(permissions).flatMap(itemsOf);

// The console's sections, as the sidebar and ⌘K show them, and the capability each one needs
// (pos-backend src/modules/platform/capabilities.ts). The order is Callvcal super admin's. Adding a
// section is one line here.

import {
  Activity,
  BadgePercent,
  BarChart3,
  CreditCard,
  Building2,
  HeartPulse,
  Layers,
  LayoutDashboard,
  LockKeyhole,
  Megaphone,
  Radio,
  Receipt,
  ScrollText,
  Server,
  Settings,
  Shield,
  ShieldCheck,
  Tags,
  Terminal,
  Ticket,
  Trash2,
  TrendingUp,
  UserCog,
  UserMinus,
  Users,
  UserX,
  Wallet,
  Shirt,
  SlidersHorizontal,
  IndianRupee,
  Sparkles,
  Gauge,
  Smartphone,
  type LucideIcon,
} from "lucide-react";
import type { AdminCapability } from "@/lib/api/types";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  capability: AdminCapability;
  /** Shown to a Super Admin only, whatever the role's capabilities (the server checks it too). */
  superAdminOnly?: boolean;
  /**
   * Also opens for an admin with this capability; the page then shows only what that capability
   * allows (Admin Settings' One-time payment tab needs `subscriptions`, pos-backend D77).
   */
  orCapability?: AdminCapability;
  /** Record pages with no list of their own that sit under this section, each behind its own capability. */
  also?: ReadonlyArray<{ href: string; capability: AdminCapability }>;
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
        // An app business's devices and activation key are opened from it.
        also: [
          { href: "/installs", capability: "installs" },
          { href: "/keys", capability: "keys" },
        ],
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
    id: "subscriptions",
    label: "Subscriptions",
    icon: CreditCard,
    children: [
      // Plans are paused (pos-backend D77): /plans stays, out of the menu, for when they come back.
      // The one-time payment itself is set in Admin Settings → One-time payment.
      {
        href: "/discount-coupons",
        label: "Discount coupons",
        icon: BadgePercent,
        capability: "subscriptions",
      },
      {
        href: "/payments",
        label: "Payments",
        icon: Receipt,
        capability: "subscriptions",
        // The paused Plans page, out of the menu, keeps its permission check here.
        also: [{ href: "/plans", capability: "subscriptions" }],
      },
      {
        href: "/subscriptions",
        label: "Accounts with plans",
        icon: Users,
        capability: "subscriptions",
      },
      {
        href: "/events",
        label: "User activity",
        icon: Activity,
        capability: "events",
      },
    ],
  },
  {
    id: "marketing",
    label: "Influencer marketing",
    icon: Megaphone,
    children: [
      {
        href: "/marketing",
        label: "Overview",
        icon: LayoutDashboard,
        capability: "marketing",
      },
      {
        href: "/influencers",
        label: "Influencers",
        icon: Users,
        capability: "marketing",
      },
      {
        href: "/coupons",
        label: "Coupon codes",
        icon: Ticket,
        capability: "marketing",
      },
      {
        href: "/affiliate-sales",
        label: "Sales & commission",
        icon: IndianRupee,
        capability: "marketing",
      },
      {
        href: "/payouts",
        label: "Payouts",
        icon: Wallet,
        capability: "marketing",
      },
      {
        href: "/marketing-settings",
        label: "Program settings",
        icon: SlidersHorizontal,
        capability: "marketing",
      },
    ],
  },
  {
    id: "ai",
    label: "AI assistant",
    icon: Sparkles,
    children: [
      {
        href: "/ai-settings",
        label: "AI providers & limits",
        icon: SlidersHorizontal,
        capability: "ai",
      },
      {
        href: "/ai-learning",
        label: "Product learning",
        icon: Shirt,
        capability: "ai",
      },
      {
        href: "/ai-usage",
        label: "AI usage",
        icon: Gauge,
        capability: "ai",
      },
    ],
  },
  {
    href: "/app-downloads",
    label: "App downloads",
    icon: Smartphone,
    capability: "apps",
  },
  {
    href: "/live",
    label: "Live Operations",
    icon: Radio,
    capability: "businesses",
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
        orCapability: "subscriptions",
      },
      {
        href: "/server-settings",
        label: "Server Settings",
        icon: Server,
        capability: "settings",
        superAdminOnly: true,
      },
    ],
  },
];

const itemsOf = (e: NavEntry): NavItem[] => (isGroup(e) ? e.children : [e]);
export const NAV_ITEMS: NavItem[] = NAV.flatMap(itemsOf);

/**
 * The entry a path belongs to: a record's page lights its list. The longest match wins. A page under
 * an `also` path lights its section but keeps that path's capability, which the server checks too.
 */
export function activeNavItem(pathname: string | null): NavItem | null {
  let best: NavItem | null = null;
  let bestLength = 0;
  const under = (base: string) =>
    pathname === base || Boolean(pathname?.startsWith(`${base}/`));
  for (const item of NAV_ITEMS) {
    for (const at of [item, ...(item.also ?? [])]) {
      if (under(at.href) && at.href.length > bestLength) {
        best = at === item ? item : { ...item, capability: at.capability, orCapability: undefined };
        bestLength = at.href.length;
      }
    }
  }
  return best;
}

/** Whether these permissions open an entry: its capability, or its `orCapability`. */
export const mayOpen = (item: Pick<NavItem, "capability" | "orCapability">, permissions: readonly AdminCapability[]): boolean =>
  permissions.includes(item.capability) || (item.orCapability !== undefined && permissions.includes(item.orCapability));

/** Only what this admin's role opens; a group with nothing left is dropped. */
export function navFor(permissions: readonly AdminCapability[], isSuperAdmin = false): NavEntry[] {
  const may = (i: NavItem) => mayOpen(i, permissions) && (!i.superAdminOnly || isSuperAdmin);
  return NAV.flatMap((e): NavEntry[] => {
    if (!isGroup(e)) return may(e) ? [e] : [];
    const children = e.children.filter(may);
    return children.length > 0 ? [{ ...e, children }] : [];
  });
}

/** The sections of `navFor`, in order. */
export const itemsFor = (permissions: readonly AdminCapability[]): NavItem[] =>
  navFor(permissions).flatMap(itemsOf);

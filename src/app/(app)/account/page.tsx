'use client';

// My Account, from the top bar's menu: who is signed in, and how the console looks for them.

import * as React from 'react';
import { Check, Moon, Palette, Sun, UserCircle } from 'lucide-react';
import { RoleChip } from '@/components/admin/chips';
import { Panel, PanelPage } from '@/components/admin/panel';
import { Facts } from '@/components/frame/detail-page';
import { Avatar } from '@/components/shell/avatar';
import { displayText, formatDateTime, formatPhone } from '@/lib/format';
import { NAV_ITEMS } from '@/lib/nav';
import { useAdmin } from '@/lib/session';
import { useTheme } from '@/lib/theme';
import { cn } from '@/lib/utils';

const TABS = [
  { id: 'profile', label: 'Profile', icon: UserCircle },
  { id: 'appearance', label: 'Appearance', icon: Palette },
];

export default function AccountPage() {
  const [tab, setTab] = React.useState('profile');
  return (
    <PanelPage title="My Account" subtitle="Your profile and how the console looks" tabs={TABS} tab={tab} onTab={setTab}>
      {tab === 'profile' ? <Profile /> : <Appearance />}
    </PanelPage>
  );
}

function Profile() {
  const { me } = useAdmin();
  if (!me) return null;
  return (
    <Panel icon={UserCircle} title="Profile" subtitle="Your details on the admin console.">
      <div className="mb-5 flex items-center gap-4">
        <Avatar name={me.name} color={me.role.color} className="size-16 rounded-[18px] text-[22px] font-extrabold" />
        <div>
          <p className="text-[15px] font-bold text-fg">{displayText(me.name)}</p>
          <p className="mt-1">
            <RoleChip role={me.role} />
          </p>
        </div>
      </div>
      <Facts
        rows={[
          { label: 'Email', value: displayText(me.email) },
          { label: 'Mobile', value: formatPhone(me.phone) },
          { label: 'Admin since', value: formatDateTime(me.grantedAt) },
          { label: 'You can open', value: NAV_ITEMS.filter((n) => me.permissions.includes(n.capability)).map((n) => n.label).join(', ') || '—' },
        ]}
      />
    </Panel>
  );
}

const THEMES = [
  { id: 'light', label: 'Light', icon: Sun, text: 'Bright, the default.' },
  { id: 'dark', label: 'Dark', icon: Moon, text: 'Dim, for low light.' },
] as const;

function Appearance() {
  const { theme, setTheme } = useTheme();
  return (
    <Panel icon={Palette} title="Appearance" subtitle="How the admin console looks for you.">
      <div role="radiogroup" aria-label="Theme" className="grid grid-cols-2 gap-3">
        {THEMES.map((t) => {
          const on = t.id === theme;
          return (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setTheme(t.id)}
              className={cn('rounded-[14px] border-2 p-4 text-left transition', on ? 'border-primary bg-primary-soft' : 'border-border bg-surface')}
            >
              <span className="flex items-center justify-between">
                <span
                  className={cn(
                    'flex size-9 items-center justify-center rounded-[10px]',
                    on ? 'bg-surface text-primary' : 'bg-surface-sunken text-fg-muted',
                  )}
                >
                  <t.icon size={16} />
                </span>
                {on ? <Check size={16} className="text-primary" /> : null}
              </span>
              <span className="mt-2.5 block text-[13.5px] font-bold text-fg">{t.label}</span>
              <span className="block text-[11.5px] text-fg-muted">{t.text}</span>
            </button>
          );
        })}
      </div>
    </Panel>
  );
}

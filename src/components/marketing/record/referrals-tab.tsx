'use client';

// An influencer's record, Referrals tab: what their links brought, per app (clicks, installs, link
// opens, sign-ins, codes applied, checkouts, paid, refunds, revenue), and the latest events.

import * as React from 'react';
import { SectionCard } from '@/components/frame/detail-page';
import { RecordLink } from '@/components/shell/record-link';
import { Badge } from '@/components/ui/badge';
import { Segmented } from '@/components/ui/segmented';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import { rupees } from '@/lib/analytics/format';
import type { InfluencerDetail, MarketingPeriod, ReferralEventKind, ReferralFunnel } from '@/lib/api/types';
import { describeError } from '@/lib/describe-error';
import { displayText, formatCount, formatDateTime } from '@/lib/format';
import { useInfluencerReferrals } from '@/lib/hooks/marketing';
import { APP_LABEL, APP_SHORT, REFERRAL_EVENT_LABEL } from '@/lib/marketing';

const PERIODS: Array<{ value: MarketingPeriod; label: string }> = [
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
  { value: '90d', label: '90 days' },
  { value: 'all', label: 'All time' },
];

const ROWS: Array<{ key: keyof Omit<ReferralFunnel, 'app'>; label: string; hint: string; money?: boolean }> = [
  { key: 'clicks', label: 'Link clicks', hint: 'One per visitor per day, bots left out' },
  { key: 'installs', label: 'Installs', hint: 'First start after a Play install from the link (Android only)' },
  { key: 'linkOpens', label: 'App opened from the link', hint: 'The app was already installed' },
  { key: 'signIns', label: 'Accounts brought', hint: 'New accounts tied to this influencer' },
  { key: 'couponsApplied', label: 'Code applied', hint: 'At the paywall' },
  { key: 'checkouts', label: 'Started paying', hint: 'Razorpay order made' },
  { key: 'paid', label: 'Paid', hint: 'With the code, or by an account they brought' },
  { key: 'refunded', label: 'Refunded', hint: 'Whole refunds' },
  { key: 'revenueMinor', label: 'Revenue', hint: 'Paid, less refunds, GST included', money: true },
];

const TONE: Partial<Record<ReferralEventKind, 'success' | 'info' | 'danger' | 'warning'>> = {
  PAID: 'success',
  SIGN_IN: 'info',
  REFUNDED: 'danger',
  COUPON_APPLIED: 'warning',
};

export function ReferralsTab({ influencer: i }: { influencer: InfluencerDetail }) {
  const [period, setPeriod] = React.useState<MarketingPeriod>('all');
  const query = useInfluencerReferrals(i.id, period);
  const data = query.data;
  return (
    <>
      <SectionCard
        title="What their links brought"
        flush
        actions={<Segmented aria-label="Period" value={period} onChange={setPeriod} options={PERIODS} />}
      >
        {query.isLoading ? (
          <LoadingState />
        ) : query.isError || !data ? (
          <ErrorState description={describeError(query.error)} onRetry={() => void query.refetch()} />
        ) : (
          <Table>
            <THead>
              <tr>
                <TH>Step</TH>
                {data.funnel.map((f) => (
                  <TH key={f.app} align="right">
                    {f.app === 'ALL' ? 'All apps' : APP_LABEL[f.app]}
                  </TH>
                ))}
              </tr>
            </THead>
            <tbody>
              {ROWS.map((r) => (
                <TR key={r.key}>
                  <TD>
                    <span className="block font-semibold">{r.label}</span>
                    <span className="block text-[11.5px] text-fg-muted">{r.hint}</span>
                  </TD>
                  {data.funnel.map((f) => (
                    <TD key={f.app} align="right" className="tabular whitespace-nowrap">
                      {r.money ? rupees(f[r.key]) : formatCount(f[r.key])}
                    </TD>
                  ))}
                </TR>
              ))}
            </tbody>
          </Table>
        )}
      </SectionCard>
      <SectionCard title="Latest events" flush>
        {!data ? null : data.events.length === 0 ? (
          <EmptyState title="Nothing yet" description="Events appear when someone installs or opens an app from their link, signs in, or pays." />
        ) : (
          <Table>
            <THead>
              <tr>
                <TH>When</TH>
                <TH>Event</TH>
                <TH>App</TH>
                <TH>Account</TH>
                <TH align="right">Amount</TH>
              </tr>
            </THead>
            <tbody>
              {data.events.map((e) => (
                <TR key={e.id}>
                  <TD className="whitespace-nowrap text-[12px] text-fg-muted">{formatDateTime(e.createdAt)}</TD>
                  <TD>
                    <Badge tone={TONE[e.kind] ?? 'neutral'}>{REFERRAL_EVENT_LABEL[e.kind]}</Badge>
                    {e.couponCode ? <span className="ml-2 font-mono text-[11.5px] font-semibold">{e.couponCode}</span> : null}
                  </TD>
                  <TD className="text-[12.5px]">{e.app ? APP_SHORT[e.app] : '—'}</TD>
                  <TD className="max-w-56">
                    {e.user ? (
                      <>
                        <RecordLink href={`/users/${e.user.id}`} className="block truncate font-semibold">
                          {displayText(e.user.name)}
                        </RecordLink>
                        <span className="block truncate text-[12px] text-fg-muted">{displayText(e.user.email)}</span>
                      </>
                    ) : (
                      <span className="text-[12px] text-fg-muted">Not signed in</span>
                    )}
                  </TD>
                  <TD align="right" className="tabular whitespace-nowrap">
                    {e.amountMinor === null ? '—' : rupees(e.amountMinor)}
                  </TD>
                </TR>
              ))}
            </tbody>
          </Table>
        )}
      </SectionCard>
    </>
  );
}

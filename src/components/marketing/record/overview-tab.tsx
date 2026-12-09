'use client';

// An influencer's record, Overview tab: their figures, profile and partnership in Facts cards.

import Link from 'next/link';
import { Handshake, IndianRupee, MousePointerClick, ShoppingBag, Wallet } from 'lucide-react';
import { Facts, SectionCard } from '@/components/frame/detail-page';
import { MetricBand, MetricCard } from '@/components/frame/metric-card';
import { StageBadge } from '@/components/status/badges';
import { buttonVariants } from '@/components/ui/button';
import { rupees, rupeesCompact } from '@/lib/analytics/format';
import type { InfluencerDetail } from '@/lib/api/types';
import { formatCount, formatDate, formatDateTime } from '@/lib/format';
import { AGREEMENT_TERMS, FITS, followers, nicheLabel, percent } from '@/lib/marketing';

/** "ABCDE1234F" → "•••••1234F": enough to check, not enough to copy from a screen share. */
const maskPan = (pan: string) => `•••••${pan.slice(5)}`;

function channel(label: string, h: string | null, count: number | null, url: (h: string) => string) {
  if (!h && count === null) return '—';
  return (
    <span>
      {h ? (
        <a href={url(h)} target="_blank" rel="noreferrer" className="font-semibold text-primary hover:underline">
          @{h}
        </a>
      ) : null}
      {count !== null ? <span className="ml-1.5 text-fg-muted">{followers(count)} {label}</span> : null}
    </span>
  );
}

export function OverviewTab({ influencer: i }: { influencer: InfluencerDetail }) {
  const owed = i.commission.ON_HOLD.commissionMinor + i.commission.PAYABLE.commissionMinor;
  const partner = i.stage === 'PARTNER' || i.stage === 'PAUSED';
  return (
    <>
      <MetricBand columns={5}>
        <MetricCard icon={MousePointerClick} tone="info" label="Link clicks" value={formatCount(i.stats.clicks)} hint="One per visitor per day" />
        <MetricCard icon={ShoppingBag} tone="primary" label="Sales" value={formatCount(i.stats.sales)} hint="Refunds left out" />
        <MetricCard icon={IndianRupee} tone="success" label="Revenue" value={rupeesCompact(i.stats.revenueMinor)} hint="GST included" />
        <MetricCard icon={Wallet} tone="warning" label="Commission owed" value={rupees(owed)} hint={`${rupees(i.commission.PAYABLE.commissionMinor)} payable now`} />
        <MetricCard icon={Handshake} tone="neutral" label="Commission paid" value={rupees(i.commission.PAID.commissionMinor)} />
      </MetricBand>

      {!partner && !i.archivedAt ? (
        <div className="flex flex-wrap items-center gap-3 rounded-[14px] border border-primary-border bg-primary-soft px-4 py-3">
          <p className="min-w-0 flex-1 text-[13px] text-primary">
            Not a partner yet. Onboarding records the agreement, payout details and codes; their codes work once it is finished.
          </p>
          <Link href={`/influencers/${i.id}/onboard`} className={buttonVariants({ variant: 'primary', size: 'sm' })}>
            <Handshake /> {i.stage === 'ONBOARDING' ? 'Continue onboarding' : 'Onboard'}
          </Link>
        </div>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-2">
        <SectionCard title="Profile">
          <Facts
            rows={[
              { label: 'YouTube', value: channel('subscribers', i.youtubeHandle, i.youtubeSubscribers, (h) => `https://www.youtube.com/@${h}`) },
              { label: 'Instagram', value: channel('followers', i.instagramHandle, i.instagramFollowers, (h) => `https://www.instagram.com/${h}`) },
              { label: 'Engagement', value: percent(i.engagementPercent) },
              { label: 'Niche', value: nicheLabel(i.niche) },
              { label: 'Reaches restaurant owners', value: FITS.find((f) => f.value === i.audienceFit)?.label ?? 'Not checked' },
              { label: 'Email', value: i.email ?? '—' },
              { label: 'Phone', value: i.phone ?? '—' },
              { label: 'City · language', value: [i.city, i.language].filter(Boolean).join(' · ') || '—' },
              { label: 'Notes', value: i.notes ? <span className="whitespace-pre-line">{i.notes}</span> : '—' },
              { label: 'Added', value: formatDate(i.createdAt) },
            ]}
          />
        </SectionCard>
        <SectionCard title="Partnership">
          <Facts
            rows={[
              { label: 'Stage', value: <StageBadge stage={i.stage} /> },
              { label: 'Commission', value: i.commissionPercent === null ? 'Not agreed' : `${percent(i.commissionPercent)} of each sale, without GST` },
              { label: 'Agreement', value: i.agreementSignedOn ? `Signed ${formatDate(i.agreementSignedOn)}${i.agreementRef ? ` · ${i.agreementRef}` : ''}` : 'Not signed' },
              {
                label: 'Agreed to',
                value:
                  i.agreedTerms.length === 0 ? (
                    '—'
                  ) : (
                    <ul className="list-disc space-y-0.5 pl-4">
                      {AGREEMENT_TERMS.filter((t) => i.agreedTerms.includes(t.value)).map((t) => (
                        <li key={t.value}>{t.label}</li>
                      ))}
                    </ul>
                  ),
              },
              { label: 'Legal name', value: i.legalName ?? '—' },
              { label: 'PAN', value: i.pan ? maskPan(i.pan) : '—' },
              { label: 'GSTIN', value: i.gstin ?? 'Not registered' },
              { label: 'Pay to', value: i.payTo ?? '—' },
              { label: 'Marketing kit', value: i.kitSentOn ? `Sent ${formatDate(i.kitSentOn)}` : 'Not sent' },
              { label: 'Goes live', value: i.goesLiveAt ? formatDateTime(i.goesLiveAt) : 'Not set' },
              { label: 'Onboarded', value: i.onboardedAt ? formatDate(i.onboardedAt) : '—' },
            ]}
          />
        </SectionCard>
      </div>
    </>
  );
}

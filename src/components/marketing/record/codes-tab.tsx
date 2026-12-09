'use client';

// An influencer's record, Codes & link tab: their affiliate link, when their codes go live, and the codes.

import * as React from 'react';
import { CalendarClock, Copy } from 'lucide-react';
import { SectionCard } from '@/components/frame/detail-page';
import { CodesForm } from '@/components/marketing/codes-form';
import { CouponTable } from '@/components/marketing/coupon-table';
import { GoLiveDialog } from '@/components/marketing/go-live-dialog';
import { Button } from '@/components/ui/button';
import type { InfluencerDetail } from '@/lib/api/types';
import { copyText } from '@/lib/clipboard';
import { formatDateTime } from '@/lib/format';
import { useProgram } from '@/lib/hooks/marketing';

export function CodesTab({ influencer: i }: { influencer: InfluencerDetail }) {
  const [goLive, setGoLive] = React.useState(false);
  const program = useProgram();
  const live = i.coupons.filter((c) => c.status !== 'RETIRED');
  return (
    <>
      <SectionCard
        title="Affiliate link and go-live"
        actions={
          live.length > 0 ? (
            <Button size="sm" onClick={() => setGoLive(true)}>
              <CalendarClock /> {i.goesLiveAt ? 'Change go-live time' : 'Set go-live time'}
            </Button>
          ) : null
        }
      >
        <div className="space-y-3 text-[13px]">
          {i.linkUrl ? (
            <div className="flex flex-wrap items-center gap-2">
              <code className="rounded-[8px] bg-surface-muted px-2.5 py-1.5 font-mono text-[12.5px] text-fg">{i.linkUrl}</code>
              <Button size="sm" onClick={() => void copyText(i.linkUrl!, 'Link')}>
                <Copy /> Copy link
              </Button>
            </div>
          ) : (
            <p className="text-fg-muted">No link yet: it is made with the codes.</p>
          )}
          {i.linkUrl && program.data && !program.data.landingUrl ? (
            <p className="text-warning">Links do not work yet: set where they go in Program settings.</p>
          ) : null}
          <p className="text-fg-muted">
            {i.goesLiveAt
              ? `Goes live ${formatDateTime(i.goesLiveAt)}. The launch code works for the first ${program.data?.flashHours ?? 24} hours, the creator code from then on.`
              : 'Codes stay off until you set when their content goes live.'}
          </p>
        </div>
      </SectionCard>
      <SectionCard title="Codes" flush={i.coupons.length > 0}>
        {i.coupons.length > 0 ? <CouponTable rows={i.coupons} /> : <CodesForm influencer={i} />}
      </SectionCard>
      {goLive ? <GoLiveDialog influencer={i} onClose={() => setGoLive(false)} /> : null}
    </>
  );
}

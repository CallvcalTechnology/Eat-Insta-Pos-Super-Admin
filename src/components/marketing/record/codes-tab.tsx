'use client';

// An influencer's record, Codes & links tab: their link for each app, when their codes go live, and the codes.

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
import { useAppLinks, useProgram } from '@/lib/hooks/marketing';

export function CodesTab({ influencer: i }: { influencer: InfluencerDetail }) {
  const [goLive, setGoLive] = React.useState(false);
  const program = useProgram();
  const apps = useAppLinks();
  const live = i.coupons.filter((c) => c.status !== 'RETIRED');
  return (
    <>
      <SectionCard
        title="Links and go-live"
        actions={
          live.length > 0 ? (
            <Button size="sm" onClick={() => setGoLive(true)}>
              <CalendarClock /> {i.goesLiveAt ? 'Change go-live time' : 'Set go-live time'}
            </Button>
          ) : null
        }
      >
        <div className="space-y-3 text-[13px]">
          {i.links.length > 0 ? (
            <ul className="space-y-2">
              {i.links.map((l) => {
                const app = apps.data?.find((a) => a.app === l.app);
                const nowhere = app && !app.playUrl && !app.appStoreUrl && !app.webUrl && !(l.app === 'IQ' && program.data?.landingUrl);
                return (
                  <li key={l.app} className="flex flex-wrap items-center gap-2">
                    <span className="w-32 shrink-0 font-semibold">{l.name}</span>
                    <code className="rounded-[8px] bg-surface-muted px-2.5 py-1.5 font-mono text-[12.5px] text-fg">{l.url}</code>
                    <Button size="sm" onClick={() => void copyText(l.url, `${l.name} link`)}>
                      <Copy /> Copy
                    </Button>
                    {nowhere ? <span className="text-[12px] text-warning">Not working yet: set this app&rsquo;s store links in Program settings → Apps.</span> : null}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-fg-muted">No links yet: they are made with the codes.</p>
          )}
          {i.linkUrl ? (
            <p className="text-[12px] text-fg-muted">
              The older link <code className="font-mono">{i.linkUrl}</code> still works and opens EatInsta POS IQ.
            </p>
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

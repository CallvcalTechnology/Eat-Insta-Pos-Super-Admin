'use client';

// Onboarding step 5: the marketing kit, the content brief to send, and when their content goes live.

import * as React from 'react';
import { CalendarClock, Copy, ExternalLink } from 'lucide-react';
import { GoLiveDialog } from '@/components/marketing/go-live-dialog';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import type { InfluencerChange, InfluencerDetail, ProgramSettings } from '@/lib/api/types';
import { copyText } from '@/lib/clipboard';
import { formatDateTime } from '@/lib/format';
import { CONTENT_ITEMS, percent } from '@/lib/marketing';

/** The brief a partner gets: their codes and link, what to cover, and the rules. */
export function briefText(i: InfluencerDetail, p: ProgramSettings | undefined): string {
  const live = i.coupons.filter((c) => c.status !== 'RETIRED');
  const flash = live.find((c) => c.kind === 'FLASH');
  const creator = live.find((c) => c.kind === 'CREATOR');
  return [
    `EatInsta POS IQ: creator brief for ${i.name}`,
    '',
    flash ? `Launch code: ${flash.code}: ${percent(flash.discountPercent)} off for the first ${p?.flashHours ?? 24} hours after your post goes live.` : null,
    creator ? `Creator code: ${creator.code}: ${percent(creator.discountPercent)} off after that.` : null,
    'Codes work on the first payment for a restaurant, and again for each new one the same owner opens.',
    ...(i.links.length > 0
      ? ['Your links (description or bio): one per app, so we can see which app your audience chose.', ...i.links.map((l) => `• ${l.name}: ${l.url}`)]
      : i.linkUrl
        ? [`Your link (description or bio): ${i.linkUrl}`]
        : []),
    '',
    'Please cover:',
    ...CONTENT_ITEMS.map((c) => `• ${c.label}`),
    '',
    'Rules: label the post as an ad upfront (#ad, #collab or “Paid partnership”); share the codes only with your audience, never on coupon or deal sites; send us the content before you publish.',
  ]
    .filter((l) => l !== null)
    .join('\n');
}

export function LaunchStep({
  influencer: i,
  program,
  errors,
  onDraft,
}: {
  influencer: InfluencerDetail;
  program: ProgramSettings | undefined;
  errors: Record<string, string>;
  onDraft: (change: InfluencerChange | null) => void;
}) {
  const [kitSentOn, setKitSentOn] = React.useState(i.kitSentOn ?? '');
  const [goLive, setGoLive] = React.useState(false);
  React.useEffect(() => onDraft({ kitSentOn: kitSentOn || null }), [kitSentOn, onDraft]);
  const brief = briefText(i, program);

  return (
    <div className="space-y-5">
      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-fg">Marketing kit</h3>
        <div className="flex flex-wrap items-end gap-3">
          {program?.kitUrl ? (
            <a href={program.kitUrl} target="_blank" rel="noreferrer" className="flex h-9 items-center gap-1.5 text-[13px] font-semibold text-primary hover:underline">
              Open the kit <ExternalLink size={13} />
            </a>
          ) : (
            <p className="text-[13px] text-fg-muted">Add the kit&apos;s link (product demo, logos, screenshots) in Program settings.</p>
          )}
          <Field label="Kit sent on" htmlFor="kit-sent" error={errors.kitSentOn} className="ml-auto w-44">
            <Input id="kit-sent" type="date" value={kitSentOn} onChange={(e) => setKitSentOn(e.target.value)} />
          </Field>
        </div>
      </section>

      <section className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-fg">Content brief</h3>
          <Button size="sm" onClick={() => void copyText(brief, 'Brief')}>
            <Copy /> Copy brief
          </Button>
        </div>
        <pre className="scroll-thin max-h-44 overflow-auto whitespace-pre-wrap rounded-[14px] border border-border bg-surface-muted px-4 py-3 font-sans text-[12.5px] leading-relaxed text-fg">{brief}</pre>
      </section>

      <section className="flex flex-wrap items-center gap-3 rounded-[14px] border border-border px-4 py-3">
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold text-fg">Go-live</h3>
          <p className="text-[12.5px] text-fg-muted">
            {i.goesLiveAt ? `Goes live ${formatDateTime(i.goesLiveAt)}.` : 'Set this when their content is published; their codes stay off until then. It can be set later.'}
          </p>
        </div>
        <Button size="sm" onClick={() => setGoLive(true)} disabled={i.coupons.length === 0}>
          <CalendarClock /> {i.goesLiveAt ? 'Change' : 'Set go-live time'}
        </Button>
      </section>
      {goLive ? <GoLiveDialog influencer={i} onClose={() => setGoLive(false)} /> : null}
    </div>
  );
}

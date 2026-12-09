// How an influencer looks in every list and page of Influencer marketing. Written once.

import * as React from 'react';
import { Avatar } from '@/components/shell/avatar';
import { RecordLink } from '@/components/shell/record-link';
import type { InfluencerRow } from '@/lib/api/types';
import { followers, handle, nicheLabel } from '@/lib/marketing';

export function InfluencerCell({ influencer: i }: { influencer: Pick<InfluencerRow, 'id' | 'name' | 'niche' | 'city'> }) {
  return (
    <div className="flex items-center gap-2.5">
      <Avatar name={i.name} />
      <div className="min-w-0">
        <RecordLink href={`/influencers/${i.id}`} className="block truncate font-bold">
          {i.name}
        </RecordLink>
        <p className="truncate text-[11.5px] text-fg-muted">{[nicheLabel(i.niche), i.city].filter(Boolean).join(' · ')}</p>
      </div>
    </div>
  );
}

/** "YouTube @name · 1.2M" and "Instagram @name · 250K", one per line. */
export function ChannelsCell({ influencer: i }: { influencer: Pick<InfluencerRow, 'youtubeHandle' | 'youtubeSubscribers' | 'instagramHandle' | 'instagramFollowers'> }) {
  const lines = [
    i.youtubeHandle || i.youtubeSubscribers !== null ? { key: 'yt', label: 'YouTube', handle: handle(i.youtubeHandle), count: i.youtubeSubscribers } : null,
    i.instagramHandle || i.instagramFollowers !== null ? { key: 'ig', label: 'Instagram', handle: handle(i.instagramHandle), count: i.instagramFollowers } : null,
  ].filter((l) => l !== null);
  if (lines.length === 0) return <span className="text-fg-subtle">—</span>;
  return (
    <div className="space-y-0.5 text-[12px]">
      {lines.map((l) => (
        <p key={l.key} className="flex items-baseline gap-1.5 whitespace-nowrap">
          <span className="w-[62px] shrink-0 text-[11px] font-semibold text-fg-muted">{l.label}</span>
          <span className="max-w-40 truncate text-fg">{l.handle ?? '—'}</span>
          <span className="tabular font-bold text-fg">{followers(l.count)}</span>
        </p>
      ))}
    </div>
  );
}

/** A row that opens its record, unless the click was on a link, a button or a menu item in it. */
export function openOnRowClick(open: () => void) {
  return (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('a,button,[role=menuitem]')) return;
    open();
  };
}

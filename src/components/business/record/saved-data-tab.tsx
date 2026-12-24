'use client';

// What an app business keeps with us: its daily copy, the older encrypted backup files, its PIN facts, and how many
// records the daily copy holds. A server without D82 sends no `dataCopy`: the rest stands without it.

import { CloudBackupsCard } from '@/components/business/record/cloud-backups-card';
import { DailyCopyCard } from '@/components/business/record/daily-copy-card';
import { PinsCard } from '@/components/business/record/pins-card';
import { SavedHereCard } from '@/components/business/record/saved-here-card';
import type { AppBusinessPart, BusinessDetail } from '@/lib/api/types';

export function SavedDataTab({ business: b, app }: { business: BusinessDetail; app: AppBusinessPart }) {
  const copy = app.dataCopy;
  return (
    <>
      {copy ? <DailyCopyCard business={b} app={app} copy={copy} /> : null}
      <CloudBackupsCard app={app} />
      <PinsCard id={b.id} app={app} hasOwner={b.owner !== null} />
      {copy?.held ? <SavedHereCard held={copy.held} /> : null}
    </>
  );
}

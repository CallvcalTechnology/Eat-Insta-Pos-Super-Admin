'use client';

// What an app business keeps with us: its daily copy, the older encrypted backup files, and its PIN facts.

import { CloudBackupsCard } from '@/components/business/record/cloud-backups-card';
import { DailyCopyCard } from '@/components/business/record/daily-copy-card';
import { PinsCard } from '@/components/business/record/pins-card';
import type { AppBusinessPart, BusinessDetail } from '@/lib/api/types';

export function SavedDataTab({ business: b, app }: { business: BusinessDetail; app: AppBusinessPart }) {
  return (
    <>
      <DailyCopyCard business={b} app={app} />
      <CloudBackupsCard app={app} />
      <PinsCard id={b.id} app={app} hasOwner={b.owner !== null} />
    </>
  );
}

'use client';

/**
 * The website's app files (pos-backend D78), as a table in the Discount coupons frame. The one on
 * the website can be taken off; any other whose file is still kept can be put there.
 */

import * as React from 'react';
import { Copy, Download, Globe, GlobeOff } from 'lucide-react';
import { AppReleaseStatusBadge } from '@/components/status/badges';
import { RowMenu, RowMenuItem, RowMenuSeparator } from '@/components/ui/menu';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import type { AppRelease } from '@/lib/api/types';
import { androidText, DOWNLOAD_LINK, releaseName } from '@/lib/app-releases';
import { copyText } from '@/lib/clipboard';
import { displayText, fileSize, formatDateTime } from '@/lib/format';

export function AppReleaseTable({
  rows,
  busyId,
  onPublish,
  onWithdraw,
}: {
  rows: AppRelease[];
  /** The one being put on the website right now. */
  busyId?: string;
  onPublish: (r: AppRelease) => void;
  onWithdraw: (r: AppRelease) => void;
}) {
  return (
    <Table>
      <THead>
        <tr>
          <TH>App</TH>
          <TH>Version</TH>
          <TH align="right" className="hidden xl:table-cell">Size</TH>
          <TH className="hidden lg:table-cell">Uploaded</TH>
          <TH>Status</TH>
          <TH className="w-12" align="right">
            <span className="sr-only">Actions</span>
          </TH>
        </tr>
      </THead>
      <tbody>
        {rows.map((r) => (
          <TR key={r.id} className={r.status === 'REMOVED' ? 'opacity-60' : undefined}>
            <TD className="whitespace-nowrap font-semibold">{r.appName}</TD>
            <TD className="max-w-64">
              <span className="block truncate font-semibold">{displayText(r.versionName)}</span>
              <span className="block truncate text-[11.5px] text-fg-muted">
                Build {r.versionCode} · {androidText(r.minSdk)}
              </span>
              {r.testKey ? <span className="block text-[11.5px] text-warning">Development key</span> : null}
            </TD>
            <TD align="right" className="tabular hidden whitespace-nowrap xl:table-cell">
              {fileSize(r.bytes)}
            </TD>
            <TD className="hidden whitespace-nowrap lg:table-cell">
              <span className="block">{formatDateTime(r.uploadedAt)}</span>
              <span className="block text-[11.5px] text-fg-muted">{displayText(r.uploadedBy)}</span>
            </TD>
            <TD>
              <AppReleaseStatusBadge status={r.id === busyId ? 'BUSY' : r.status} />
            </TD>
            <TD align="right">
              {r.url ? (
                <RowMenu label={`Actions for ${releaseName(r)}`}>
                  <RowMenuItem asChild>
                    <a href={r.url}>
                      <Download /> Download file
                    </a>
                  </RowMenuItem>
                  {r.status === 'LIVE' ? (
                    <RowMenuItem onSelect={() => void copyText(DOWNLOAD_LINK[r.app], 'Link')}>
                      <Copy /> Copy download link
                    </RowMenuItem>
                  ) : null}
                  <RowMenuSeparator />
                  {r.status === 'LIVE' ? (
                    <RowMenuItem danger onSelect={() => onWithdraw(r)}>
                      <GlobeOff /> Take off the website
                    </RowMenuItem>
                  ) : (
                    <RowMenuItem onSelect={() => onPublish(r)}>
                      <Globe /> Put on the website
                    </RowMenuItem>
                  )}
                </RowMenu>
              ) : null}
            </TD>
          </TR>
        ))}
      </tbody>
    </Table>
  );
}

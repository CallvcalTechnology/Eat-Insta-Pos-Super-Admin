'use client';

/**
 * Codes, as a table: the Coupon codes page (every influencer's) and an influencer's own Codes tab.
 * Each row can be paused or resumed, given a use limit, or replaced when it leaks.
 */

import * as React from 'react';
import { Copy, Gauge, Pause, Play, Replace } from 'lucide-react';
import { toast } from 'sonner';
import { RecordLink } from '@/components/shell/record-link';
import { CouponStatusBadge } from '@/components/status/badges';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { RowMenu, RowMenuItem, RowMenuSeparator } from '@/components/ui/menu';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import { rupees } from '@/lib/analytics/format';
import type { CouponRow } from '@/lib/api/types';
import { copyText } from '@/lib/clipboard';
import { formErrors } from '@/lib/describe-error';
import { formatCount, formatDateTime } from '@/lib/format';
import { useReplaceCoupon, useUpdateCoupon } from '@/lib/hooks/marketing';
import { KIND_LABEL, percent } from '@/lib/marketing';

/** When a code works, in words. */
function windowText(c: CouponRow): string {
  if (!c.validFrom) return 'From go-live (not set yet)';
  if (!c.validTo) return `From ${formatDateTime(c.validFrom)}`;
  return `${formatDateTime(c.validFrom)} → ${formatDateTime(c.validTo)}`;
}

export function CouponTable({ rows, showInfluencer = false }: { rows: CouponRow[]; showInfluencer?: boolean }) {
  const update = useUpdateCoupon();
  const [limiting, setLimiting] = React.useState<CouponRow | null>(null);
  const [replacing, setReplacing] = React.useState<CouponRow | null>(null);
  return (
    <>
      <Table>
        <THead>
          <tr>
            <TH>Code</TH>
            {showInfluencer ? <TH>Influencer</TH> : null}
            <TH align="right">Discount</TH>
            <TH className="hidden lg:table-cell">Works</TH>
            <TH align="right">Uses</TH>
            <TH align="right" className="hidden xl:table-cell">Sales</TH>
            <TH>Status</TH>
            <TH className="w-12" align="right">
              <span className="sr-only">Actions</span>
            </TH>
          </tr>
        </THead>
        <tbody>
          {rows.map((c) => (
            <TR key={c.id} className={c.status === 'RETIRED' ? 'opacity-60' : undefined}>
              <TD>
                <span className="block font-mono text-[13px] font-bold tracking-wide">{c.code}</span>
                <span className="block text-[11.5px] text-fg-muted">{KIND_LABEL[c.kind]} code</span>
              </TD>
              {showInfluencer ? (
                <TD className="max-w-52">
                  <RecordLink href={`/influencers/${c.influencer.id}?tab=codes`} className="block truncate font-semibold">
                    {c.influencer.name}
                  </RecordLink>
                  {c.influencer.stage !== 'PARTNER' ? <span className="block text-[11.5px] text-warning">Not a partner: code is off</span> : null}
                </TD>
              ) : null}
              <TD align="right" className="tabular font-semibold">
                {percent(c.discountPercent)}
              </TD>
              <TD className="hidden whitespace-nowrap text-[12px] text-fg-muted lg:table-cell">{windowText(c)}</TD>
              <TD align="right" className="tabular font-semibold">
                {formatCount(c.uses)}
                {c.maxUses !== null ? <span className="font-normal text-fg-muted"> / {formatCount(c.maxUses)}</span> : null}
              </TD>
              <TD align="right" className="tabular hidden xl:table-cell">
                {c.revenueMinor > 0 ? rupees(c.revenueMinor) : '—'}
              </TD>
              <TD>
                <CouponStatusBadge status={c.status} />
              </TD>
              <TD align="right">
                <RowMenu label={`Actions for ${c.code}`}>
                  <RowMenuItem onSelect={() => void copyText(c.code, 'Code')}>
                    <Copy /> Copy code
                  </RowMenuItem>
                  {c.status === 'RETIRED' ? null : (
                    <>
                      <RowMenuSeparator />
                      {c.status === 'PAUSED' ? (
                        <RowMenuItem onSelect={() => update.mutate({ id: c.id, code: c.code, change: { paused: false } })}>
                          <Play /> Resume
                        </RowMenuItem>
                      ) : (
                        <RowMenuItem onSelect={() => update.mutate({ id: c.id, code: c.code, change: { paused: true } })}>
                          <Pause /> Pause
                        </RowMenuItem>
                      )}
                      <RowMenuItem onSelect={() => setLimiting(c)}>
                        <Gauge /> Set use limit
                      </RowMenuItem>
                      <RowMenuItem danger onSelect={() => setReplacing(c)}>
                        <Replace /> Replace code
                      </RowMenuItem>
                    </>
                  )}
                </RowMenu>
              </TD>
            </TR>
          ))}
        </tbody>
      </Table>
      {limiting ? <UseLimitDialog coupon={limiting} onClose={() => setLimiting(null)} /> : null}
      {replacing ? <ReplaceDialog coupon={replacing} onClose={() => setReplacing(null)} /> : null}
    </>
  );
}

function UseLimitDialog({ coupon, onClose }: { coupon: CouponRow; onClose: () => void }) {
  const update = useUpdateCoupon();
  const [text, setText] = React.useState(coupon.maxUses === null ? '' : String(coupon.maxUses));
  const n = text.trim() === '' ? null : /^\d+$/.test(text.trim()) ? Number(text.trim()) : Number.NaN;
  const ok = n === null || (Number.isInteger(n) && n > 0);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        size="sm"
        eyebrow={coupon.code}
        title="Set use limit"
        footer={
          <>
            <Button onClick={onClose} disabled={update.isPending}>
              Cancel
            </Button>
            <Button
              variant="primary"
              disabled={!ok}
              loading={update.isPending}
              onClick={() => update.mutate({ id: coupon.id, code: coupon.code, change: { maxUses: n } }, { onSuccess: onClose })}
            >
              Save
            </Button>
          </>
        }
      >
        <Field label="Most uses" htmlFor="coupon-max" error={ok ? undefined : 'A whole number above zero'} hint="Paid purchases with this code. Blank: no limit. A cap limits the damage if the code leaks.">
          <Input id="coupon-max" autoFocus inputMode="numeric" value={text} placeholder="No limit" onChange={(e) => setText(e.target.value)} />
        </Field>
      </DialogContent>
    </Dialog>
  );
}

function ReplaceDialog({ coupon, onClose }: { coupon: CouponRow; onClose: () => void }) {
  const replace = useReplaceCoupon();
  const [code, setCode] = React.useState('');
  const [error, setError] = React.useState<string | undefined>();
  const clean = code.trim().toUpperCase();
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        size="sm"
        eyebrow={coupon.code}
        title="Replace code"
        footer={
          <>
            <Button onClick={onClose} disabled={replace.isPending}>
              Cancel
            </Button>
            <Button
              variant="danger"
              disabled={!/^[A-Z0-9]{4,20}$/.test(clean)}
              loading={replace.isPending}
              onClick={() =>
                replace.mutate(
                  { id: coupon.id, code: clean },
                  {
                    onSuccess: onClose,
                    onError: (err) => {
                      const parts = formErrors(err, 'Could not replace the code. Please try again.');
                      setError(parts.fields.code);
                      if (parts.message) toast.error(parts.message);
                    },
                  },
                )
              }
            >
              Replace
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="rounded-[14px] bg-danger-soft px-4 py-3 text-[12.5px] leading-relaxed text-danger">
            {coupon.code} stops working for good. The new code keeps its discount, window and use limit. Ask the influencer to update their posts.
          </p>
          <Field label="New code" htmlFor="coupon-new" error={error} hint="4 to 20 letters and digits.">
            <Input
              id="coupon-new"
              autoFocus
              value={code}
              maxLength={20}
              className="font-mono uppercase"
              placeholder={`${coupon.code.replace(/\d+$/, '')}NEW`}
              onChange={(e) => {
                setCode(e.target.value);
                setError(undefined);
              }}
            />
          </Field>
        </div>
      </DialogContent>
    </Dialog>
  );
}

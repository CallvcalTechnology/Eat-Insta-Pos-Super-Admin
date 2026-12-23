'use client';

/**
 * How a key reaches its restaurant (EATINSTA_O1 plan, W2): the QR on the left
 * for in person, and on the right the WhatsApp-ready message with Copy
 * message, Copy key, Open in WhatsApp and Download QR.
 *
 * A restaurant owner usually has one phone, which cannot scan a QR shown on
 * itself, so remotely the message carries the key as text to paste. The app
 * reads the key out of the whole message.
 */

import * as React from 'react';
import { Copy, Download, MessageCircle } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { SectionCard } from '@/components/frame/detail-page';
import { KeyQr, downloadQr, drawQr } from '@/components/keys/key-qr';
import { shareMessage, whatsAppLink } from '@/lib/share-message';
import type { KeyDetail } from '@/lib/api/types';
import { copyText } from '@/lib/clipboard';

export function KeyShareCard({ keyDetail }: { keyDetail: KeyDetail }) {
  const { shortName, token, phone } = keyDetail;
  const message = React.useMemo(() => shareMessage({ shortName, token }), [shortName, token]);
  const drawing = React.useMemo(() => drawQr(token), [token]);

  return (
    <SectionCard title="Share this key">
      <div className="grid gap-6 md:grid-cols-[13.5rem_1fr]">
        <div className="w-full max-w-[13.5rem] rounded-md border border-border bg-white p-1">
          <KeyQr token={token} drawing={drawing} />
        </div>

        <div className="min-w-0 space-y-3">
          <p
            data-testid="share-message"
            className="whitespace-pre-wrap rounded-md border border-border bg-surface-muted px-3 py-2.5 text-sm text-fg [overflow-wrap:anywhere]"
          >
            {/* The key line in the mono face, as short names are; the text is
                the message, byte for byte (what Copy message copies). */}
            {message.slice(0, message.indexOf(token))}
            <span className="font-mono">{token}</span>
            {message.slice(message.indexOf(token) + token.length)}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {/* A plain link, styled by the shared button variants: pos-business's
                Button cannot take asChild (it always adds a loader slot). */}
            <a
              href={whatsAppLink(phone, message)}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ variant: 'primary', size: 'sm' })}
            >
              <MessageCircle /> Open in WhatsApp
            </a>
            <Button size="sm" onClick={() => void copyText(message, 'Message')}>
              <Copy /> Copy message
            </Button>
            <Button size="sm" onClick={() => void copyText(token, 'Key')}>
              <Copy /> Copy key
            </Button>
            <Button size="sm" onClick={() => downloadQr(drawing, `${shortName}.svg`)}>
              <Download /> Download QR
            </Button>
          </div>
          <p className="text-xs text-fg-subtle">
            {phone
              ? 'WhatsApp opens a chat with the owner’s phone, the message typed and not sent.'
              : 'No phone on this key: WhatsApp asks whom to send it to.'}{' '}
            Show the QR on this screen to scan it in person.
          </p>
        </div>
      </div>
    </SectionCard>
  );
}

/** Grey blocks where the QR, the message and its buttons go. */
export function SkeletonKeyShare() {
  return (
    <SectionCard title="Share this key">
      <div className="grid gap-6 md:grid-cols-[13.5rem_1fr]">
        <Skeleton className="aspect-square w-full max-w-[13.5rem]" />
        <div className="min-w-0 space-y-3">
          <Skeleton className="h-[142px] w-full" />
          <Skeleton className="h-8 w-[26rem] max-w-full" />
          <Skeleton className="h-3.5 w-[22rem] max-w-full" />
        </div>
      </div>
    </SectionCard>
  );
}

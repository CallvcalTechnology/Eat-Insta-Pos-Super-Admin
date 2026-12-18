// Where a sign-up or a store registration came from, by its IP. The place is the server's lookup
// in DB-IP City Lite, whose CC BY 4.0 licence asks every page that shows it to credit DB-IP.

import type { IpPlace } from '@/lib/api/types';
import { placeText } from '@/lib/format';

/** The credit the DB-IP licence asks for, as a small link. */
export function GeoCredit({ compact = false }: { compact?: boolean }) {
  return (
    <a
      href="https://db-ip.com"
      target="_blank"
      rel="noopener noreferrer"
      className="text-[10.5px] font-normal text-fg-subtle underline-offset-2 hover:underline"
      onClick={(e) => e.stopPropagation()}
    >
      {compact ? 'DB-IP' : 'IP Geolocation by DB-IP'}
    </a>
  );
}

/** "Bengaluru, Karnataka, India" with the IP under it; "—" when nothing was recorded. */
export function IpPlaceText({ place, showIp = true }: { place: IpPlace | null; showIp?: boolean }) {
  if (!place) return <span className="text-fg-subtle">—</span>;
  return (
    <span className="inline-flex flex-col leading-tight" title={`IP ${place.ip}. Approximate: an IP shows the network's location, often not the person's.`}>
      <span>{placeText(place)}</span>
      {showIp ? <span className="font-mono text-[11px] text-fg-subtle">{place.ip}</span> : null}
    </span>
  );
}

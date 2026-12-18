// The message we send a restaurant with its activation key, and the WhatsApp
// link that carries it (EATINSTA_O1 plan, W2).
//
// The key text goes on a line of its own with nothing around it: WhatsApp turns
// `*text*` into bold and `_text_` into italics, and the key's alphabet (Crockford
// base 32) contains no character that could start either. The app's reader
// takes the key out of the whole message, so pasting all of it works; the
// shared vectors file pins this exact message (its "inside the WhatsApp
// message" case). The buttons it names are the app's first-run "Set up a new
// store", then "Use key" (the onboarding of 2026-12-18; "store" in every text a
// user reads, EATINSTA_M2A_INSIGHTS_PLAN answer (a)).

export function shareMessage({ shortName, token }: { shortName: string; token: string }): string {
  return `Your Eatinsta activation key (${shortName}):\n\n${token}\n\nOpen Eatinsta POS, tap "Set up a new store", then "Use key", then paste this key or scan its QR code. Keep it private.`;
}

/**
 * `https://wa.me/<digits>?text=<message>`: opens WhatsApp (app or web) on a chat
 * with that number, the message typed and not sent. Without a phone, WhatsApp
 * asks whom to send it to. The phone is E.164 ("+919999900001"); wa.me wants
 * the digits only.
 */
export function whatsAppLink(phone: string | null | undefined, text: string): string {
  const digits = (phone ?? '').replace(/\D/g, '');
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

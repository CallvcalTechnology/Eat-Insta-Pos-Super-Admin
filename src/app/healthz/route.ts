// Liveness for the deploy (deploy/server/common.sh `wait_ready`): a 200 means this Next
// server is up and running route code. Signed out on purpose, and it says nothing about
// pos-backend — the console's own System Health page (/health) is the signed-in view of that.
//
// `connection()` keeps it from being prerendered at build time (cacheComponents), so it is the
// live process that answers, not a file written by `next build`.
import { connection } from 'next/server';

export async function GET(): Promise<Response> {
  await connection();
  return Response.json({ status: 'ok' }, { headers: { 'cache-control': 'no-store' } });
}

// The deploy's go/no-go: deploy/server/common.sh `wait_ready` polls /healthz on the new
// container and puts the previous one back unless it answers 200. Moving or renaming this
// route would make every deploy roll itself back.
import { describe, expect, it, vi } from 'vitest';
import { connection } from 'next/server';
import { GET } from '@/app/healthz/route';

// `connection()` only works inside a real Next request; the build's route table and the
// deploy itself prove that part. Here it stands in, so the test can see it was awaited.
vi.mock('next/server', () => ({ connection: vi.fn(async () => undefined) }));

describe('/healthz', () => {
  it('answers 200 with {"status":"ok"}', async () => {
    const res = await GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok' });
  });

  it('is answered by the live process, not prerendered at build time', async () => {
    await GET();
    expect(connection).toHaveBeenCalled();
  });

  it('is never cached by a browser or a proxy in front of it', async () => {
    expect((await GET()).headers.get('cache-control')).toBe('no-store');
  });
});

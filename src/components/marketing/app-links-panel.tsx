'use client';

/**
 * Program settings → Apps: each app's influencer link (/r/<slug>/<app>) sends Android to its Play
 * listing (with the influencer's tags for the install referrer), iPhone and iPad to its App Store
 * listing, and computers to its web page. The package, signing fingerprints and iOS app ID let a
 * phone that has the app open it straight from the link (App Links, universal links).
 */

import * as React from 'react';
import { Save, Smartphone } from 'lucide-react';
import { Panel } from '@/components/admin/panel';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { ErrorState, LoadingState } from '@/components/ui/states';
import type { AppLink, AppLinkChange } from '@/lib/api/types';
import { describeError, formErrors } from '@/lib/describe-error';
import { useAppLinks, useSaveAppLink } from '@/lib/hooks/marketing';

export function AppLinksPanel() {
  const query = useAppLinks();
  if (query.isLoading) {
    return (
      <Card>
        <LoadingState label="Loading apps…" />
      </Card>
    );
  }
  if (query.isError || !query.data) {
    return (
      <Card>
        <ErrorState description={describeError(query.error)} onRetry={() => void query.refetch()} />
      </Card>
    );
  }
  return (
    <div className="space-y-4">
      {query.data.map((a) => (
        <AppForm key={`${a.app}-${a.updatedAt}`} app={a} />
      ))}
    </div>
  );
}

type TextKey = 'playUrl' | 'appStoreUrl' | 'windowsStoreUrl' | 'webUrl' | 'androidPackage' | 'iosAppId';
const BOXES: Array<{ key: TextKey; label: string; hint: string; placeholder: string }> = [
  { key: 'playUrl', label: 'Play Store link', hint: 'Android phones go here; the app reads the influencer from it on its first start.', placeholder: 'https://play.google.com/store/apps/details?id=…' },
  { key: 'appStoreUrl', label: 'App Store link', hint: 'iPhones and iPads go here.', placeholder: 'https://apps.apple.com/in/app/…' },
  { key: 'windowsStoreUrl', label: 'Microsoft Store link', hint: 'Windows computers go here, from the share link (/get/).', placeholder: 'https://apps.microsoft.com/detail/…' },
  { key: 'webUrl', label: 'Web page', hint: 'Used when a store link is blank: the Drive link goes here.', placeholder: 'https://' },
  { key: 'androidPackage', label: 'Android package', hint: 'The app ID in Play Console.', placeholder: 'org.callvcal.labhiqpos' },
  { key: 'iosAppId', label: 'iOS app ID', hint: 'Apple Team ID, a dot, then the bundle ID. Lets an iPhone with the app open it from the link.', placeholder: 'ABCDE12345.org.callvcal.labhiqpos' },
];

const shown = (a: AppLink, key: TextKey) => a[key] ?? '';
const shas = (text: string) =>
  text
    .split(/[\s,]+/)
    .map((v) => v.trim())
    .filter(Boolean);

function AppForm({ app: a }: { app: AppLink }) {
  const save = useSaveAppLink();
  const [text, setText] = React.useState<Record<TextKey, string>>(() => Object.fromEntries(BOXES.map((b) => [b.key, shown(a, b.key)])) as Record<TextKey, string>);
  const [sha, setSha] = React.useState(a.androidSha256.join('\n'));
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const shaChanged = shas(sha).join('|') !== a.androidSha256.join('|');
  const dirty = BOXES.some((b) => text[b.key].trim() !== shown(a, b.key)) || shaChanged;

  function submit() {
    const change: AppLinkChange = {};
    for (const b of BOXES) if (text[b.key].trim() !== shown(a, b.key)) change[b.key] = text[b.key].trim() || null;
    if (shaChanged) change.androidSha256 = shas(sha);
    setErrors({});
    save.mutate(
      { app: a.app, change },
      {
        onError: (err) => {
          const parts = formErrors(err, 'Could not save the links. Please try again.');
          // "androidSha256.0" → the fingerprints box.
          setErrors(Object.fromEntries(Object.entries(parts.fields).map(([k, v]) => [k.split('.')[0]!, v])));
        },
      },
    );
  }

  return (
    <Panel icon={Smartphone} title={a.name} subtitle={`Influencer links ending in /${a.app.toLowerCase()}`}>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {BOXES.map((b) => (
          <Field key={b.key} label={b.label} htmlFor={`app-${a.app}-${b.key}`} hint={b.hint} error={errors[b.key]}>
            <Input
              id={`app-${a.app}-${b.key}`}
              value={text[b.key]}
              placeholder={b.placeholder}
              aria-invalid={Boolean(errors[b.key])}
              onChange={(e) => setText((t) => ({ ...t, [b.key]: e.target.value }))}
            />
          </Field>
        ))}
        <Field
          label="Android signing SHA-256"
          htmlFor={`app-${a.app}-sha`}
          hint="Play Console → App integrity → App signing: the app signing key's and the upload key's SHA-256, one per line. Lets an Android phone with the app open it from the link."
          error={errors.androidSha256}
        >
          <Textarea id={`app-${a.app}-sha`} rows={3} value={sha} placeholder="AB:CD:…" className="font-mono text-[12px]" onChange={(e) => setSha(e.target.value)} />
        </Field>
      </div>
      <div className="mt-4 flex justify-end">
        <Button variant="primary" disabled={!dirty} loading={save.isPending} onClick={submit}>
          <Save /> Save {a.name}
        </Button>
      </div>
    </Panel>
  );
}

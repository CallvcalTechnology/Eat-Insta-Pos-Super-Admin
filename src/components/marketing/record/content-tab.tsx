'use client';

// An influencer's record, Content tab: the brief's checklist, and the posts they published for us.

import * as React from 'react';
import { ExternalLink, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { SectionCard } from '@/components/frame/detail-page';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import type { ContentItem, InfluencerDetail } from '@/lib/api/types';
import { describeError, formErrors } from '@/lib/describe-error';
import { formatDate } from '@/lib/format';
import { useAddPost, useRemovePost, useUpdateInfluencer } from '@/lib/hooks/marketing';
import { CONTENT_ITEMS } from '@/lib/marketing';

export function ContentChecklist({ influencer: i }: { influencer: InfluencerDetail }) {
  const update = useUpdateInfluencer();
  // Ticks show at once; a failed save puts the saved list back.
  const [done, setDone] = React.useState<ContentItem[]>(i.contentDone);
  function toggle(item: ContentItem, on: boolean) {
    const contentDone = on ? [...done, item] : done.filter((x) => x !== item);
    setDone(contentDone);
    update.mutate(
      { id: i.id, change: { contentDone }, quiet: true },
      {
        onError: (e) => {
          setDone(i.contentDone);
          toast.error(describeError(e));
        },
      },
    );
  }
  return (
    <ul className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
      {CONTENT_ITEMS.map((c) => (
        <li key={c.value}>
          <label className="flex cursor-pointer items-center gap-2.5 text-[13px] text-fg">
            <input
              type="checkbox"
              className="size-3.5 accent-[var(--primary)]"
              checked={done.includes(c.value)}
              onChange={(e) => toggle(c.value, e.target.checked)}
            />
            {c.label}
          </label>
        </li>
      ))}
    </ul>
  );
}

export function ContentTab({ influencer: i }: { influencer: InfluencerDetail }) {
  const add = useAddPost();
  const remove = useRemovePost();
  const [url, setUrl] = React.useState('');
  const [title, setTitle] = React.useState('');
  const [postedOn, setPostedOn] = React.useState('');
  const [fields, setFields] = React.useState<Record<string, string>>({});

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!url.trim()) return;
    add.mutate(
      { id: i.id, body: { url: url.trim(), title: title.trim() || null, postedOn: postedOn || null } },
      {
        onSuccess: () => {
          setUrl('');
          setTitle('');
          setPostedOn('');
          setFields({});
        },
        onError: (err) => {
          const parts = formErrors(err, 'Could not add the content. Please try again.');
          setFields(parts.fields);
          if (parts.message) toast.error(parts.message);
        },
      },
    );
  }

  return (
    <>
      <SectionCard title={`Content checklist · ${i.contentDone.length} of ${CONTENT_ITEMS.length} covered`}>
        <ContentChecklist influencer={i} />
      </SectionCard>
      <SectionCard title="Published content">
        <div className="space-y-4">
          {i.posts.length === 0 ? (
            <p className="text-[13px] text-fg-muted">Nothing yet. Add each video or reel they publish for us.</p>
          ) : (
            <ul className="divide-y divide-border rounded-[14px] border border-border">
              {i.posts.map((p) => (
                <li key={p.id} className="flex items-center gap-3 px-4 py-2.5">
                  <div className="min-w-0 flex-1">
                    <a href={p.url} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 truncate text-[13px] font-semibold text-primary hover:underline">
                      {p.title ?? p.url} <ExternalLink size={12} className="shrink-0" />
                    </a>
                    <p className="text-[11.5px] text-fg-muted">{p.postedOn ? `Posted ${formatDate(p.postedOn)}` : `Added ${formatDate(p.createdAt)}`}</p>
                  </div>
                  <Button variant="dangerGhost" size="icon" aria-label={`Remove ${p.title ?? p.url}`} disabled={remove.isPending} onClick={() => remove.mutate({ id: i.id, postId: p.id })}>
                    <Trash2 />
                  </Button>
                </li>
              ))}
            </ul>
          )}
          <form onSubmit={submit} className="grid gap-3 sm:grid-cols-[2fr_1.4fr_10rem_auto] sm:items-end">
            <Field label="Link" htmlFor="post-url" error={fields.url}>
              <Input id="post-url" type="url" value={url} maxLength={500} placeholder="https://www.youtube.com/watch?v=…" onChange={(e) => setUrl(e.target.value)} />
            </Field>
            <Field label="Title" htmlFor="post-title">
              <Input id="post-title" value={title} maxLength={200} placeholder="Optional" onChange={(e) => setTitle(e.target.value)} />
            </Field>
            <Field label="Posted on" htmlFor="post-date">
              <Input id="post-date" type="date" value={postedOn} onChange={(e) => setPostedOn(e.target.value)} />
            </Field>
            <Button type="submit" variant="primary" loading={add.isPending} disabled={!url.trim()}>
              <Plus /> Add
            </Button>
          </form>
        </div>
      </SectionCard>
    </>
  );
}

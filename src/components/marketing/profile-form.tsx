'use client';

/**
 * An influencer's research fields, written once: the Add influencer drawer, onboarding's first
 * step and the record's Edit profile drawer all show these. Counts may be typed the way creators
 * say them (250K, 1.2M, 2.5L).
 */

import * as React from 'react';
import { Field, FormSection } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import type { AudienceFit, InfluencerDetail, InfluencerNiche, InfluencerProfileInput, InfluencerStage } from '@/lib/api/types';
import { FITS, NICHES, PICKABLE_STAGES, toNumber } from '@/lib/marketing';

export interface ProfileDraft {
  name: string;
  youtubeHandle: string;
  youtubeSubscribers: string;
  instagramHandle: string;
  instagramFollowers: string;
  engagementPercent: string;
  niche: InfluencerNiche;
  audienceFit: AudienceFit | 'none';
  stage: InfluencerStage;
  email: string;
  phone: string;
  city: string;
  language: string;
  notes: string;
}

const countText = (n: number | null) => (n === null ? '' : String(n));

export function profileDraft(i?: InfluencerDetail | null): ProfileDraft {
  return {
    name: i?.name ?? '',
    youtubeHandle: i?.youtubeHandle ?? '',
    youtubeSubscribers: countText(i?.youtubeSubscribers ?? null),
    instagramHandle: i?.instagramHandle ?? '',
    instagramFollowers: countText(i?.instagramFollowers ?? null),
    engagementPercent: i?.engagementPercent === null || i?.engagementPercent === undefined ? '' : String(i.engagementPercent),
    niche: i?.niche ?? 'FOOD_CREATOR',
    audienceFit: i?.audienceFit ?? 'none',
    stage: i?.stage ?? 'RESEARCHING',
    email: i?.email ?? '',
    phone: i?.phone ?? '',
    city: i?.city ?? '',
    language: i?.language ?? '',
    notes: i?.notes ?? '',
  };
}

const SCALE: Record<string, number> = { K: 1e3, M: 1e6, L: 1e5, CR: 1e7 };

/** "250K" → 250000, "1.2M" → 1200000, "2.5L" → 250000, "1,20,000" → 120000; null when blank, NaN when not a count. */
export function parseCount(text: string): number | null {
  const t = text.replace(/[,\s]/g, '').toUpperCase();
  if (t === '') return null;
  const m = /^(\d+(?:\.\d+)?)(K|M|L|CR)?$/.exec(t);
  if (!m) return Number.NaN;
  return Math.round(Number(m[1]) * (m[2] ? SCALE[m[2]]! : 1));
}

const blank = (v: string) => (v.trim() === '' ? null : v.trim());

/** The draft as the server takes it, or the fields that cannot be read. */
export function profileInput(d: ProfileDraft): { input: InfluencerProfileInput } | { errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const yt = parseCount(d.youtubeSubscribers);
  const ig = parseCount(d.instagramFollowers);
  const engagement = toNumber(d.engagementPercent);
  if (d.name.trim() === '') errors.name = 'Required';
  if (Number.isNaN(yt)) errors.youtubeSubscribers = 'A count, like 1.2M or 250K';
  if (Number.isNaN(ig)) errors.instagramFollowers = 'A count, like 1.2M or 250K';
  if (Number.isNaN(engagement) || (engagement !== null && engagement > 100)) errors.engagementPercent = 'A percentage, like 3.5';
  if (Object.keys(errors).length > 0) return { errors };
  return {
    input: {
      name: d.name.trim(),
      youtubeHandle: blank(d.youtubeHandle),
      youtubeSubscribers: yt,
      instagramHandle: blank(d.instagramHandle),
      instagramFollowers: ig,
      engagementPercent: engagement,
      niche: d.niche,
      audienceFit: d.audienceFit === 'none' ? null : d.audienceFit,
      stage: d.stage,
      email: blank(d.email),
      phone: blank(d.phone),
      city: blank(d.city),
      language: blank(d.language),
      notes: blank(d.notes),
    },
  };
}

const FIT_OPTIONS = [{ value: 'none', label: 'Not checked yet' }, ...FITS];

export function ProfileFields({
  draft,
  onChange,
  errors,
  showStage = true,
  idPrefix,
}: {
  draft: ProfileDraft;
  onChange: (change: Partial<ProfileDraft>) => void;
  errors: Record<string, string | undefined>;
  /** Onboarding sets the stage itself. */
  showStage?: boolean;
  idPrefix: string;
}) {
  const id = (f: string) => `${idPrefix}-${f}`;
  const text = (f: keyof ProfileDraft) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange({ [f]: e.target.value });
  return (
    <>
      <FormSection title="Who">
        <Field label="Name" htmlFor={id('name')} required error={errors.name}>
          <Input id={id('name')} autoFocus value={draft.name} maxLength={120} placeholder="Kabita Singh" aria-invalid={Boolean(errors.name)} onChange={text('name')} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Niche" htmlFor={id('niche')}>
            <Select id={id('niche')} value={draft.niche} onValueChange={(v) => onChange({ niche: v as InfluencerNiche })} options={NICHES} />
          </Field>
          {showStage ? (
            <Field label="Stage" htmlFor={id('stage')} hint={draft.stage === 'PARTNER' ? 'Partner comes from onboarding.' : undefined}>
              <Select
                id={id('stage')}
                value={draft.stage}
                onValueChange={(v) => onChange({ stage: v as InfluencerStage })}
                options={draft.stage === 'PARTNER' ? [{ value: 'PARTNER', label: 'Partner' }, ...PICKABLE_STAGES] : PICKABLE_STAGES}
              />
            </Field>
          ) : null}
        </div>
      </FormSection>

      <FormSection title="Channels" description="As checked today. Counts can be typed as 250K, 1.2M or 2.5L.">
        <div className="grid grid-cols-2 gap-3">
          <Field label="YouTube handle" htmlFor={id('yt')} hint="@name or the channel link">
            <Input id={id('yt')} value={draft.youtubeHandle} maxLength={120} placeholder="@kabitaskitchen" onChange={text('youtubeHandle')} />
          </Field>
          <Field label="Subscribers" htmlFor={id('yt-count')} error={errors.youtubeSubscribers}>
            <Input id={id('yt-count')} inputMode="decimal" value={draft.youtubeSubscribers} placeholder="1.2M" aria-invalid={Boolean(errors.youtubeSubscribers)} onChange={text('youtubeSubscribers')} />
          </Field>
          <Field label="Instagram handle" htmlFor={id('ig')} hint="@name or the profile link">
            <Input id={id('ig')} value={draft.instagramHandle} maxLength={120} placeholder="@dilsefoodie" onChange={text('instagramHandle')} />
          </Field>
          <Field label="Followers" htmlFor={id('ig-count')} error={errors.instagramFollowers}>
            <Input id={id('ig-count')} inputMode="decimal" value={draft.instagramFollowers} placeholder="250K" aria-invalid={Boolean(errors.instagramFollowers)} onChange={text('instagramFollowers')} />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Engagement %" htmlFor={id('eng')} error={errors.engagementPercent} hint="Average likes and comments ÷ followers">
            <Input id={id('eng')} inputMode="decimal" value={draft.engagementPercent} placeholder="3.5" aria-invalid={Boolean(errors.engagementPercent)} onChange={text('engagementPercent')} />
          </Field>
          <Field label="Reaches restaurant owners" htmlFor={id('fit')} hint="How many owners are in the audience">
            <Select id={id('fit')} value={draft.audienceFit} onValueChange={(v) => onChange({ audienceFit: v as AudienceFit | 'none' })} options={FIT_OPTIONS} />
          </Field>
        </div>
      </FormSection>

      <FormSection title="Contact">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Email" htmlFor={id('email')} error={errors.email} hint="Theirs or their manager's. Their own account can't use their code.">
            <Input id={id('email')} type="email" inputMode="email" value={draft.email} maxLength={200} placeholder="collab@example.com" aria-invalid={Boolean(errors.email)} onChange={text('email')} />
          </Field>
          <Field label="Phone" htmlFor={id('phone')} error={errors.phone}>
            <Input id={id('phone')} type="tel" inputMode="tel" value={draft.phone} maxLength={30} placeholder="98765 43210" onChange={text('phone')} />
          </Field>
          <Field label="City" htmlFor={id('city')}>
            <Input id={id('city')} value={draft.city} maxLength={80} placeholder="Mumbai" onChange={text('city')} />
          </Field>
          <Field label="Language" htmlFor={id('lang')}>
            <Input id={id('lang')} value={draft.language} maxLength={80} placeholder="Hindi, English" onChange={text('language')} />
          </Field>
        </div>
        <Field label="Notes" htmlFor={id('notes')} hint="For our team only.">
          <Textarea id={id('notes')} rows={3} value={draft.notes} maxLength={4000} onChange={text('notes')} />
        </Field>
      </FormSection>
    </>
  );
}

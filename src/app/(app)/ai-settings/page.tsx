'use client';

// AI assistant → Providers & limits (owner, 2026-12-18): the model provider cards (API key, a model
// picked from the provider's own list, a Test button), each provider's model prices (D63) and the question limits for accounts whose
// plan sets none, and the question packs owners buy past them. Credentials live here, sealed on the server, never in .env. A plan's own limits
// are on the Plans page.

import * as React from 'react';
import { CheckCircle2, CircleAlert, CircleDashed, KeyRound, Play, RefreshCw, Save, SlidersHorizontal, Smartphone, Sparkles } from 'lucide-react';
import { PacksPanel } from '@/components/ai/packs-panel';
import { WalletPanel } from '@/components/ai/wallet-panel';
import { PricesPanel } from '@/components/ai/prices-panel';
import { PageShell } from '@/components/shell/page-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { Toggle } from '@/components/ui/toggle';
import { ApiError } from '@/lib/api/client';
import type { AiEffort, AiModelOption, AiModelPrice, AiProviderCard, AiProviderChange, AiProviderKind, AiSettings, AiSettingsChange } from '@/lib/api/types';
import { describeError } from '@/lib/describe-error';
import { formatCount, formatDateTime } from '@/lib/format';
import { useAiModels, useAiSettings, useSaveAiProvider, useSaveAiSettings, useTestAiProvider } from '@/lib/hooks/ai';

export default function AiSettingsPage() {
  const query = useAiSettings();
  return (
    <PageShell title="AI providers & limits" subtitle="Which model answers the app's AI assistant, and how many questions each account gets">
      <div className="mx-auto w-full max-w-[1100px] space-y-5">
        {query.isLoading ? (
          <Card>
            <LoadingState label="Loading AI settings…" />
          </Card>
        ) : query.isError || !query.data ? (
          <Card>
            <ErrorState description={describeError(query.error)} onRetry={() => void query.refetch()} />
          </Card>
        ) : (
          <>
            <AssistantSwitch settings={query.data} />
            <DeviceAiSwitch settings={query.data} />
            <section aria-labelledby="ai-providers" className="space-y-3">
              <h2 id="ai-providers" className="text-[13px] font-semibold uppercase tracking-wide text-fg-muted">
                Providers
              </h2>
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {query.data.providers.map((p) => (
                  // A save remounts the card with what the server now holds.
                  <ProviderCard key={`${p.kind}-${p.updatedAt ?? 'new'}`} card={p} />
                ))}
              </div>
            </section>
            {query.data.providers.map((p) => (
              <PricesPanel key={`prices-${p.kind}`} kind={p.kind} providerName={p.name} />
            ))}
            <LimitsPanel key={query.data.updatedAt} settings={query.data} />
            <WalletPanel key={`wallet-${query.data.updatedAt}`} settings={query.data} />
            <PacksPanel />
          </>
        )}
      </div>
    </PageShell>
  );
}

// ── the on/off switch ──

function AssistantSwitch({ settings }: { settings: AiSettings }) {
  const save = useSaveAiSettings();
  const active = settings.providers.find((p) => p.active);
  return (
    <Card className="flex flex-wrap items-center gap-4 p-5">
      <span className="flex size-10 items-center justify-center rounded-full bg-primary-soft text-primary">
        <Sparkles size={18} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-semibold text-fg">AI Business Assistant</p>
        <p className="text-[13px] text-fg-muted">
          {settings.ready
            ? `On in the app · answered by ${active?.name ?? ''} · ${active?.model ?? ''}`
            : settings.enabled
              ? 'On, but no provider is ready: save a key, pick a model and turn a provider on.'
              : 'Off: the app shows that the assistant is not available.'}
        </p>
      </div>
      <Badge tone={settings.ready ? 'success' : settings.enabled ? 'warning' : 'neutral'}>
        {settings.ready ? 'Live' : settings.enabled ? 'Not ready' : 'Off'}
      </Badge>
      <Toggle
        label="Offer the AI assistant in the app"
        checked={settings.enabled}
        disabled={save.isPending}
        onChange={(enabled) => save.mutate({ enabled })}
      />
    </Card>
  );
}

// ── the AI on the owner's own device ──

function DeviceAiSwitch({ settings }: { settings: AiSettings }) {
  const save = useSaveAiSettings();
  return (
    <Card className="flex flex-wrap items-center gap-4 p-5">
      <span className="flex size-10 items-center justify-center rounded-full bg-primary-soft text-primary">
        <Smartphone size={18} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-semibold text-fg">Offline AI (on the owner’s device)</p>
        <p className="text-[13px] text-fg-muted">
          {settings.deviceAiShown
            ? 'Shown: owners can download an AI model in IQ AI and use it without internet.'
            : 'Hidden: owners can’t download or use it, and Callvcal AI takes its place.'}{' '}
          For Eatinsta IQ and LabPOS together. Phones online follow within a day, or sooner when IQ AI is opened. Older app versions ignore this switch and keep showing it.
        </p>
      </div>
      <Badge tone={settings.deviceAiShown ? 'success' : 'neutral'}>{settings.deviceAiShown ? 'Shown' : 'Hidden'}</Badge>
      <Toggle
        label="Show offline AI in the apps"
        checked={settings.deviceAiShown}
        disabled={save.isPending}
        onChange={(deviceAiShown) => save.mutate({ deviceAiShown })}
      />
    </Card>
  );
}

// ── a provider card ──

/** A provider's card: its letter badge and what its API keys look like. */
const LOOK: Record<AiProviderKind, { letter: string; badge: string; keyExample: string }> = {
  ANTHROPIC: { letter: 'A', badge: 'bg-[#D97757]/15 text-[#D97757]', keyExample: 'sk-ant-…' },
  OPENAI: { letter: 'O', badge: 'bg-fg/10 text-fg', keyExample: 'sk-…' },
  GEMINI: { letter: 'G', badge: 'bg-primary-soft text-primary', keyExample: 'AIza…' },
};

const usd = (n: number) => `$${n.toLocaleString('en-US', { maximumFractionDigits: 4 })}`;
const priceText = (p: AiModelPrice | null) => (p ? `${usd(p.input)} in · ${usd(p.output)} out per M tokens` : 'Price unknown');

function modelOptions(models: AiModelOption[] | undefined, current: string | null, suggested: string) {
  const list = models ?? [];
  const ids = new Set(list.map((m) => m.id));
  const extra = [current, suggested].filter((id): id is string => Boolean(id) && !ids.has(id!));
  return [
    ...list.map((m) => ({ value: m.id, label: `${m.displayName} · ${m.id}${m.price ? ` · ${usd(m.price.input)}/${usd(m.price.output)}` : ''}` })),
    ...extra.map((id) => ({ value: id, label: id === suggested && id !== current ? `${id} (suggested)` : id })),
  ];
}

function ProviderCard({ card }: { card: AiProviderCard }) {
  const save = useSaveAiProvider();
  const test = useTestAiProvider();
  const models = useAiModels();
  const [apiKey, setApiKey] = React.useState('');
  const [model, setModel] = React.useState(card.model ?? card.suggestedModel);
  const [priceIn, setPriceIn] = React.useState(card.priceInputPerMTok == null ? '' : String(card.priceInputPerMTok));
  const [priceOut, setPriceOut] = React.useState(card.priceOutputPerMTok == null ? '' : String(card.priceOutputPerMTok));
  const errors = save.error instanceof ApiError ? save.error.fieldErrors() : {};

  // With a saved key, the dropdown fills from the provider on open.
  const { mutate: loadModels } = models;
  React.useEffect(() => {
    if (card.keySaved && !card.keyUnreadable) loadModels({ kind: card.kind });
  }, [card.keySaved, card.keyUnreadable, card.kind, loadModels]);

  const chosen = models.data?.find((m) => m.id === model);
  const knownPrice = chosen ? chosen.price : model === card.model ? card.price : null;
  const toPrice = (t: string) => (t.trim() === '' ? null : Number(t));
  const change: AiProviderChange = {};
  if (apiKey.trim() !== '') change.apiKey = apiKey.trim();
  if (model !== card.model) change.model = model;
  if (toPrice(priceIn) !== card.priceInputPerMTok) change.priceInputPerMTok = toPrice(priceIn);
  if (toPrice(priceOut) !== card.priceOutputPerMTok) change.priceOutputPerMTok = toPrice(priceOut);
  const pricesOk = [priceIn, priceOut].every((t) => t.trim() === '' || (Number.isFinite(Number(t)) && Number(t) >= 0));
  const dirty = Object.keys(change).length > 0;

  const status = card.active
    ? { tone: 'success' as const, icon: CheckCircle2, label: 'Answering the app' }
    : card.keySaved
      ? { tone: 'neutral' as const, icon: CircleDashed, label: 'Set up, not active' }
      : { tone: 'warning' as const, icon: CircleAlert, label: 'Not set up' };

  return (
    <Card className="flex flex-col p-5">
      <div className="mb-4 flex items-start gap-3">
        <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl text-[15px] font-bold ${LOOK[card.kind].badge}`} aria-hidden>
          {LOOK[card.kind].letter}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold text-fg">{card.name}</p>
          <p className="text-[12px] text-fg-muted">{priceText(knownPrice)}</p>
        </div>
        <Badge tone={status.tone}>
          <status.icon size={12} /> {status.label}
        </Badge>
      </div>

      {card.keyUnreadable ? (
        <p className="mb-3 rounded-lg bg-danger-soft px-3 py-2 text-[12px] text-danger">The saved key can’t be read on this server: enter it again.</p>
      ) : null}

      <div className="space-y-3">
        <Field
          label="API key"
          htmlFor={`ai-key-${card.kind}`}
          error={errors.apiKey}
          hint={card.keySaved ? `Saved key ends in ${card.keyEnding}. Paste a new one to replace it.` : 'From the provider’s console. Stored encrypted; never shown again.'}
        >
          <div className="flex gap-2">
            <Input
              id={`ai-key-${card.kind}`}
              type="password"
              autoComplete="new-password"
              spellCheck={false}
              value={apiKey}
              placeholder={card.keySaved ? `••••••••${card.keyEnding}` : LOOK[card.kind].keyExample}
              onChange={(e) => setApiKey(e.target.value)}
            />
            <Button
              type="button"
              disabled={apiKey.trim() === '' && !card.keySaved}
              loading={models.isPending}
              onClick={() => models.mutate({ kind: card.kind, apiKey: apiKey.trim() || undefined })}
            >
              <KeyRound /> Load models
            </Button>
          </div>
        </Field>

        <Field label="Model" htmlFor={`ai-model-${card.kind}`} error={errors.model} hint={models.data ? `${models.data.length} models this key can use.` : 'Load models to see the full list.'}>
          <div className="flex gap-2">
            <Select
              id={`ai-model-${card.kind}`}
              className="flex-1"
              value={model}
              onValueChange={setModel}
              options={modelOptions(models.data, card.model, card.suggestedModel)}
              placeholder="Choose a model"
            />
            {models.data ? (
              <Button type="button" variant="ghost" aria-label="Reload models" onClick={() => models.mutate({ kind: card.kind })} disabled={!card.keySaved}>
                <RefreshCw />
              </Button>
            ) : null}
          </div>
        </Field>

        {knownPrice === null ? (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Input price (USD / M tokens)" htmlFor={`ai-pin-${card.kind}`} hint="For the usage page; this model’s price is not built in.">
              <Input id={`ai-pin-${card.kind}`} inputMode="decimal" value={priceIn} onChange={(e) => setPriceIn(e.target.value)} />
            </Field>
            <Field label="Output price (USD / M tokens)" htmlFor={`ai-pout-${card.kind}`}>
              <Input id={`ai-pout-${card.kind}`} inputMode="decimal" value={priceOut} onChange={(e) => setPriceOut(e.target.value)} />
            </Field>
          </div>
        ) : null}
      </div>

      <div className="mt-4 flex items-center gap-3 border-t border-border pt-4">
        <Toggle
          label={`Answer the app with ${card.name}`}
          checked={card.active}
          disabled={save.isPending || dirty}
          onChange={(active) => save.mutate({ kind: card.kind, body: { active } })}
        />
        <span className="text-[13px] text-fg">Active</span>
        <span className="flex-1" />
        <Button type="button" disabled={!card.keySaved || dirty || card.keyUnreadable} loading={test.isPending} onClick={() => test.mutate({ kind: card.kind })}>
          <Play /> Test
        </Button>
        <Button
          type="button"
          variant="primary"
          disabled={!dirty || !pricesOk}
          loading={save.isPending}
          onClick={() => save.mutate({ kind: card.kind, body: change })}
        >
          <Save /> Save
        </Button>
      </div>
      {dirty ? <p className="mt-2 text-[12px] text-fg-subtle">Save before testing or turning it on.</p> : null}
      {card.lastTest ? (
        <p className={`mt-2 text-[12px] ${card.lastTest.ok ? 'text-success' : 'text-danger'}`}>
          {card.lastTest.ok ? `Worked · ${card.lastTest.latencyMs ?? 0} ms` : `Failed · ${card.lastTest.error ?? ''}`} · {formatDateTime(card.lastTest.at)}
        </p>
      ) : card.keySaved ? (
        <p className="mt-2 text-[12px] text-fg-muted">Not tested since the last change.</p>
      ) : null}
    </Card>
  );
}

// ── limits ──

const EFFORTS: Array<{ value: AiEffort; label: string }> = [
  { value: 'low', label: 'Low: fastest and cheapest' },
  { value: 'medium', label: 'Medium: balanced (default)' },
  { value: 'high', label: 'High: most thorough, costs most' },
];

function LimitsPanel({ settings }: { settings: AiSettings }) {
  const save = useSaveAiSettings();
  const [d, setD] = React.useState({
    daily: String(settings.defaultDailyQuestions),
    monthly: String(settings.defaultMonthlyQuestions),
    steps: String(settings.maxStepsPerQuestion),
    tokens: String(settings.maxOutputTokens),
    rate: String(settings.usdInrPaise / 100),
    effort: settings.effort,
  });
  const set = (c: Partial<typeof d>) => setD((x) => ({ ...x, ...c }));
  const int = (t: string) => (/^\d+$/.test(t.trim()) ? Number(t.trim()) : Number.NaN);
  const rate = Math.round(Number(d.rate) * 100);
  const change: AiSettingsChange = {};
  if (int(d.daily) !== settings.defaultDailyQuestions) change.defaultDailyQuestions = int(d.daily);
  if (int(d.monthly) !== settings.defaultMonthlyQuestions) change.defaultMonthlyQuestions = int(d.monthly);
  if (int(d.steps) !== settings.maxStepsPerQuestion) change.maxStepsPerQuestion = int(d.steps);
  if (int(d.tokens) !== settings.maxOutputTokens) change.maxOutputTokens = int(d.tokens);
  if (rate !== settings.usdInrPaise) change.usdInrPaise = rate;
  if (d.effort !== settings.effort) change.effort = d.effort;
  const valid = Object.values(change).every((v) => typeof v !== 'number' || (Number.isFinite(v) && v >= 0));
  const dirty = Object.keys(change).length > 0;
  const errors = save.error instanceof ApiError ? save.error.fieldErrors() : {};

  return (
    <Card className="p-5">
      <div className="mb-4 flex items-center gap-2">
        <SlidersHorizontal size={16} className="text-fg-muted" />
        <h2 className="text-[15px] font-semibold text-fg">Limits and behaviour</h2>
      </div>
      <p className="mb-4 text-[13px] text-fg-muted">
        Question limits for accounts without a paid plan, and for plans that set none. Set a plan’s own limits on the Plans page. A
        question counts once, however many steps it takes; a question that failed does not count. Days and months are India time.
      </p>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Questions per day" htmlFor="ai-daily" error={errors.defaultDailyQuestions} hint="0 turns the assistant off for these accounts.">
          <Input id="ai-daily" inputMode="numeric" value={d.daily} onChange={(e) => set({ daily: e.target.value })} />
        </Field>
        <Field label="Questions per month" htmlFor="ai-monthly" error={errors.defaultMonthlyQuestions}>
          <Input id="ai-monthly" inputMode="numeric" value={d.monthly} onChange={(e) => set({ monthly: e.target.value })} />
        </Field>
        <Field label="Thinking effort" htmlFor="ai-effort" hint="How hard the model thinks before answering.">
          <Select id="ai-effort" value={d.effort} onValueChange={(v) => set({ effort: v as AiEffort })} options={EFFORTS} />
        </Field>
        <Field label="Steps per question" htmlFor="ai-steps" error={errors.maxStepsPerQuestion} hint="Model calls one question may take (1–30).">
          <Input id="ai-steps" inputMode="numeric" value={d.steps} onChange={(e) => set({ steps: e.target.value })} />
        </Field>
        <Field label="Output tokens per step" htmlFor="ai-tokens" error={errors.maxOutputTokens} hint="256–64,000.">
          <Input id="ai-tokens" inputMode="numeric" value={d.tokens} onChange={(e) => set({ tokens: e.target.value })} />
        </Field>
        <Field label="Rupees per US dollar" htmlFor="ai-rate" error={errors.usdInrPaise} hint={
            settings.usdInrAuto
              ? `Read daily from the European Central Bank${settings.usdInrCheckedAt ? ` · ${formatDateTime(settings.usdInrCheckedAt)}` : ', not read yet'}. Wallets are charged at it.`
              : 'Set by hand. Wallets are charged at it, so keep it current.'
          }
        >
          <div className="flex gap-2">
            <Input id="ai-rate" inputMode="decimal" value={d.rate} onChange={(e) => set({ rate: e.target.value })} />
            {settings.usdInrAuto ? null : (
              <Button type="button" disabled={save.isPending} onClick={() => save.mutate({ usdInrAuto: true })}>
                Use daily rate
              </Button>
            )}
          </div>
        </Field>
      </div>
      <div className="mt-4 flex items-center justify-end gap-3">
        {!valid ? <span className="text-[12px] text-danger">Use whole numbers, 0 or more.</span> : null}
        <span className="text-[12px] text-fg-subtle">
          Now: {formatCount(settings.defaultDailyQuestions)} a day · {formatCount(settings.defaultMonthlyQuestions)} a month
        </span>
        <Button variant="primary" disabled={!dirty || !valid} loading={save.isPending} onClick={() => save.mutate(change)}>
          <Save /> Save limits
        </Button>
      </div>
    </Card>
  );
}

'use client';

// Change what kind of business a brand is: the same two selects sign-up uses (type, then sub-type),
// offering only what sign-up would offer, so an admin cannot put a brand on a switched-off sub-type.

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { ErrorState, LoadingState } from '@/components/ui/states';
import type { WebBusinessPart } from '@/lib/api/types';
import { describeError, formErrors } from '@/lib/describe-error';
import { displayText } from '@/lib/format';
import { useBusinessTypes, useChangeBrandType } from '@/lib/hooks/business-management';

type Brand = WebBusinessPart['brandList'][number];

export function BrandTypeDialog({ businessId, brand, onClose }: { businessId: string; brand: Brand; onClose: () => void }) {
  const query = useBusinessTypes();
  const save = useChangeBrandType(businessId);
  // A type with nothing switched on under it is a dead end, as in sign-up.
  const pickable = (query.data?.categories ?? [])
    .filter((c) => c.isActive)
    .map((c) => ({ ...c, types: c.types.filter((t) => t.isActive) }))
    .filter((c) => c.types.length > 0);
  const now = pickable.find((c) => c.types.some((t) => t.id === brand.typeId));
  const [categoryId, setCategoryId] = React.useState<string | null>(null);
  const [typeId, setTypeId] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | undefined>();
  const chosenCategory = categoryId ?? now?.id ?? '';
  const chosenType = typeId ?? (now ? (brand.typeId ?? '') : '');
  const types = pickable.find((c) => c.id === chosenCategory)?.types ?? [];
  // Only a list that loaded can say the brand's sub-type is no longer in it.
  const switchedOff = query.isSuccess && brand.typeId !== null && now === undefined;

  function pickCategory(id: string) {
    setCategoryId(id);
    setTypeId('');
  }

  function submit() {
    if (!chosenType || chosenType === brand.typeId || save.isPending) return;
    setError(undefined);
    save.mutate(
      { brandId: brand.id, businessTypeId: chosenType },
      {
        onSuccess: onClose,
        onError: (err) => {
          const parts = formErrors(err, 'Could not change the type. Please try again.');
          setError(parts.fields.businessTypeId ?? parts.message);
        },
      },
    );
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm" eyebrow={displayText(brand.name)} title="Change type">
        {query.isPending ? (
          <LoadingState label="Loading business types…" />
        ) : query.isError ? (
          <ErrorState title="Could not load the business types" description={describeError(query.error)} onRetry={() => void query.refetch()} />
        ) : (
          <div className="space-y-3">
            <Field
              label="Business type"
              htmlFor="brand-category"
              hint={switchedOff ? `Now ${brand.category} · ${brand.type}, which is switched off. Pick another.` : undefined}
            >
              <Select id="brand-category" value={chosenCategory} onValueChange={pickCategory} placeholder="Choose a type" options={pickable.map((c) => ({ value: c.id, label: c.name }))} />
            </Field>
            <Field label="Sub-type" htmlFor="brand-type" error={error}>
              <Select
                id="brand-type"
                value={chosenType}
                onValueChange={setTypeId}
                placeholder="Choose a sub-type"
                disabled={types.length === 0}
                options={types.map((t) => ({ value: t.id, label: t.name }))}
              />
            </Field>
          </div>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <Button onClick={onClose} disabled={save.isPending}>
            Cancel
          </Button>
          <Button variant="primary" loading={save.isPending} disabled={!chosenType || chosenType === brand.typeId} onClick={submit}>
            Save type
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

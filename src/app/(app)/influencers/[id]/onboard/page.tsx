"use client";

// Onboard influencer (or a partner's details): /influencers/<id>/onboard?step=…

import * as React from "react";
import { useParams, useSearchParams } from "next/navigation";
import { OnboardingWizard } from "@/components/marketing/onboarding/onboarding-wizard";
import { STEPS } from "@/components/marketing/onboarding/steps";
import { LoadingState } from "@/components/ui/states";
import { useInfluencer } from "@/lib/hooks/marketing";

export default function OnboardPage() {
  return (
    <React.Suspense fallback={<LoadingState label="Loading the influencer…" />}>
      <OnboardView />
    </React.Suspense>
  );
}

function OnboardView() {
  const { id } = useParams<{ id: string }>();
  const wanted = useSearchParams().get("step");
  const step = STEPS.find((s) => s.id === wanted)?.id ?? "profile";
  const query = useInfluencer(id);
  // Keyed by the record, so the steps' forms start from it once it has loaded.
  return <OnboardingWizard key={query.data?.id ?? "loading"} influencer={query.data ?? null} query={query} step={step} />;
}

"use client";

// Onboard a new influencer: saving the first step adds them, then the rest continues on their own
// onboarding page.

import { OnboardingWizard } from "@/components/marketing/onboarding/onboarding-wizard";

export default function OnboardNewPage() {
  return <OnboardingWizard influencer={null} step="profile" />;
}

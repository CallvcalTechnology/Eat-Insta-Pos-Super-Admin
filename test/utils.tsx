// From pos-business ee9e134; keep in step.
import * as React from 'react';
import { render, type RenderOptions } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { TooltipProvider } from '@/components/ui/tooltip';

/** A fresh client per test: no cache bleeds between cases, no retry delays. */
export function makeClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0, staleTime: 0 },
      mutations: { retry: false },
    },
  });
}

export function renderWithProviders(ui: React.ReactElement, options: RenderOptions & { client?: QueryClient } = {}) {
  const { client = makeClient(), ...rest } = options;
  function Wrapper({ children }: { children: React.ReactNode }) {
    return (
      <QueryClientProvider client={client}>
        <TooltipProvider>{children}</TooltipProvider>
        {/* Error feedback goes through toasts, so tests must be able to see them. */}
        <Toaster />
      </QueryClientProvider>
    );
  }
  return { client, ...render(ui, { wrapper: Wrapper, ...rest }) };
}

/** Minimal JSON responder matching the backend envelope. */
export const jsonOk = (data: unknown) =>
  new Response(JSON.stringify({ success: true, data }), { status: 200, headers: { 'content-type': 'application/json' } });

export const jsonErr = (code: string, message: string, status: number) =>
  new Response(JSON.stringify({ success: false, code, message }), { status, headers: { 'content-type': 'application/json' } });

/**
 * Pick a value from a Select or Combobox.
 *
 * The native <select> is gone, so `user.selectOptions` no longer applies:
 * these are button + listbox widgets. This helper opens the control and
 * clicks the option, which is also what a real user does — the old call was
 * only ever a shortcut the native element happened to allow.
 */
export async function pickOption(
  user: ReturnType<typeof import('@testing-library/user-event').default.setup>,
  trigger: HTMLElement,
  optionName: string | RegExp,
) {
  const { screen, within } = await import('@testing-library/react');
  await user.click(trigger);
  // Radix renders the list in a portal, so search the whole document.
  const listbox = await screen.findByRole('listbox');
  await user.click(within(listbox).getByRole('option', { name: optionName }));
}

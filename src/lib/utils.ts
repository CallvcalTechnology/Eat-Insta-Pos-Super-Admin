// From pos-business ee9e134; keep in step.
import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

/**
 * `cn` has to be told about this project's own theme keys.
 *
 * tailwind-merge only knows the classes Tailwind ships with. Our `@theme` block
 * adds `--radius-card` and `--shadow-elev-1..4`, which generate `rounded-card`
 * and `shadow-elev-*` — and because tailwind-merge had never heard of them, it
 * did not recognise them as border-radius and box-shadow classes. So it dropped
 * neither side of a conflict: `cn('rounded-card', 'rounded-[16px]')` returned
 * *both*, and which one actually applied came down to their byte order in the
 * emitted stylesheet. `rounded-card` sits later, so it won, silently.
 *
 * The visible result: the onboarding wizard's section cards asked for 16px and
 * rendered at 10px, while the 3px gradient strip inside them — whose
 * `rounded-t-[16px]` had no competitor — did get 16px, leaving the strip's
 * corners proud of the card's border. A mismatched seam on the first screen a
 * new owner sees, from a class that looked perfectly correct in the source.
 *
 * Found by measuring computed styles in a browser, which is the only way this
 * is visible: every component involved reads as if it were doing the right
 * thing. Any future `--radius-*` or `--shadow-*` theme key must be added here
 * too, or it inherits the same silent failure.
 */
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      radius: ['card'],
      shadow: ['elev-1', 'elev-2', 'elev-3', 'elev-4'],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

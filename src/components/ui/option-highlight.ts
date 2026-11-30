// From pos-business ee9e134; keep in step.
/**
 * The one treatment for "this is the row your keyboard is on".
 *
 * Every list you can arrow through uses this: the row-actions menu, the business
 * switcher, Select's items and Combobox's options. It lives here rather than as
 * a class string copied four times, because the four had already drifted and two
 * of them were invisible.
 *
 * WHY THERE IS A BAR AND NOT JUST A FILL
 *
 * A soft fill cannot carry this on its own. Measured against `--surface`
 * (#ffffff), every tint in the palette is far below the 3:1 that WCAG 1.4.11
 * asks of a non-text state indicator:
 *
 *   --surface-muted  #faf9f7   1.05:1   ← what the menus used; invisible
 *   --brand-50       #f2f1fe   1.12:1
 *   --brand-100      #e6e4fd   1.24:1
 *   --brand-200      #cfccfb   1.53:1
 *
 * A keyboard user pressing ArrowDown through the row menu saw *nothing move* —
 * measured at 0 changed pixels — and could press Enter believing they were on
 * "Duplicate" while sitting on "Archive". So the indicator is a 3px bar in
 * `--primary` (#5b45da, 6.3:1 against white), which is a shape appearing rather
 * than a colour shifting: it survives a palette change, greyscale, and the
 * fill's own failure. The fill and the text recolour stay as the secondary cue.
 *
 * The bar is a `::before`, so no option needs an extra element and nothing in
 * the row's layout moves when it appears. There is deliberately no
 * `before:content-[""]`: every `before:*` utility Tailwind emits already sets
 * `content: var(--tw-content)`, and `--tw-content` is declared with
 * `initial-value: ""`, so the pseudo-element generates on its own. Spelling the
 * content class out looked load-bearing and was not — Tailwind's scanner cannot
 * even read it, because the double quotes sit inside a quoted string, so it was
 * never emitted. Measured in a browser: `content` resolves to `""` regardless.
 */

/**
 * Goes on every option, highlighted or not — it reserves the bar's track so the
 * text never shifts sideways when the bar appears.
 */
export const OPTION_ROW =
  'relative before:pointer-events-none before:absolute before:inset-y-1 before:left-0 ' +
  'before:w-[3px] before:rounded-full before:bg-transparent before:transition-colors';

/**
 * For Radix surfaces, which expose the keyboard row as `data-highlighted`:
 * `DropdownMenu.Item`, `DropdownMenu.RadioItem`, `Select.Item`.
 */
export const OPTION_HIGHLIGHT_RADIX =
  'data-[highlighted]:bg-primary-soft data-[highlighted]:text-primary-soft-fg data-[highlighted]:before:bg-primary';

/**
 * The destructive variant. Same bar, in `--danger` (#b4261f, 5.9:1), so "the
 * row I am on" reads identically while still being the colour that says stop.
 */
export const OPTION_HIGHLIGHT_RADIX_DANGER =
  'data-[highlighted]:bg-danger-soft data-[highlighted]:before:bg-danger';

/**
 * For a list that tracks its own active index instead of leaning on Radix —
 * Combobox's filtered options. Apply when the row is the active one.
 */
export const OPTION_HIGHLIGHT_ON = 'bg-primary-soft text-primary-soft-fg before:bg-primary';

/** A KPI's last 15 days, as a small line with a wash. The figure beside it carries the value. */
export function Sparkline({ data, className }: { data: readonly number[]; className?: string }) {
  const W = 120;
  const H = 34;
  const PAD = 3;
  const max = Math.max(...data, 1);
  const x = (i: number) => (data.length > 1 ? PAD + (i * (W - 2 * PAD)) / (data.length - 1) : W / 2);
  const y = (v: number) => H - PAD - (Math.max(0, v) / max) * (H - 2 * PAD);
  const line = data.map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
  return (
    <svg aria-hidden viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className={className} height={H} width="100%">
      <path d={`${line}L${x(data.length - 1)},${H - PAD}L${x(0)},${H - PAD}Z`} fill="currentColor" opacity={0.1} />
      <path d={line} fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** A row's own small trend: one column a day (Callvcal's MiniBars). */
export function MiniBars({ values, labels, unit }: { values: readonly number[]; labels: readonly string[]; unit: string }) {
  const max = Math.max(...values, 1);
  return (
    <div role="img" aria-label={values.map((v, i) => `${labels[i]}: ${v} ${unit}`).join(', ')} className="flex h-7 items-end gap-0.5">
      {values.map((v, i) => (
        <span
          key={labels[i]}
          title={`${labels[i]}: ${v} ${unit}`}
          className={v > 0 ? 'w-1.5 min-w-[3px] flex-1 rounded-t-[2px] bg-primary' : 'w-1.5 min-w-[3px] flex-1 bg-border'}
          style={{ height: v > 0 ? `${Math.max(12, (v / max) * 100)}%` : 2, maxWidth: 10 }}
        />
      ))}
    </div>
  );
}

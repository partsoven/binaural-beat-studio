import { useState, type KeyboardEvent } from 'react';

interface Props {
  label: string; value: number; onChange: (v: number) => void;
  step: number; min: number; max: number; sliderMin?: number; sliderMax?: number;
  unit?: string; accent?: string; testid: string; disabled?: boolean;
  /** One row (slider + field), used by the phone transport. */
  compact?: boolean;
}

export function NumericControl({ label, value, onChange, step, min, max, sliderMin = min, sliderMax = max, unit, accent, testid, disabled, compact }: Props) {
  const dec = (String(step).split('.')[1] ?? '').length;
  const [draft, setDraft] = useState<string | null>(null);
  const fix = (v: number) => Number(Math.min(max, Math.max(min, v)).toFixed(dec));
  const shiftNudge = (e: KeyboardEvent, keys: string[]) => {
    if (!e.shiftKey || !keys.includes(e.key)) return;
    e.preventDefault();
    setDraft(null); // otherwise a previously typed or nudged value stays on screen
    const dir = e.key === 'ArrowUp' || e.key === 'ArrowRight' ? 1 : -1;
    onChange(fix(value + dir * step * 10));
  };
  const sv = Math.min(sliderMax, Math.max(sliderMin, value));
  const field = (
          <input
            type="number" inputMode="decimal" className={`lcd ${compact ? 'w-11' : 'w-[4.6rem]'} px-1.5 py-0.5 text-right text-sm text-primary disabled:opacity-40`}
            aria-label={`${label}${unit ? ` (${unit})` : ''} value`} data-testid={`input-${testid}`}
            value={draft ?? value.toFixed(dec)} step={step} min={min} max={max} disabled={disabled}
            onChange={(e) => { setDraft(e.target.value); const n = parseFloat(e.target.value); if (Number.isFinite(n)) onChange(fix(n)); }}
            onBlur={() => setDraft(null)}
            onKeyDown={(e) => shiftNudge(e, ['ArrowUp', 'ArrowDown'])}
          />
  );
  const slider = (
      <input
        type="range" className="range" aria-label={`${label} slider`} data-testid={`slider-${testid}`}
        min={sliderMin} max={sliderMax} step={step} value={sv} disabled={disabled}
        onChange={(e) => { setDraft(null); onChange(fix(parseFloat(e.target.value))); }}
        onKeyDown={(e) => shiftNudge(e, ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'])}
      />
  );
  if (compact) {
    return (
      <div className="flex min-w-0 flex-1 items-center gap-1.5">
        <div className="flex min-w-0 flex-1 items-center">{slider}</div>
        {field}
        {unit && <span className="label-cap">{unit}</span>}
      </div>
    );
  }
  return (
    <div className="min-w-0" style={accent ? ({ '--accent-c': accent } as React.CSSProperties) : undefined}>
      <div className="flex items-center justify-between gap-2">
        <span className="label-cap">{label}</span>
        <span className="flex items-center gap-1">
          {field}
          {unit && <span className="label-cap w-5">{unit}</span>}
        </span>
      </div>
      {slider}
    </div>
  );
}

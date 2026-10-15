import { useRef, type KeyboardEvent, type PointerEvent } from 'react';
import type { Layer } from '@/lib/engine';
import { BANDS, hasBeat, hasCarrier, type Lock } from '@/lib/layers';

const CMIN = 20, CMAX = 1500, BMIN = 0.5, BMAX = 45;
const lx = (c: number) => (Math.log(Math.min(CMAX, Math.max(CMIN, c))) - Math.log(CMIN)) / (Math.log(CMAX) - Math.log(CMIN));
const ly = (b: number) => (Math.log(Math.min(BMAX, Math.max(BMIN, b))) - Math.log(BMIN)) / (Math.log(BMAX) - Math.log(BMIN));
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

interface Props {
  layers: Layer[]; selected: Layer; lock: Lock; onLock: (l: Lock) => void;
  onChange: (p: Partial<Layer>) => void;
}

export function XYPad({ layers, selected, lock, onLock, onChange }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const origin = useRef({ x: 0, y: 0 });
  const canX = hasCarrier(selected.type);
  const canY = hasBeat(selected.type);
  const disabled = !canX;

  const fromPointer = (e: PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    const x = clamp01((e.clientX - r.left) / r.width);
    const y = 1 - clamp01((e.clientY - r.top) / r.height);
    const carrier = Math.round(Math.exp(Math.log(CMIN) + x * (Math.log(CMAX) - Math.log(CMIN))) * 10) / 10;
    const beat = Math.round(Math.exp(Math.log(BMIN) + y * (Math.log(BMAX) - Math.log(BMIN))) * 100) / 100;
    onChange(canY ? { carrier, beat } : { carrier });
  };
  const onKey = (e: KeyboardEvent) => {
    const m = e.shiftKey ? 10 : 1;
    const round = (v: number, d: number) => Number(v.toFixed(d));
    if (e.key === 'ArrowRight') onChange({ carrier: round(selected.carrier + 0.1 * m, 1) });
    else if (e.key === 'ArrowLeft') onChange({ carrier: round(Math.max(0.1, selected.carrier - 0.1 * m), 1) });
    else if (e.key === 'ArrowUp' && canY) onChange({ beat: round(selected.beat + 0.01 * m, 2) });
    else if (e.key === 'ArrowDown' && canY) onChange({ beat: round(Math.max(0, selected.beat - 0.01 * m), 2) });
    else return;
    e.preventDefault();
  };
  const locks: { v: Lock; label: string; off?: boolean }[] = [
    { v: 'none', label: 'Free' },
    { v: 'beat', label: 'Hold beat', off: !canY },
    { v: 'left', label: 'Hold left', off: selected.type !== 'binaural' },
    { v: 'right', label: 'Hold right', off: selected.type !== 'binaural' },
  ];

  return (
    <section className="panel p-3" aria-labelledby="xy-title" data-testid="panel-xy">
      <div className="mb-2 flex items-baseline justify-between">
        <h2 id="xy-title" className="font-display text-sm font-semibold uppercase tracking-widest">XY pad</h2>
        <span className="label-cap">Layer {String(layers.indexOf(selected) + 1).padStart(2, '0')}</span>
      </div>
      <div className="flex gap-2">
        <div className="flex w-5 flex-col justify-between py-0.5 text-right font-mono text-[0.55rem] text-muted-foreground" aria-hidden>
          <span>45</span><span>10</span><span>2</span><span>0.5</span>
        </div>
        <div
          ref={ref} tabIndex={disabled ? -1 : 0} role="group"
          aria-label={`XY pad. Left and right arrows change carrier, up and down arrows change beat. Shift for ten steps. Carrier ${selected.carrier} hertz, beat ${selected.beat} hertz.`}
          className={`relative aspect-[4/3] w-full touch-none select-none overflow-hidden rounded-sm border border-border ${disabled ? 'opacity-40' : 'cursor-crosshair'}`}
          onPointerDown={(e) => { if (disabled) return; origin.current = {x:e.clientX,y:e.clientY}; dragging.current = true; e.currentTarget.setPointerCapture(e.pointerId); }}
          onPointerMove={(e) => dragging.current && fromPointer(e)}
          onPointerUp={(e) => {
            if (!dragging.current) return;
            dragging.current = false;
            if (canY && Math.hypot(e.clientX-origin.current.x,e.clientY-origin.current.y)<5) {
              const r = ref.current!.getBoundingClientRect();
              const y = 1-clamp01((e.clientY-r.top)/r.height);
              const beat = Math.exp(Math.log(BMIN)+y*(Math.log(BMAX)-Math.log(BMIN)));
              const band = BANDS.find(b => beat>=b.lo && beat<=b.hi);
              if (band) onChange({beat:band.mid});
            }
          }} onPointerCancel={() => (dragging.current = false)}
          onKeyDown={disabled ? undefined : onKey} data-testid="pad-xy"
        >
          {BANDS.map((b) => (
            <div key={b.name} className="absolute inset-x-0" style={{ bottom: `${ly(b.lo) * 100}%`, height: `${(ly(b.hi) - ly(b.lo)) * 100}%`, background: b.color, opacity: 0.16, borderTop: '1px solid hsl(0 0% 100% / .15)' }} />
          ))}
          {BANDS.map((b) => (
            <span key={b.name} aria-hidden className="absolute left-1 font-mono text-[0.55rem] uppercase tracking-wider" style={{ bottom: `${ly(b.lo) * 100 + 0.8}%`, color: b.color }}>{b.name}</span>
          ))}
          {[50, 100, 200, 500, 1000].map((c) => (
            <span key={c} aria-hidden className="absolute inset-y-0 border-l border-dashed border-white/10" style={{ left: `${lx(c) * 100}%` }}>
              <span className="absolute bottom-0.5 left-1 font-mono text-[0.55rem] text-muted-foreground">{c}</span>
            </span>
          ))}
          {layers.filter((l) => l.id !== selected.id && hasCarrier(l.type) && hasBeat(l.type)).map((l) => (
            <span key={l.id} aria-hidden className="absolute h-2 w-2 -translate-x-1/2 translate-y-1/2 rounded-full bg-foreground/40" style={{ left: `${lx(l.carrier) * 100}%`, bottom: `${ly(l.beat) * 100}%` }} />
          ))}
          {canX && (
            <span aria-hidden className="absolute h-4 w-4 -translate-x-1/2 translate-y-1/2 rounded-full border-2 border-primary bg-background" style={{ left: `${lx(selected.carrier) * 100}%`, bottom: `${(canY ? ly(selected.beat) : 0.02) * 100}%`, boxShadow: '0 0 0 4px hsl(var(--primary) / .2)' }} />
          )}
        </div>
      </div>
      <p className="label-cap mt-1 text-center">Carrier 20-1500 Hz, log</p>
      {disabled && <p className="mt-1 text-xs text-muted-foreground">Noise layers have no carrier or beat. Select a tonal layer.</p>}
      <div role="group" aria-label="Snap beat to band centre" className="mt-2 grid grid-cols-5 gap-1">
        {BANDS.map((b) => (
          <button key={b.name} disabled={!canY} className="keycap flex h-auto flex-col items-center gap-0.5 py-1.5" onClick={() => onChange({ beat: b.mid })} aria-label={`${b.name} band, set beat to ${b.mid} hertz`} data-testid={`button-band-${b.name.toLowerCase()}`}>
            <span aria-hidden className="h-1 w-5 rounded-full" style={{ background: b.color }} />
            <span className="text-[0.6rem] uppercase">{b.name}</span>
            <span className="text-[0.65rem] text-muted-foreground">{b.mid} Hz</span>
          </button>
        ))}
      </div>
      <div role="group" aria-label="Locks" className="mt-2 grid grid-cols-2 gap-1 sm:grid-cols-4">
        {locks.map((k) => (
          <button key={k.v} disabled={k.off} className="keycap h-8 px-1" aria-pressed={lock === k.v && !k.off} onClick={() => onLock(k.v)} data-testid={`button-lock-${k.v}`}>{k.label}</button>
        ))}
      </div>
    </section>
  );
}

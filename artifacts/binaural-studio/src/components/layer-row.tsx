import { ArrowDown, ArrowUp, GripVertical, Trash2 } from 'lucide-react';
import type { DragEvent } from 'react';
import type { Layer, ToneReadout } from '@/lib/engine';
import { bandOf, hasBeat, hasCarrier, isNoise, makeLayer, nominalEars, TYPE_LABEL, TYPES, warnings, WAVES, type LayerType } from '@/lib/layers';
import { NumericControl } from '@/components/numeric-control';

interface Props {
  layer: Layer; index: number; count: number; selected: boolean; live?: ToneReadout; canDelete: boolean;
  onSelect: () => void; onChange: (p: Partial<Layer>) => void; onDelete: () => void; onMove: (to: number) => void;
  drag: { over: boolean; onStart: (e: DragEvent) => void; onOver: (e: DragEvent) => void; onDrop: (e: DragEvent) => void; onEnd: () => void };
}

export function LayerRow({ layer: l, index, count, selected, live, canDelete, onSelect, onChange, onDelete, onMove, drag }: Props) {
  const slot = index + 1;
  const ears = live ?? { ...nominalEars(l), beat: l.beat, amplitude: l.amplitude };
  const band = hasBeat(l.type) ? bandOf(ears.beat) : null;
  const warns = warnings(l);
  const changeType = (t: LayerType) => {
    const d = makeLayer(t);
    onChange({
      type: t,
      carrier: hasCarrier(t) ? (l.carrier || d.carrier) : 0,
      beat: hasBeat(t) ? (l.beat || d.beat) : 0,
      ...(isNoise(t) ? { waveform: 'sine' as const } : {}),
    });
  };
  return (
    <li
      className={`panel relative overflow-hidden transition-colors ${selected ? 'border-primary/70' : ''} ${drag.over ? 'ring-2 ring-primary' : ''} ${l.mute ? 'opacity-60' : ''}`}
      onDragOver={drag.onOver} onDrop={drag.onDrop} data-testid={`row-layer-${slot}`}
    >
      <span aria-hidden className="absolute inset-y-0 left-0 w-1" style={{ background: band?.color ?? 'hsl(var(--muted-foreground))' }} />
      <div className="flex flex-wrap items-center gap-1.5 border-b border-border/70 py-2 pl-4 pr-2">
        <span draggable onDragStart={drag.onStart} onDragEnd={drag.onEnd} className="cursor-grab text-muted-foreground active:cursor-grabbing" title="Drag to reorder" aria-hidden data-testid={`handle-drag-${slot}`}>
          <GripVertical size={16} />
        </span>
        <button className="keycap h-8 min-w-8 px-2" aria-pressed={selected} aria-label={`Select layer ${slot} for XY pad`} onClick={onSelect} data-testid={`button-select-${slot}`}>
          {String(slot).padStart(2, '0')}
        </button>
        <select
          className="lcd h-8 min-w-0 flex-1 px-2 text-xs max-md:order-last max-md:h-10 max-md:basis-full" aria-label={`Layer ${slot} type`} value={l.type}
          onChange={(e) => changeType(e.target.value as LayerType)} data-testid={`select-type-${slot}`}
        >
          {TYPES.map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}
        </select>
        <button className="keycap h-8 w-8" aria-pressed={l.mute} aria-label={`Mute layer ${slot}`} onClick={() => onChange({ mute: !l.mute })} data-testid={`button-mute-${slot}`}>M</button>
        <button className="keycap h-8 w-8" aria-pressed={l.solo} aria-label={`Solo layer ${slot}`} onClick={() => onChange({ solo: !l.solo })} data-testid={`button-solo-${slot}`}>S</button>
        <button className="keycap grid h-8 w-8 place-items-center" aria-label={`Move layer ${slot} up`} disabled={index === 0} onClick={() => onMove(index - 1)} data-testid={`button-up-${slot}`}><ArrowUp size={14} /></button>
        <button className="keycap grid h-8 w-8 place-items-center" aria-label={`Move layer ${slot} down`} disabled={index === count - 1} onClick={() => onMove(index + 1)} data-testid={`button-down-${slot}`}><ArrowDown size={14} /></button>
        <button className="keycap grid h-8 w-8 place-items-center hover:!border-destructive hover:!text-destructive" aria-label={`Delete layer ${slot}`} disabled={!canDelete} title={canDelete ? 'Delete layer' : 'At least one layer is required'} onClick={onDelete} data-testid={`button-delete-${slot}`}><Trash2 size={14} /></button>
      </div>
      <div className="grid gap-x-5 gap-y-2 py-3 pl-4 pr-3 sm:grid-cols-3">
        {hasCarrier(l.type) && (
          <NumericControl label="Carrier" unit="Hz" value={l.carrier} onChange={(v) => onChange({ carrier: v })} step={0.1} min={0.1} max={5000} sliderMin={20} sliderMax={1500} testid={`carrier-${slot}`} />
        )}
        {hasBeat(l.type) && (
          <NumericControl label={l.type === 'isochronic' ? 'Pulse' : 'Beat'} unit="Hz" value={l.beat} onChange={(v) => onChange({ beat: v })} step={0.01} min={0} max={100} sliderMin={0} sliderMax={45} testid={`beat-${slot}`} />
        )}
        <NumericControl label="Amplitude" unit="%" value={l.amplitude} onChange={(v) => onChange({ amplitude: v })} step={0.1} min={0} max={100} testid={`amp-${slot}`} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 py-2 pl-4 pr-3">
        {!isNoise(l.type) ? (
          <div role="group" aria-label={`Layer ${slot} waveform`} className="flex gap-1">
            {WAVES.map((w) => (
              <button key={w} className="keycap h-7 px-2" aria-pressed={l.waveform === w} onClick={() => onChange({ waveform: w })} data-testid={`button-wave-${slot}-${w}`}>{w}</button>
            ))}
          </div>
        ) : <span className="label-cap">Noise source</span>}
        <div className="flex flex-wrap items-center gap-2 font-mono text-xs tabular-nums" aria-label={`Layer ${slot} readout`} data-testid={`readout-${slot}`}>
          {!isNoise(l.type) && (
            <>
              <span style={{ color: 'hsl(var(--left))' }}>L {ears.left.toFixed(2)}</span>
              <span style={{ color: 'hsl(var(--right))' }}>R {ears.right.toFixed(2)}</span>
            </>
          )}
          {band && (
            <span className="rounded-sm px-1.5 py-0.5 text-[0.65rem] font-semibold uppercase tracking-wider" style={{ background: band.color, color: 'hsl(225 30% 8%)' }}>
              {ears.beat.toFixed(2)} Hz {band.name}
            </span>
          )}
          <span className="label-cap">{live ? 'live' : 'set'}</span>
        </div>
      </div>
      {warns.map((w) => <p key={w} role="status" className="border-t border-primary/30 bg-primary/10 py-1.5 pl-4 pr-3 text-xs text-primary">{w}</p>)}
    </li>
  );
}

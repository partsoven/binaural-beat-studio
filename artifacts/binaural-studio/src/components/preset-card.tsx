import { useRef } from 'react';
import { MoreHorizontal } from 'lucide-react';
import type { Preset } from '../../../../packages/presets';

export const CATEGORY_COLOR: Record<string, string> = {
  Meditate: '265 70% 68%', Focus: '38 92% 56%', Workout: '4 80% 62%', Relax: '175 60% 50%',
  Sleep: '220 75% 66%', Recharge: '95 50% 56%', Schumann: '320 60% 66%', 'My presets': '38 25% 80%',
};
export const voiceName = (preset: Preset, speaker: boolean) =>
  preset.voice === 'isochronic' ? 'isochronic' : speaker ? 'monaural' : 'binaural';
export const needsHeadphones = (preset: Preset, speaker: boolean) => voiceName(preset, speaker) === 'binaural';

interface Props { preset: Preset; length: number; speaker: boolean; active: boolean; onPlay: () => void; onOptions: () => void }

export function PresetCard({ preset, length, speaker, active, onPlay, onOptions }: Props) {
  const hold = useRef<ReturnType<typeof setTimeout> | null>(null);
  const held = useRef(false);
  const origin = useRef({ x: 0, y: 0 });
  const cancel = () => { if (hold.current) clearTimeout(hold.current); hold.current = null; };
  const color = CATEGORY_COLOR[preset.category] ?? CATEGORY_COLOR['My presets'];
  return (
    <li className={`panel relative overflow-hidden ${active ? 'border-primary' : ''}`} data-testid={`card-${preset.id}`}>
      <span aria-hidden className="absolute inset-x-0 top-0 h-1" style={{ background: `hsl(${color})` }} />
      <button
        className="flex h-full min-h-28 w-full select-none flex-col items-start gap-1 p-3 pt-4 text-left [-webkit-touch-callout:none]"
        aria-label={`${preset.name}, ${preset.category}, ${length} minutes, ${needsHeadphones(preset, speaker) ? 'needs headphones' : 'no headphones needed'}`}
        data-testid={`button-preset-${preset.id}`}
        onPointerDown={(e) => {
          held.current = false;
          origin.current = { x: e.clientX, y: e.clientY };
          hold.current = setTimeout(() => { held.current = true; onOptions(); }, 500);
        }}
        onPointerMove={(e) => { if (Math.hypot(e.clientX - origin.current.x, e.clientY - origin.current.y) > 10) cancel(); }}
        onPointerUp={cancel} onPointerCancel={cancel} onPointerLeave={cancel}
        onContextMenu={(e) => { e.preventDefault(); cancel(); if (!held.current) { held.current = true; onOptions(); } }}
        onClick={(e) => { cancel(); if (held.current && e.detail > 0) { held.current = false; return; } onPlay(); }}
      >
        <span className="pr-9 font-display text-sm font-bold leading-tight">{preset.name}</span>
        <span className="text-[0.65rem] font-semibold uppercase tracking-wider" style={{ color: `hsl(${color})` }}>{preset.category}</span>
        <span className="mt-auto font-mono text-xs text-muted-foreground">{length} min · {voiceName(preset, speaker)}</span>
        {preset.category === 'Workout' && <span className="text-[0.7rem] leading-snug text-muted-foreground">Keep the volume low enough to hear traffic outdoors.</span>}
      </button>
      <button className="absolute right-0 top-1 grid h-12 w-12 place-items-center rounded-md text-muted-foreground hover:text-foreground" aria-label={`Options for ${preset.name}`} onClick={onOptions} data-testid={`button-options-${preset.id}`}>
        <MoreHorizontal size={18} />
      </button>
    </li>
  );
}

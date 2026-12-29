import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Heart, Link2, Play, SlidersHorizontal, X } from 'lucide-react';
import { BACKGROUNDS, LENGTHS, tweakText, type Background, type Preset } from '../../../../packages/presets';
import { DEFAULT_VOLUME, quick, useQuick } from '@/lib/quick-storage';
import { href, navigate } from '@/lib/router';
import { toB64 } from '@/lib/storage';

interface Props { preset: Preset; initial?: { length?: number; background?: Background }; onClose: () => void; onPlay: () => void }

export function PresetSheet({ preset, initial, onClose, onPlay }: Props) {
  const q = useQuick();
  const prefs = q.prefs[preset.id] ?? {};
  const [shared, setShared] = useState(initial);
  const length = shared?.length ?? prefs.length ?? preset.length;
  const background = shared?.background ?? prefs.background ?? preset.background;
  const volume = prefs.volume ?? DEFAULT_VOLUME;
  const favourite = q.favourites.includes(preset.id);
  const [link, setLink] = useState('');
  const speaker = q.listening === 'speaker';
  const choose = (patch: { length?: number; background?: Background }) => {
    setShared(undefined);
    quick.remember(preset.id, { length, background, ...patch });
  };
  const lengths = [...new Set([...LENGTHS, preset.length])].sort((a, b) => a - b);
  const share = async () => {
    const path = preset.tokens !== undefined
      ? `/lab#d=${toB64(preset.tokens)}`
      : `/?p=${preset.id}&len=${length}&bg=${background}`;
    const url = window.location.origin + href(path);
    try { await navigator.clipboard.writeText(url); setLink('Link copied.'); } catch { setLink(url); }
  };
  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/70" />
        <Dialog.Content className="panel fixed inset-x-0 bottom-0 z-50 mx-auto max-h-[90dvh] max-w-lg space-y-4 overflow-y-auto rounded-b-none p-4 pb-6" data-testid="sheet-preset">
          <div className="flex items-start justify-between gap-3">
            <div>
              <Dialog.Title className="font-display text-base font-bold">{preset.name}</Dialog.Title>
              <Dialog.Description className="text-sm text-muted-foreground">{preset.about}</Dialog.Description>
            </div>
            <Dialog.Close className="keycap grid h-12 w-12 shrink-0 place-items-center" aria-label="Close options"><X size={18} /></Dialog.Close>
          </div>
          <div role="group" aria-label="Length" className="space-y-1">
            <span className="label-cap">Length (minutes)</span>
            <div className="flex flex-wrap gap-1.5">
              {lengths.map((n) => (
                <button key={n} className="keycap h-12 min-w-12 px-3" aria-pressed={n === length} onClick={() => choose({ length: n })} data-testid={`button-length-${n}`}>{n}</button>
              ))}
            </div>
          </div>
          <div role="group" aria-label="Background" className="space-y-1">
            <span className="label-cap">Background</span>
            <div className="flex flex-wrap gap-1.5">
              {BACKGROUNDS.map((b) => (
                <button key={b} className="keycap h-12 px-3 capitalize" aria-pressed={b === background} onClick={() => choose({ background: b })} data-testid={`button-background-${b}`}>{b}</button>
              ))}
            </div>
          </div>
          <label className="block space-y-1">
            <span className="label-cap">Volume {volume}%</span>
            <input type="range" className="range" min={1} max={100} value={volume} onChange={(e) => quick.remember(preset.id, { volume: Number(e.target.value) })} aria-label="Preset volume" />
          </label>
          {preset.category === 'Workout' && <p className="text-xs text-muted-foreground">Keep the volume low enough to hear traffic outdoors.</p>}
          <button className="keycap flex h-12 w-full items-center justify-center gap-2 !border-transparent !bg-primary text-sm font-semibold !text-primary-foreground" onClick={() => { choose({}); onPlay(); }} data-testid="button-sheet-play"><Play size={16} />Play</button>
          <div className="grid grid-cols-1 gap-1.5 min-[420px]:grid-cols-3">
            <button className="keycap flex h-12 items-center justify-center gap-2 px-2" onClick={() => navigate(`/lab#d=${toB64(tweakText(preset, { lengthMin: length, background, speaker }))}`)} data-testid="button-tweak"><SlidersHorizontal size={14} />Tweak in Beat Lab</button>
            <button className="keycap flex h-12 items-center justify-center gap-2 px-2" aria-pressed={favourite} onClick={() => quick.toggle('favourites', preset.id)} data-testid="button-favourite"><Heart size={14} />Favourite</button>
            <button className="keycap flex h-12 items-center justify-center gap-2 px-2" onClick={share} data-testid="button-share-preset"><Link2 size={14} />Copy share link</button>
          </div>
          {link && <p role="status" className="break-all text-xs text-primary" data-testid="text-share-preset">{link}</p>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

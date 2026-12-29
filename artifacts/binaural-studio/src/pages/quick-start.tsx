import { useEffect, useState } from 'react';
import { Heart, Play } from 'lucide-react';
import { BACKGROUNDS, CATEGORIES, LENGTHS, type Background, type Preset } from '../../../../packages/presets';
import { PresetCard } from '@/components/preset-card';
import { PresetSheet } from '@/components/preset-sheet';
import { SafetyGate } from '@/components/safety-gate';
import { findPreset, myPresets, useCatalog } from '@/lib/catalog';
import { mmss, player, prefetch, usePlayer, type PlayOptions } from '@/lib/player';
import { useQuick } from '@/lib/quick-storage';
import { readAck, writeAck } from '@/lib/storage';

type Sheet = { preset: Preset; initial?: { length?: number; background?: Background } };

// A shared preset link opens its options; playing still takes a tap.
function sharedSheet(presets: Preset[]): Sheet | null {
  const query = new URLSearchParams(window.location.search);
  const preset = presets.find((p) => p.id === query.get('p'));
  if (!preset) return null;
  const length = Number(query.get('len'));
  const background = query.get('bg') as Background;
  return {
    preset,
    initial: {
      length: LENGTHS.includes(length) || length === preset.length ? length : undefined,
      background: BACKGROUNDS.includes(background) ? background : undefined,
    },
  };
}

export default function QuickStart() {
  const presets = useCatalog();
  const q = useQuick();
  const p = usePlayer();
  const [chip, setChip] = useState('All');
  const [sheet, setSheet] = useState<Sheet | null>(() => sharedSheet(presets));
  const [pending, setPending] = useState<{ preset: Preset; options: PlayOptions } | null>(null);
  const mine = myPresets(q.pinned);
  const all = [...presets, ...mine];
  const shown = chip === 'All' ? all : all.filter((x) => x.category === chip);
  const favourites = all.filter((x) => q.favourites.includes(x.id));
  const last = q.last && findPreset(presets, q.last.id, q.pinned);
  const speaker = q.listening === 'speaker';
  const lastBackground = q.last?.background;

  useEffect(() => { prefetch('river'); prefetch(lastBackground); }, [lastBackground]);

  const play = (preset: Preset, options: PlayOptions = {}) => {
    if (!readAck()) { setPending({ preset, options }); return; }
    player.play(preset, options);
  };
  const card = (preset: Preset) => (
    <PresetCard key={preset.id} preset={preset} speaker={speaker} length={q.prefs[preset.id]?.length ?? preset.length}
      active={p.session?.id === preset.id} onPlay={() => play(preset)} onOptions={() => setSheet({ preset })} />
  );
  const left = q.last ? q.last.durationSec - q.last.position : 0;

  return (
    <div className="space-y-4">
      <h1 className="font-display text-base font-bold uppercase tracking-[0.2em]">Quick Start</h1>
      {p.error && <p role="alert" className="panel border-destructive p-3 text-sm">{p.error}</p>}
      {last && q.last && !p.session && (
        <button
          className="panel flex w-full items-center gap-3 border-primary/50 p-3 text-left" data-testid="card-continue"
          onClick={() => play(last, left > 5 ? { lengthMin: q.last!.lengthMin, background: q.last!.background, startSec: q.last!.position } : {})}
        >
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground"><Play size={18} /></span>
          <span className="min-w-0">
            <span className="label-cap block">{left > 5 ? 'Continue' : 'Play again'}</span>
            <span className="block truncate font-display font-bold">{last.name}</span>
            <span className="block font-mono text-xs text-muted-foreground">{left > 5 ? `${mmss(left)} left` : 'Finished'}</span>
          </span>
        </button>
      )}
      {favourites.length > 0 && (
        <section aria-labelledby="fav-title" data-testid="row-favourites">
          <h2 id="fav-title" className="label-cap mb-1.5">Favourites</h2>
          <ul className="flex gap-2 overflow-x-auto pb-1">
            {favourites.map((x) => (
              <li key={x.id} className="shrink-0">
                <button className="keycap flex h-12 items-center gap-2 px-4" onClick={() => play(x)} data-testid={`button-fav-${x.id}`}><Heart size={12} aria-hidden />{x.name}</button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div role="group" aria-label="Categories" className="-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {['All', ...CATEGORIES, 'My presets'].map((c) => (
          <button key={c} className="keycap h-12 shrink-0 px-4" aria-pressed={chip === c} onClick={() => setChip(c)} data-testid={`chip-${c.toLowerCase().replace(' ', '-')}`}>{c}</button>
        ))}
      </div>
      {shown.length === 0 ? (
        <p className="panel p-4 text-sm text-muted-foreground">Save a design in Beat Lab, then choose “Pin to Quick Start”.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4" aria-label="Presets" data-testid="grid-presets">{shown.map(card)}</ul>
      )}
      {sheet && (
        <PresetSheet preset={sheet.preset} initial={sheet.initial} onClose={() => setSheet(null)}
          onPlay={() => { const { preset } = sheet; setSheet(null); play(preset); }} />
      )}
      <SafetyGate open={pending !== null} onCancel={() => setPending(null)}
        onAccept={() => { writeAck(); const next = pending!; setPending(null); player.play(next.preset, next.options); }} />
    </div>
  );
}

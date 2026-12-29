import * as Dialog from '@radix-ui/react-dialog';
import { Loader2, Pause, Play, Redo2, SlidersHorizontal, Undo2, X } from 'lucide-react';
import { NumericControl } from '@/components/numeric-control';
import { useIsMobile } from '@/hooks/use-mobile';
import type { useStudio } from '@/hooks/use-studio';
import { totalAmplitude } from '@/lib/layers';

/** Play, master volume and level. Below 768 px the other mix controls move to a bottom sheet. */
export function Transport({ s }: { s: ReturnType<typeof useStudio> }) {
  const mobile = useIsMobile();
  const ready = s.status === 'ready';
  const total = totalAmplitude(s.layers);
  const over = total > 100;
  const icon = !ready ? <Loader2 size={16} className="animate-spin" /> : s.playing ? <Pause size={16} /> : <Play size={16} />;

  const play = (
    <button
      className={`keycap flex shrink-0 items-center justify-center gap-2 text-sm font-semibold !text-primary-foreground ${mobile ? 'h-11 w-11' : 'h-12 min-w-28 px-4'}`}
      style={{ background: s.playing ? 'hsl(var(--destructive))' : 'hsl(var(--primary))', borderColor: 'transparent' }}
      disabled={!ready} onClick={s.playing ? s.stop : s.requestPlay} data-testid="button-play"
    >
      {icon}
      <span className={mobile ? 'sr-only' : undefined}>{!ready ? 'Init' : s.playing ? 'Stop' : 'Play'}</span>
    </button>
  );
  const history = (
    <>
      <button className="keycap grid h-12 w-10 place-items-center" aria-label="Undo" disabled={!s.canUndo} onClick={s.undo} data-testid="button-undo"><Undo2 size={16} /></button>
      <button className="keycap grid h-12 w-10 place-items-center" aria-label="Redo" disabled={!s.canRedo} onClick={s.redo} data-testid="button-redo"><Redo2 size={16} /></button>
    </>
  );
  const master = <NumericControl label="Master" unit="%" value={s.volume} onChange={s.setVolume} step={1} min={1} max={100} testid="master" compact={mobile} />;
  const glide = <NumericControl label="Glide" unit="ms" value={s.glide} onChange={s.setGlide} step={10} min={0} max={2000} testid="glide" />;
  const amount = <span className={`font-mono tabular-nums ${mobile ? 'text-xs' : 'text-sm'} ${over ? 'text-destructive' : 'text-primary'}`} data-testid="text-total-amp">{total.toFixed(1)}</span>;
  const normalize = (
    <button className={`keycap px-2 ${mobile ? 'h-11' : 'h-6'}`} aria-pressed={s.normalize} onClick={() => s.setNormalize(!s.normalize)} data-testid="toggle-normalize">Normalize {s.normalize ? 'on' : 'off'}</button>
  );
  const meter = (
    <div className="lcd relative h-3 overflow-hidden" role="meter" aria-label="Total amplitude" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, Math.round(total))} data-testid="meter-total-amp">
      <div className="h-full origin-left transition-transform" style={{ transform: `scaleX(${Math.min(1, total / 100)})`, background: over ? 'hsl(var(--destructive))' : total > 70 ? 'hsl(38 92% 56%)' : 'hsl(175 60% 50%)' }} />
      <div aria-hidden className="absolute inset-0" style={{ backgroundImage: 'repeating-linear-gradient(90deg,transparent 0 calc(10% - 1px),hsl(225 30% 5%) calc(10% - 1px) 10%)' }} />
    </div>
  );
  const warning = (over || s.volume > 60) && (
    <p role="status" className="text-xs text-primary" data-testid="text-warning-level">
      {over && (s.normalize ? `Total amplitude is ${total.toFixed(1)}. Normalize will scale layers down to avoid clipping.` : `Total amplitude is ${total.toFixed(1)} and Normalize is off. Expect clipping and distortion.`)}
      {over && s.volume > 60 ? ' ' : ''}
      {s.volume > 60 && 'Master volume is high. Keep it low.'}
    </p>
  );

  if (!mobile) {
    return (
      <section className="panel sticky top-[57px] z-20 space-y-2 p-3" aria-label="Transport" data-testid="panel-transport">
        <div className="grid items-center gap-3 md:grid-cols-[auto_1fr_1fr_1.3fr]">
          <div className="flex items-center gap-1.5">{play}{history}</div>
          {master}
          {glide}
          <div>
            <div className="flex items-center justify-between">
              <span className="label-cap">Total amplitude</span>
              <span className="flex items-center gap-2">{amount}{normalize}</span>
            </div>
            <div className="mt-1.5">{meter}</div>
          </div>
        </div>
        {warning}
      </section>
    );
  }

  return (
    <>
      <section className="panel sticky top-[57px] z-20 flex items-center gap-2 p-2" aria-label="Transport" data-testid="panel-transport">
        {play}
        {master}
        <div className="w-12 shrink-0 space-y-1 text-center">{amount}{meter}</div>
        <Dialog.Root>
          <Dialog.Trigger className="keycap grid h-11 w-11 shrink-0 place-items-center" aria-label="Mix settings" data-testid="button-mix-settings">
            <SlidersHorizontal size={16} />
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-50 bg-black/70" />
            <Dialog.Content aria-describedby={undefined} className="panel fixed inset-x-0 bottom-0 z-50 space-y-4 rounded-b-none p-4 pb-6" data-testid="sheet-mix-settings">
              <div className="flex items-center justify-between">
                <Dialog.Title className="font-display text-sm font-bold uppercase tracking-[0.2em]">Mix settings</Dialog.Title>
                <Dialog.Close className="keycap grid h-10 w-10 place-items-center" aria-label="Close mix settings"><X size={16} /></Dialog.Close>
              </div>
              {glide}
              <div className="flex items-center justify-between gap-2">
                <div className="flex gap-1.5">{history}</div>
                {normalize}
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </section>
      {warning}
    </>
  );
}

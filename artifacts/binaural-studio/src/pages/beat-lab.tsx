import { useEffect, useRef, useState, type DragEvent } from 'react';
import { Loader2, Plus } from 'lucide-react';
import { useStudio } from '@/hooks/use-studio';
import { LayerRow } from '@/components/layer-row';
import { XYPad } from '@/components/xy-pad';
import { Transport } from '@/components/transport';
import { SafetyGate } from '@/components/safety-gate';
import { HeadphoneTest, SavesPanel, TextPane } from '@/components/side-panels';
import { hasCarrier, MAX_LAYERS, TYPE_LABEL, TYPES, type LayerType } from '@/lib/layers';

export default function BeatLab() {
  const s = useStudio();
  const ready = s.status === 'ready';
  const [addType, setAddType] = useState<LayerType>('binaural');
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);
  const undoRef = useRef(s.undo); undoRef.current = s.undo;
  const redoRef = useRef(s.redo); redoRef.current = s.redo;

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest('input,textarea,select')) return;
      if (!(e.ctrlKey || e.metaKey)) return;
      const k = e.key.toLowerCase();
      if (k === 'z') { e.preventDefault(); (e.shiftKey ? redoRef : undoRef).current(); }
      else if (k === 'y') { e.preventDefault(); redoRef.current(); }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  const full = s.layers.length >= MAX_LAYERS;
  const liveFor = (i: number) => {
    if (!s.playing) return undefined;
    if (s.readouts.length === s.layers.length) return s.readouts[i];
    const tonal = s.layers.map((l, k) => k).filter((k) => hasCarrier(s.layers[k].type));
    if (s.readouts.length === tonal.length) { const j = tonal.indexOf(i); return j >= 0 ? s.readouts[j] : undefined; }
    return undefined;
  };

  return (
    <div className="space-y-4">
      <Transport s={s} />

      {s.status === 'loading' && <p role="status" className="panel flex items-center gap-2 p-3 text-sm" data-testid="status-engine-loading"><Loader2 size={16} className="animate-spin text-primary" />Initializing sound engine. Layers are editable; Play and text editing unlock when it is ready.</p>}
      {s.status === 'error' && (
        <div role="alert" className="panel flex flex-wrap items-center justify-between gap-2 border-destructive p-3 text-sm" data-testid="status-engine-error">
          <span>Sound engine failed to initialize: {s.initError}</span>
          <button className="keycap h-8 px-3" onClick={s.retry} data-testid="button-retry-engine">Retry</button>
        </div>
      )}
      {s.engineError && (
        <div role="alert" className="panel flex items-center justify-between gap-2 border-destructive p-3 text-sm" data-testid="status-error">
          <span>{s.engineError}</span>
          <button className="keycap h-8 px-3" onClick={() => s.setEngineError(null)}>Dismiss</button>
        </div>
      )}
      {s.notice && (
        <div role="status" className="panel flex items-center justify-between gap-2 p-3 text-sm" data-testid="status-notice">
          <span>{s.notice}</span>
          <button className="keycap h-8 px-3" onClick={() => s.setNotice(null)}>Dismiss</button>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <section aria-labelledby="layers-title" className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 id="layers-title" className="font-display text-base font-bold uppercase tracking-[0.2em]">Beat Lab <span className="label-cap ml-1" data-testid="text-layer-count">{s.layers.length}/{MAX_LAYERS}</span></h1>
            <div className="flex gap-1.5">
              <select className="lcd h-9 px-2 text-xs" aria-label="New layer type" value={addType} onChange={(e) => setAddType(e.target.value as LayerType)} data-testid="select-add-type">
                {TYPES.map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}
              </select>
              <button className="keycap flex h-9 items-center gap-1 px-3" disabled={full} onClick={() => s.addLayer(addType)} data-testid="button-add-layer"><Plus size={14} />Add layer</button>
            </div>
          </div>
          {full && <p role="status" className="text-xs text-primary" data-testid="text-layer-cap">Maximum of {MAX_LAYERS} layers reached. Delete a layer to add another.</p>}
          <ol className="space-y-2" aria-label="Layers">
            {s.layers.map((l, i) => (
              <LayerRow
                key={l.id} layer={l} index={i} count={s.layers.length} selected={s.selected?.id === l.id} live={liveFor(i)}
                canDelete={s.layers.length > 1}
                onSelect={() => s.setSelectedId(l.id)} onChange={(p) => { s.updateLayer(l.id, p); }}
                onDelete={() => s.removeLayer(l.id)} onMove={(to) => s.moveLayer(i, to)}
                drag={{
                  over: dragOver === i && dragFrom !== null && dragFrom !== i,
                  onStart: (e: DragEvent) => { setDragFrom(i); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(i)); },
                  onOver: (e: DragEvent) => { if (dragFrom === null) return; e.preventDefault(); setDragOver(i); },
                  onDrop: (e: DragEvent) => { e.preventDefault(); if (dragFrom !== null) s.moveLayer(dragFrom, i); setDragFrom(null); setDragOver(null); },
                  onEnd: () => { setDragFrom(null); setDragOver(null); },
                }}
              />
            ))}
          </ol>
        </section>
        <div className="space-y-4">
          {s.selected && <XYPad layers={s.layers} selected={s.selected} lock={s.lock} onLock={s.setLock} onChange={(p) => s.updateLayer(s.selected.id, p, `xy:${s.selected.id}`)} />}
          <TextPane text={s.text} onText={s.onText} error={s.textError} ready={ready} />
          <SavesPanel saves={s.saves} ready={ready} onSave={s.saveDesign} onLoad={s.loadSave} onRemove={s.removeSave} onShare={s.shareUrl} />
          <HeadphoneTest testing={s.testing} ear={s.ear} ready={ready} onStart={s.requestTest} onEnd={s.endTest} />
        </div>
      </div>
      <SafetyGate open={s.gate !== null} onAccept={s.acceptGate} onCancel={s.cancelGate} />
    </div>
  );
}

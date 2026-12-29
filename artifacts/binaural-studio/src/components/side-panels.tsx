import { useState } from 'react';
import { Copy, Headphones, Link2, Save, Pin, Trash2 } from 'lucide-react';
import type { SavedDesign } from '@/lib/storage';
import { quick, useQuick } from '@/lib/quick-storage';

export function TextPane({ text, onText, error, ready }: { text: string; onText: (t: string) => void; error: string | null; ready: boolean }) {
  return (
    <section className="panel p-3" aria-labelledby="text-title">
      <h2 id="text-title" className="font-display mb-2 text-sm font-semibold uppercase tracking-widest">Tone spec</h2>
      <textarea
        className="lcd h-24 w-full resize-y p-2 text-sm text-primary placeholder:text-muted-foreground disabled:opacity-50"
        aria-label="Tone specification text" aria-invalid={!!error} aria-describedby="text-status" spellCheck={false}
        value={text} disabled={!ready} placeholder={ready ? '200+10/20' : 'Engine initializing...'}
        onChange={(e) => onText(e.target.value)} data-testid="input-tonespec"
      />
      <p id="text-status" role={error ? 'alert' : 'status'} className={`mt-1 font-mono text-xs ${error ? 'text-destructive' : 'text-muted-foreground'}`} data-testid="text-spec-status">
        {error ? `Invalid: ${error} Last valid sound is unchanged.` : ready ? 'Valid. Edits apply 150 ms after you stop typing.' : 'Waiting for engine.'}
      </p>
    </section>
  );
}

export function SavesPanel({ saves, ready, onSave, onLoad, onRemove, onShare }: {
  saves: SavedDesign[]; ready: boolean; onSave: (n: string) => void; onLoad: (s: SavedDesign) => void; onRemove: (id: string) => void; onShare: () => string;
}) {
  const [name, setName] = useState('');
  const { pinned } = useQuick();
  const [link, setLink] = useState('');
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const u = onShare(); setLink(u);
    try { await navigator.clipboard.writeText(u); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { setCopied(false); }
  };
  return (
    <section className="panel p-3" aria-labelledby="saves-title">
      <h2 id="saves-title" className="font-display mb-2 text-sm font-semibold uppercase tracking-widest">Save and share</h2>
      <form className="flex gap-1.5" onSubmit={(e) => { e.preventDefault(); onSave(name); setName(''); }}>
        <input className="lcd h-9 min-w-0 flex-1 px-2 text-sm" aria-label="Design name" placeholder="Design name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} data-testid="input-save-name" />
        <button type="submit" className="keycap flex h-9 items-center gap-1.5 px-3" disabled={!ready} data-testid="button-save"><Save size={14} />Save</button>
      </form>
      <button className="keycap mt-1.5 flex h-9 w-full items-center justify-center gap-1.5" disabled={!ready} onClick={share} data-testid="button-share">
        {copied ? <Copy size={14} /> : <Link2 size={14} />}{copied ? 'Link copied' : 'Copy share link'}
      </button>
      {link && <input readOnly aria-label="Share link" className="lcd mt-1.5 h-8 w-full px-2 text-xs" value={link} onFocus={(e) => e.currentTarget.select()} data-testid="input-share-link" />}
      <h3 className="label-cap mt-3">Saved on this device</h3>
      {saves.length > 0 && <p className="text-xs text-muted-foreground">The pin button adds a design to Quick Start.</p>}
      {saves.length === 0 ? (
        <p className="mt-1 rounded-sm border border-dashed border-border p-3 text-xs text-muted-foreground" data-testid="empty-saves">Nothing saved yet. Name a design above to keep it in this browser.</p>
      ) : (
        <ul className="mt-1 max-h-48 space-y-1 overflow-auto">
          {saves.map((s) => (
            <li key={s.id} className="flex items-center gap-1" data-testid={`row-save-${s.id}`}>
              <button className="keycap h-9 min-w-0 flex-1 px-2 text-left" onClick={() => onLoad(s)} aria-label={`Load ${s.name}`}>
                <span className="block truncate text-foreground">{s.name}</span>
                <span className="block truncate text-[0.6rem] text-muted-foreground">{s.text}</span>
              </button>
              <button className="keycap grid h-9 w-9 place-items-center" aria-pressed={pinned.includes(s.id)} title="Pin to Quick Start" aria-label={`${pinned.includes(s.id) ? 'Unpin' : 'Pin'} ${s.name} ${pinned.includes(s.id) ? 'from' : 'to'} Quick Start`} onClick={() => quick.toggle('pinned', s.id)} data-testid={`button-pin-${s.id}`}><Pin size={14} /></button>
              <button className="keycap grid h-9 w-9 place-items-center" onClick={() => onRemove(s.id)} aria-label={`Remove ${s.name}`}><Trash2 size={14} /></button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function HeadphoneTest({ testing, ear, ready, onStart, onEnd }: { testing: boolean; ear: 'left' | 'right' | null; ready: boolean; onStart: () => void; onEnd: () => void }) {
  return (
    <section className="panel p-3" aria-labelledby="hp-title">
      <h2 id="hp-title" className="font-display mb-2 text-sm font-semibold uppercase tracking-widest">Headphone test</h2>
      <div className="grid grid-cols-2 gap-2" aria-live="polite" data-testid="status-ear">
        {(['left', 'right'] as const).map((s) => (
          <div key={s} className={`lcd grid h-14 place-items-center text-lg font-bold ${ear === s ? 'ear-on' : 'text-muted-foreground'}`}
            style={ear === s ? { color: `hsl(var(--${s}))`, borderColor: `hsl(var(--${s}))` } : undefined}>
            {s === 'left' ? 'LEFT' : 'RIGHT'}
          </div>
        ))}
      </div>
      <p className="mt-1 text-xs text-muted-foreground">{testing ? (ear ? `Sounding in the ${ear} ear.` : 'Starting...') : 'A tone alternates ears every second.'}</p>
      <button className="keycap mt-2 flex h-9 w-full items-center justify-center gap-1.5" disabled={!ready} aria-pressed={testing} onClick={testing ? onEnd : onStart} data-testid="button-headphone-test">
        <Headphones size={14} />{testing ? 'End test' : 'Start L/R test'}
      </button>
    </section>
  );
}

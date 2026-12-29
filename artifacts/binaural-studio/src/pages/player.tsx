import { useEffect, useState } from 'react';
import { Pause, Play, Square } from 'lucide-react';
import { periodAt } from '../../../../packages/presets';
import { liveBeat, mmss, player, usePlayer } from '@/lib/player';
import { Link, navigate } from '@/lib/router';

const SLEEP = [0, 5, 10, 15, 30, 45];

function useWakeLock(on: boolean) {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!on) return;
    let lock: { release: () => Promise<void> } | null = null;
    let cancelled = false;
    const request = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const next = await navigator.wakeLock.request('screen');
        if (cancelled) void next.release(); else { lock = next; setFailed(false); }
      } catch { setFailed(true); }
    };
    void request();
    // The browser drops the lock whenever the page is hidden.
    document.addEventListener('visibilitychange', request);
    return () => { cancelled = true; document.removeEventListener('visibilitychange', request); void lock?.release(); };
  }, [on]);
  return failed;
}

export default function Player() {
  const p = usePlayer();
  const [awake, setAwake] = useState(false);
  const [sleepChoice, setSleepChoice] = useState(0);
  const wakeFailed = useWakeLock(awake && p.status === 'playing');
  const supported = 'wakeLock' in navigator;
  if (!p.session || !p.preset) {
    return (
      <div className="panel mx-auto max-w-md space-y-2 p-4 text-sm">
        <h1 className="font-display font-bold">Nothing is playing</h1>
        <Link to="/" className="text-primary underline">Choose a preset</Link>
      </div>
    );
  }
  const beat = liveBeat(p.tones);
  const playing = p.status === 'playing' || p.status === 'loading';
  const remaining = Math.max(0, p.session.durationSec - p.time);
  return (
    <div className="mx-auto max-w-md space-y-5 text-center" data-testid="screen-player">
      <h1 className="font-display text-xl font-bold">{p.session.name}</h1>
      <div className="panel space-y-2 p-6">
        <p className="label-cap" data-testid="text-period">{p.status === 'ended' ? 'Finished' : periodAt(p.preset, p.session.lengthMin, p.time)}</p>
        <p className="font-mono text-5xl tabular-nums text-primary" data-testid="text-beat">{beat ? beat.hz.toFixed(2) : '--'}<span className="ml-1 text-base">Hz</span></p>
        <p className="font-display uppercase tracking-[0.2em]" data-testid="text-band">{beat?.band ?? ''}</p>
      </div>
      <dl className="grid grid-cols-2 gap-2 font-mono tabular-nums">
        <div className="panel p-3"><dt className="label-cap">Elapsed</dt><dd data-testid="text-elapsed">{mmss(p.time)}</dd></div>
        <div className="panel p-3"><dt className="label-cap">Remaining</dt><dd data-testid="text-remaining">{mmss(remaining)}</dd></div>
      </dl>
      <div className="flex justify-center gap-3">
        <button className="keycap flex h-14 min-w-32 items-center justify-center gap-2 px-5 text-sm" onClick={playing ? player.pause : player.resume} data-testid="button-player-toggle">
          {playing ? <Pause size={18} /> : <Play size={18} />}{playing ? 'Pause' : 'Play'}
        </button>
        <button className="keycap flex h-14 items-center gap-2 px-5 text-sm" onClick={() => { player.stop(5); navigate('/'); }} data-testid="button-fade-stop">
          <Square size={16} />Fade out and stop
        </button>
      </div>
      <div className="panel space-y-3 p-4 text-left">
        <label className="block space-y-1">
          <span className="label-cap">Volume {p.volume}%</span>
          <input type="range" className="range" min={1} max={100} value={p.volume} onChange={(e) => player.setVolume(Number(e.target.value))} aria-label="Session volume" />
        </label>
        <label className="flex items-center justify-between gap-3">
          <span className="text-sm">Sleep timer{p.sleep !== null && <span className="ml-2 font-mono text-xs text-primary" data-testid="text-sleep">{mmss(p.sleep)}</span>}</span>
          <select className="lcd h-12 px-2 text-sm" value={p.sleep === null ? 0 : sleepChoice} onChange={(e) => { const m = Number(e.target.value); setSleepChoice(m); player.setSleep(m * 60); }} data-testid="select-sleep">
            {SLEEP.map((m) => <option key={m} value={m}>{m ? `${m} min` : 'Off'}</option>)}
          </select>
        </label>
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm">Keep screen awake</span>
          <button className="keycap h-12 min-w-16 px-3" role="switch" aria-checked={awake} aria-label="Keep screen awake" disabled={!supported} onClick={() => setAwake(!awake)} data-testid="button-wake">{awake ? 'On' : 'Off'}</button>
        </div>
        {(!supported || wakeFailed) && <p className="text-xs text-muted-foreground">This browser can't keep the screen awake.</p>}
      </div>
      <p className="text-xs text-muted-foreground">Keep the screen on. Playback stops if the phone locks.</p>
    </div>
  );
}

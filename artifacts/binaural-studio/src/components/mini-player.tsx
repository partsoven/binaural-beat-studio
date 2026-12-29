import { Pause, Play, X } from 'lucide-react';
import { liveBeat, mmss, player, usePlayer } from '@/lib/player';
import { Link } from '@/lib/router';

export function MiniPlayer() {
  const p = usePlayer();
  if (!p.session) return null;
  const beat = liveBeat(p.tones);
  const playing = p.status === 'playing' || p.status === 'loading';
  return (
    <div className="flex items-center gap-2 border-t border-primary/40 bg-card px-3 py-1.5" role="region" aria-label="Mini player" data-testid="mini-player">
      <Link to="/player" className="min-w-0 flex-1 py-1 text-left" data-testid="link-player">
        <span className="block truncate text-sm font-semibold">{p.session.name}</span>
        <span className="block font-mono text-xs tabular-nums text-muted-foreground" data-testid="text-mini-status">
          {p.status === 'ended' ? 'Finished' : mmss(p.time)}
          {beat && p.status !== 'ended' ? ` · ${beat.band} ${beat.hz.toFixed(1)} Hz` : ''}
        </span>
      </Link>
      <button className="keycap grid h-12 w-12 place-items-center" onClick={playing ? player.pause : player.resume} aria-label={playing ? 'Pause session' : 'Play session'} data-testid="button-mini-toggle">
        {playing ? <Pause size={18} /> : <Play size={18} />}
      </button>
      <button className="keycap grid h-12 w-12 place-items-center" onClick={() => player.stop()} aria-label="Fade out and close" data-testid="button-mini-close">
        <X size={18} />
      </button>
    </div>
  );
}

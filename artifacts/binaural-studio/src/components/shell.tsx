import type { ReactNode } from 'react';
import { Headphones, House, Info, SlidersHorizontal, Speaker } from 'lucide-react';
import { CreditLine, SOURCE_URL } from '@/components/credit-line';
import { MiniPlayer } from '@/components/mini-player';
import { useIsMobile } from '@/hooks/use-mobile';
import { player, usePlayer } from '@/lib/player';
import { quick, useQuick } from '@/lib/quick-storage';
import { Link, usePath } from '@/lib/router';

const NAV = [
  { to: '/', label: 'Quick Start', Icon: House },
  { to: '/lab', label: 'Beat Lab', Icon: SlidersHorizontal },
  { to: '/credits', label: 'Credits', Icon: Info },
];

function Listening() {
  const { listening } = useQuick();
  const choose = (next: typeof listening) => {
    if (next === listening) return;
    quick.set({ listening: next });
    player.reload();
  };
  return (
    <div role="group" aria-label="Listening on" className="flex shrink-0">
      {([['headphones', 'Headphones', Headphones], ['speaker', 'Speaker', Speaker]] as const).map(([value, label, Icon]) => (
        <button key={value} className="keycap flex h-10 min-w-11 items-center justify-center gap-1.5 px-2 first:rounded-r-none last:rounded-l-none" aria-pressed={listening === value} aria-label={label} title={label} onClick={() => choose(value)} data-testid={`button-listen-${value}`}>
          <Icon size={15} aria-hidden /><span className="hidden lg:inline">{label}</span>
        </button>
      ))}
    </div>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const path = usePath();
  const mobile = useIsMobile();
  const playing = usePlayer().session !== null;
  const links = (className: (active: boolean) => string, icons: boolean) => NAV.map(({ to, label, Icon }) => (
    <Link key={to} to={to} aria-current={path === to ? 'page' : undefined} className={className(path === to)} data-testid={`link-nav-${label.toLowerCase().replace(' ', '-')}`}>
      {icons && <Icon size={18} aria-hidden />}{label}
    </Link>
  ));
  return (
    <div className="flex min-h-[100dvh] flex-col">
      <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-3 py-2 max-md:h-14 sm:px-5">
          <Link to="/" className="flex items-center gap-2" data-testid="link-home">
            <svg width="30" height="20" viewBox="0 0 30 20" aria-hidden>
              <circle cx="10" cy="10" r="8" fill="hsl(14 88% 62% / .85)" />
              <circle cx="20" cy="10" r="8" fill="hsl(186 70% 55% / .85)" style={{ mixBlendMode: 'screen' }} />
            </svg>
            <span className="font-display text-sm font-bold uppercase tracking-[0.18em]">Binaural Beat Studio</span>
          </Link>
          <div className="flex shrink-0 items-center gap-3">
            <Listening />
            {!mobile && <nav aria-label="Main" className="flex gap-1">{links((active) => `keycap px-3 py-1.5 ${active ? '!border-primary text-primary' : ''}`, false)}</nav>}
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-3 py-4 pb-12 sm:px-5">{children}</main>
      <footer className={`border-t border-border bg-card/60 ${mobile ? (playing ? 'pb-40' : 'pb-28') : playing ? 'pb-24' : 'pb-8'}`} data-testid="footer">
        <div className="mx-auto max-w-6xl space-y-1 px-3 py-4 text-xs text-muted-foreground sm:px-5">
          <CreditLine />
          <p className="flex flex-wrap gap-x-4">
            <strong className="font-semibold text-foreground" data-testid="text-not-medical">Not medical advice.</strong>
            {SOURCE_URL && <a className="underline underline-offset-2 hover:text-primary" href={SOURCE_URL} target="_blank" rel="noreferrer" data-testid="link-source">Source</a>}
            <Link to="/credits" className="underline underline-offset-2 hover:text-primary">Licences</Link>
          </p>
        </div>
      </footer>
      <div className="fixed bottom-0 left-0 right-0 z-40" data-testid="bottom-bar">
        <MiniPlayer />
        <div className="border-t border-border bg-background/95 px-3 py-1 text-center text-xs text-muted-foreground">
          Not medical advice. Keep the volume low. Screen-on playback only.
        </div>
        {mobile && (
          <nav aria-label="Main" className="grid grid-cols-3 border-t border-border bg-background">
            {links((active) => `flex h-14 flex-col items-center justify-center gap-0.5 text-[0.65rem] ${active ? 'text-primary' : 'text-muted-foreground'}`, true)}
          </nav>
        )}
      </div>
    </div>
  );
}

import type { ReactNode } from 'react';
import { CreditLine, SOURCE_URL } from '@/components/credit-line';

export function Shell({ children }: { children: ReactNode }) {
  const loc = window.location.pathname;
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const nav = [{ href: '/', label: 'Beat Lab' }, { href: '/credits', label: 'Credits' }];
  return (
    <div className="flex min-h-[100dvh] flex-col">
      <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-3 py-2 max-md:h-14 sm:px-5">
          <a href={`${base}/`} className="flex items-center gap-2" data-testid="link-home">
            <svg width="30" height="20" viewBox="0 0 30 20" aria-hidden>
              <circle cx="10" cy="10" r="8" fill="hsl(14 88% 62% / .85)" />
              <circle cx="20" cy="10" r="8" fill="hsl(186 70% 55% / .85)" style={{ mixBlendMode: 'screen' }} />
            </svg>
            <span className="font-display text-sm font-bold uppercase tracking-[0.18em]">Binaural Beat Studio</span>
          </a>
          <nav aria-label="Main" className="flex shrink-0 gap-1">
            {nav.map((n) => (
              <a key={n.href} href={`${base}${n.href}`} aria-current={loc === n.href ? 'page' : undefined}
                className={`keycap px-3 py-1.5 ${loc === n.href ? '!border-primary text-primary' : ''}`} data-testid={`link-nav-${n.label.toLowerCase().replace(' ', '-')}`}>
                {n.label}
              </a>
            ))}
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-3 py-4 pb-12 sm:px-5">{children}</main>
      <div className="fixed bottom-0 left-0 right-0 z-40 border-t border-border bg-background/95 px-3 py-1 text-center text-xs text-muted-foreground">
        Not medical advice. Keep the volume low. Screen-on playback only.
      </div>
      <footer className="border-t border-border bg-card/60 pb-8" data-testid="footer">
        <div className="mx-auto max-w-6xl space-y-1 px-3 py-4 text-xs text-muted-foreground sm:px-5">
          <CreditLine />
          <p className="flex flex-wrap gap-x-4">
            <strong className="font-semibold text-foreground" data-testid="text-not-medical">Not medical advice.</strong>
            {SOURCE_URL && <a className="underline underline-offset-2 hover:text-primary" href={SOURCE_URL} target="_blank" rel="noreferrer" data-testid="link-source">Source</a>}
            <a href={`${base}/credits`} className="underline underline-offset-2 hover:text-primary">Licences</a>
          </p>
        </div>
      </footer>
    </div>
  );
}

import { useSyncExternalStore, type AnchorHTMLAttributes, type MouseEvent } from 'react';

// Client-side navigation, so playback carries on between screens.
const base = import.meta.env.BASE_URL.replace(/\/$/, '');
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  window.addEventListener('popstate', fn);
  return () => { listeners.delete(fn); window.removeEventListener('popstate', fn); };
};
const current = () => window.location.pathname.slice(base.length) || '/';
export const href = (to: string) => base + to;
export const usePath = () => useSyncExternalStore(subscribe, current);

export function navigate(to: string) {
  window.history.pushState(null, '', href(to));
  window.scrollTo(0, 0);
  listeners.forEach((fn) => fn());
}

/** Old Beat Lab share links pointed at "/"; send them to /lab before rendering. */
export function redirectOldShareLinks() {
  const { pathname, search, hash } = window.location;
  if (current() === '/' && (/[#&]d=/.test(hash) || /[?&]t=/.test(search))) {
    window.history.replaceState(null, '', pathname.replace(/\/?$/, '/') + 'lab' + search + hash);
  }
}

export function Link({ to, onClick, ...props }: { to: string } & AnchorHTMLAttributes<HTMLAnchorElement>) {
  const click = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    navigate(to);
  };
  return <a {...props} href={href(to)} onClick={click} />;
}

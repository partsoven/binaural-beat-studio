const A = 'underline decoration-primary/50 underline-offset-2 hover:text-primary';
export function CreditLine() {
  return (
    <p data-testid="text-credits">
      Sound engine: sbagenxlib from <a className={A} href="https://github.com/lm7137/SBaGenX" target="_blank" rel="noreferrer">SBaGenX</a> by Lech Madrzyk, based on <a className={A} href="https://github.com/ruanklein/sbagen-plus" target="_blank" rel="noreferrer">SBaGen+</a> by Ruan Klein and <a className={A} href="https://uazu.net/sbagen/" target="_blank" rel="noreferrer">SBaGen</a> by Jim Peters. GPL v2.
    </p>
  );
}
export const SOURCE_URL = (import.meta.env.VITE_SOURCE_URL as string | undefined) || '';

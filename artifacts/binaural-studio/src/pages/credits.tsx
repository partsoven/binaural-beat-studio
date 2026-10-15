import { CreditLine, SOURCE_URL } from '@/components/credit-line';
import { engine } from '@/lib/engine';
import { useEngineStatus } from '@/hooks/use-engine-status';

const A = 'underline decoration-primary/50 underline-offset-2 hover:text-primary';

export default function Credits() {
  const { status, error, retry } = useEngineStatus();
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="font-display text-base font-bold uppercase tracking-[0.2em]">Credits</h1>
      <section className="panel space-y-3 p-4 text-sm leading-relaxed"><CreditLine /></section>
      <section className="panel p-4" aria-labelledby="eng-title">
        <h2 id="eng-title" className="label-cap mb-2">Engine</h2>
        {status === 'ready' ? (
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 font-mono text-sm">
            <dt className="text-muted-foreground">sbagenxlib version</dt><dd className="text-primary" data-testid="text-engine-version">{engine.version}</dd>
            <dt className="text-muted-foreground">API version</dt><dd className="text-primary" data-testid="text-engine-api">{engine.apiVersion}</dd>
            <dt className="text-muted-foreground">Sample rate</dt><dd data-testid="text-engine-rate">{engine.sampleRate ? `${engine.sampleRate} Hz` : 'set on first Play'}</dd>
          </dl>
        ) : status === 'loading' ? (
          <p role="status" className="font-mono text-sm text-muted-foreground">Initializing engine...</p>
        ) : (
          <p role="alert" className="text-sm text-destructive">Engine failed: {error} <button className="keycap ml-2 h-7 px-2" onClick={retry}>Retry</button></p>
        )}
      </section>
      <section className="panel p-4" aria-labelledby="lic-title">
        <h2 id="lic-title" className="label-cap mb-2">Licence</h2>
        <p className="mb-2 text-sm">Binaural Beat Studio is free software under the GNU General Public License, version 2 only.</p>
        <ul className="space-y-1 text-sm">
          <li><a className={A} href="/legal/LICENSE" data-testid="link-license">LICENSE</a></li>
          <li><a className={A} href="/legal/COPYING.txt" data-testid="link-copying">COPYING.txt</a></li>
          <li><a className={A} href="/legal/NOTICE.txt" data-testid="link-notice">NOTICE.txt</a></li>
          <li><a className={A} href="/legal/licenses/" data-testid="link-licenses">licenses/</a></li>
          {SOURCE_URL && <li><a className={A} href={SOURCE_URL} target="_blank" rel="noreferrer" data-testid="link-source-credits">Source</a></li>}
        </ul>
      </section>
      <p className="text-sm font-semibold">Not medical advice.</p>
    </div>
  );
}

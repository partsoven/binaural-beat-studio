import { useCallback, useEffect, useState } from 'react';
import { initEngine, errMsg } from '@/lib/engine';

export function useEngineStatus() {
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    setStatus('loading');
    initEngine().then(
      () => live && setStatus('ready'),
      (e) => { if (live) { setError(errMsg(e)); setStatus('error'); } },
    );
    return () => { live = false; };
  }, [attempt]);
  const retry = useCallback(() => setAttempt((a) => a + 1), []);
  return { status, error, retry };
}

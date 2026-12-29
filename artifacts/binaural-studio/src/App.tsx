import { type ReactNode } from 'react';
import { ErrorBoundary } from '@/components/error-boundary';
import { Shell } from '@/components/shell';
import BeatLab from '@/pages/beat-lab';
import Credits from '@/pages/credits';
import NotFound from '@/pages/not-found';
import Player from '@/pages/player';
import QuickStart from '@/pages/quick-start';
import { redirectOldShareLinks, usePath } from '@/lib/router';

redirectOldShareLinks();

const PAGES: Record<string, [string, () => ReactNode]> = {
  '/': ['Quick Start', QuickStart],
  '/lab': ['Beat Lab', BeatLab],
  '/player': ['Player', Player],
  '/credits': ['Credits', Credits],
};

function App() {
  const path = usePath();
  const [title, Page] = PAGES[path] ?? ['Not found', NotFound];
  document.title = `${title} · Binaural Beat Studio`;
  return (
    <Shell>
      <ErrorBoundary resetKey={path}><Page /></ErrorBoundary>
    </Shell>
  );
}

export default App;

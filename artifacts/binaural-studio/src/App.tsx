import { type ReactNode } from 'react';
import { ErrorBoundary } from '@/components/error-boundary';
import { Shell } from '@/components/shell';
import BeatLab from '@/pages/beat-lab';
import Credits from '@/pages/credits';
import NotFound from '@/pages/not-found';

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const location = window.location.pathname;
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function App() {
  const location = window.location.pathname.replace(import.meta.env.BASE_URL.replace(/\/$/, ''), '') || '/';
  document.title = location === '/credits' ? 'Credits · Binaural Beat Studio' : 'Beat Lab · Binaural Beat Studio';
  return (
        <Shell>
          <RoutedErrorBoundary>
            {location === '/' ? <BeatLab /> : location === '/credits' ? <Credits /> : <NotFound />}
          </RoutedErrorBoundary>
        </Shell>
  );
}

export default App;

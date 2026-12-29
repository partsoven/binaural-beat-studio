import path from 'path';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

import runtimeErrorOverlay from '@replit/vite-plugin-runtime-error-modal';
import fs from 'node:fs';
// @ts-expect-error Node-only build audit module.
import { checkLicense, bundledPackage } from '../../scripts/client-license.mjs';
// @ts-expect-error Node-only build module.
import { sourceCommit, SOURCE_REPOSITORY } from '../../scripts/source-commit.mjs';
// @ts-expect-error Node-only build module.
import { writeServiceWorker } from '../../scripts/service-worker.mjs';

const rawPort = process.env.PORT || '19193';

if (!rawPort) {
  throw new Error(
    'PORT environment variable is required but was not provided.',
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

const basePath = process.env.BASE_PATH || '/';

const buildSha: string = sourceCommit();
const sourceUrl = `${SOURCE_REPOSITORY}/tree/${buildSha}`;
const outDir = path.resolve(import.meta.dirname, 'dist/public');

if (!basePath) {
  throw new Error(
    'BASE_PATH environment variable is required but was not provided.',
  );
}

export default defineConfig({
  base: basePath,
  define: {
    'import.meta.env.VITE_BUILD_SHA': JSON.stringify(buildSha),
    'import.meta.env.VITE_SOURCE_URL': JSON.stringify(sourceUrl),
  },
  plugins: [
    react(),
    tailwindcss(),
    runtimeErrorOverlay(),
    {
      name: 'studio-pwa',
      apply: 'build' as const,
      async buildStart() {
        try {
          const res = await fetch(`${SOURCE_REPOSITORY}/commit/${buildSha}`, { method: 'HEAD', signal: AbortSignal.timeout(5000) });
          if (res.status === 404) console.warn(`\nSOURCE WARNING: commit ${buildSha} is not public at ${SOURCE_REPOSITORY}. Push it before publishing (GPL).\n`);
        } catch { /* offline build */ }
      },
      closeBundle() { writeServiceWorker(outDir, basePath); },
    },
    {
      name: 'studio-client-license-audit',
      generateBundle(_options, bundle) {
        const packages = new Map<string, {name: string; version: string; license: string}>();
        for (const output of Object.values(bundle)) {
          if (output.type !== 'chunk') continue;
          for (const id of Object.keys(output.modules)) {
            const pkg = bundledPackage(id, fs);
            if (pkg) { checkLicense(pkg); packages.set(`${pkg.name}@${pkg.version}`, pkg); }
          }
        }
        const report = [...packages.values()].sort((a,b) => a.name.localeCompare(b.name));
        this.emitFile({type:'asset',fileName:'client-licenses.json',source:JSON.stringify(report,null,2)});
      },
    },
    ...(process.env.NODE_ENV !== 'production' &&
    process.env.REPL_ID !== undefined
      ? [
          await import('@replit/vite-plugin-cartographer').then((m) =>
            m.cartographer({
              root: path.resolve(import.meta.dirname, '..'),
            }),
          ),
          await import('@replit/vite-plugin-dev-banner').then((m) =>
            m.devBanner(),
          ),
        ]
      : []),
  ],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, 'src'),
      '@assets': path.resolve(
        import.meta.dirname,
        '..',
        '..',
        'attached_assets',
      ),
    },
    dedupe: ['react', 'react-dom'],
  },
  root: path.resolve(import.meta.dirname),
  build: {
    outDir,
    emptyOutDir: true,
  },
  server: {
    port,
    strictPort: true,
    host: '0.0.0.0',
    allowedHosts: true,
    fs: {
      strict: true,
    },
  },
  preview: {
    port,
    host: '0.0.0.0',
    allowedHosts: true,
  },
});

import {defineConfig} from '@playwright/test';
export default defineConfig({
  testDir:'./tests',
  timeout:180_000,
  expect:{timeout:10_000},
  workers:1,
  use:{baseURL:process.env.TEST_BASE_URL || 'http://127.0.0.1:19193',headless:true,
    // Replit provides its own Chromium; elsewhere Playwright's bundled one is used.
    launchOptions:{executablePath:process.env.REPLIT_PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined}},
  outputDir:'generated-artifacts/browser-results',
  reporter:[['list'],['html',{outputFolder:'generated-artifacts/browser-report',open:'never'}]],
  webServer:process.env.TEST_BASE_URL?undefined:{
    command:'pnpm --filter @workspace/binaural-studio serve',
    url:'http://127.0.0.1:19193',reuseExistingServer:false,
  },
});

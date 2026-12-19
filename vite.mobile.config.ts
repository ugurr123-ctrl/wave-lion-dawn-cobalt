import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// The dedicated CI branch may build against Google's demo inventory only.
const admobDeviceQa = process.env.CM_BRANCH === 'qa/floria-ios-admob-demo'
  || process.env.CM_BRANCH === 'qa/floria-ios-admob-demo-19'
  || (process.env.CM_BRANCH === 'fix/floria-ad-startup-recovery'
    && process.env.CM_WORKFLOW_ID === 'floria-ios-ad-recovery');

// Only the explicitly selected iOS distribution workflow can emit live requests.
const iosLive = process.env.CM_BRANCH === 'prep/floria-ios-live-ads'
  && process.env.CM_WORKFLOW_ID === 'floria-ios'
  || (process.env.CM_BRANCH === 'prep/floria-live-ads-recovery-22'
    && process.env.CM_WORKFLOW_ID === 'floria-ios-live-recovery')
  || (process.env.CM_BRANCH === 'release/floria-1.2.1-app-store'
    && process.env.CM_WORKFLOW_ID === 'floria-ios-live-app-store');

export default defineConfig({
  define: (admobDeviceQa || iosLive) ? {
    'import.meta.env.VITE_FLORIA_ADS_ENABLED': JSON.stringify('true'),
    'import.meta.env.VITE_FLORIA_ADS_TEST_MODE': JSON.stringify(admobDeviceQa ? 'true' : 'false'),
  } : undefined,
  root: 'mobile',
  publicDir: resolve('public'),
  plugins: [tailwindcss(), react()],
  build: { outDir: resolve('mobile-www'), emptyOutDir: true },
});

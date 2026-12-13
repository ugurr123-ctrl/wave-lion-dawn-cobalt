import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// The dedicated CI branch may build against Google's demo inventory only.
const admobDeviceQa = process.env.CM_BRANCH === 'qa/floria-ios-admob-demo'
  || process.env.CM_BRANCH === 'qa/floria-ios-admob-demo-19';

export default defineConfig({
  define: admobDeviceQa ? {
    'import.meta.env.VITE_FLORIA_ADS_ENABLED': JSON.stringify('true'),
    'import.meta.env.VITE_FLORIA_ADS_TEST_MODE': JSON.stringify('true'),
  } : undefined,
  root: 'mobile',
  publicDir: resolve('public'),
  plugins: [tailwindcss(), react()],
  build: { outDir: resolve('mobile-www'), emptyOutDir: true },
});

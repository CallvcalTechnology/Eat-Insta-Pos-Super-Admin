// From pos-business ee9e134; keep in step.
import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

// No @vitejs/plugin-react here on purpose: it only adds Fast Refresh, which
// tests never use, and its latest release requires a different major of Vite
// than Vitest bundles. esbuild compiles JSX directly instead — the app's own
// tsconfig says `jsx: preserve` for Next, so the automatic runtime is set here.
export default defineConfig({
  esbuild: { jsx: 'automatic', jsxImportSource: 'react' },
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'test/**/*.test.{ts,tsx}'],
    restoreMocks: true,
    clearMocks: true,
  },
});

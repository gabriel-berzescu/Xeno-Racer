import { defineConfig } from 'vitest/config';

// forceRerunTriggers: what `vitest --changed` (the build server runs it: .github/workflows/pages.yml) takes to mean "anything may have
// changed", so that every test runs: the installed packages and the configs. package.json is not one of them, as it is by default: what it
// installs is in the lock file, and its other fields (the version the title screen prints, the description) reach the tests that import
// it as any other module does.
export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts', 'src/**/*.test.ts'],
    environment: 'node',
    testTimeout: 120000,
    hookTimeout: 120000,
    forceRerunTriggers: ['**/package-lock.json/**', '**/vitest.config.*/**', '**/vite.config.*/**', '**/tsconfig.json/**'],
  },
});

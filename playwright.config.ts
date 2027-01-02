import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'tests/e2e', timeout: 60000, fullyParallel: true, workers: 5, reporter: 'list', outputDir: 'test-reports/tmp/e2e',
  use: { actionTimeout: 12000, baseURL: 'http://localhost:4311', viewport: { width: 1366, height: 768 } },
  // Speed is measured alone, after everything else.
  projects: [{ name: 'app', testIgnore: /perf/ }, { name: 'speed', testMatch: /perf/, dependencies: ['app'] }],
  webServer: { command: 'node server/index.mjs', env: { PORT: '4311' }, url: 'http://localhost:4311/api/status', reuseExistingServer: false },
})

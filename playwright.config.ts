import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;

// The tests run against an isolated environment (embedded Postgres, in-memory Redis, fake CDN),
// see tests/support/server.ts. One worker keeps resource usage low
export default defineConfig({
	testDir: 'tests/e2e',
	fullyParallel: false,
	workers: 1,
	retries: 0,
	timeout: 120_000,
	expect: { timeout: 20_000 },
	reporter: process.env.CI ? 'github' : 'list',
	use: {
		baseURL: `http://127.0.0.1:${PORT}`,
		trace: 'retain-on-failure',
		...devices['Desktop Chrome'],
		viewport: { width: 1400, height: 900 },
		// The test server runs on plain http, see tests/support/server.ts
		extraHTTPHeaders: { 'x-forwarded-proto': 'http' }
	},
	webServer: {
		command: 'bun run build && bun tests/support/server.ts',
		url: `http://127.0.0.1:${PORT}/auth`,
		reuseExistingServer: !process.env.CI,
		timeout: 180_000,
		stdout: 'ignore',
		stderr: 'pipe'
	}
});

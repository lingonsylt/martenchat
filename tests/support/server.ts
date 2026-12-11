/**
 * Starts an isolated environment for the end-to-end tests and serves the built app:
 * - a throwaway embedded Postgres (tuned to use little memory), with the schema created from the contract
 * - an in-memory Redis stand-in (mini-redis.ts)
 * - the production build (`bun run build` must have run), with a fake CDN configuration.
 *   CDN requests are intercepted in the browser by the tests (see fixtures.ts)
 *
 * Run: bun tests/support/server.ts   (Playwright starts it through its webServer option)
 */
import EmbeddedPostgres from 'embedded-postgres';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(import.meta.dir, '../..');
const dataDir = path.join(root, 'tests/.tmp/postgres');
const pidFile = path.join(root, 'tests/.tmp/server.pid');

export const APP_PORT = Number(process.env.TEST_APP_PORT ?? 4173);
const PG_PORT = Number(process.env.TEST_PG_PORT ?? 54329);
const REDIS_PORT = Number(process.env.TEST_REDIS_PORT ?? 6390);

const children: ReturnType<typeof Bun.spawn>[] = [];
let postgres: EmbeddedPostgres | null = null;

const shutdown = async () => {
	for (const child of children) child.kill();
	// The app may wait for open connections, so force it after a moment
	await Promise.race([Promise.all(children.map((child) => child.exited)), Bun.sleep(3000)]);
	for (const child of children) if (child.exitCode === null) child.kill("SIGKILL");
	await postgres?.stop().catch(() => {});
	await rm(pidFile, { force: true });
	process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

await rm(dataDir, { recursive: true, force: true });
await mkdir(path.dirname(pidFile), { recursive: true });
await writeFile(pidFile, String(process.pid));

postgres = new EmbeddedPostgres({
	databaseDir: dataDir,
	user: 'postgres',
	password: 'postgres',
	port: PG_PORT,
	persistent: false,
	postgresFlags: ['-c', 'shared_buffers=16MB', '-c', 'max_connections=30', '-c', 'fsync=off'],
	onLog: () => {}
});
await postgres.initialise();
await postgres.start();
await postgres.createDatabase('martenchat_test');

const POSTGRES_URL = `postgresql://postgres:postgres@127.0.0.1:${PG_PORT}/martenchat_test`;

const init = Bun.spawnSync([process.execPath, 'x', 'prisma', 'db', 'init', '--db', POSTGRES_URL, '--yes'], {
	cwd: root,
	env: { ...process.env, POSTGRES_URL },
	stdout: 'pipe',
	stderr: 'pipe'
});
if (init.exitCode !== 0) {
	console.error(init.stdout.toString(), init.stderr.toString());
	await shutdown();
}

children.push(
	Bun.spawn([process.execPath, path.join(root, 'tests/support/mini-redis.ts')], {
		env: { ...process.env, MINI_REDIS_PORT: String(REDIS_PORT) },
		stdout: 'ignore',
		stderr: 'inherit'
	})
);

children.push(
	Bun.spawn([process.execPath, path.join(root, 'build/index.js')], {
		cwd: root,
		env: {
			...process.env,
			NODE_ENV: 'production',
			PORT: String(APP_PORT),
			HOST: '127.0.0.1',
			// The adapter assumes https unless told otherwise. Playwright sends this header (see
			// playwright.config.ts), which makes remote functions pass the same-origin check
			PROTOCOL_HEADER: 'x-forwarded-proto',
			POSTGRES_URL,
			REDIS_URL: `redis://127.0.0.1:${REDIS_PORT}`,
			CLOUDINARY_CLOUD_NAME: 'test-cloud',
			CLOUDINARY_API_KEY: 'test-key',
			CLOUDINARY_API_SECRET: 'test-secret',
			// Keeps the server from calling the real CDN to delete files
			CDN_DELETE_DISABLED: '1'
		},
		stdout: 'inherit',
		stderr: 'inherit'
	})
);

// Children too, so stop-server.sh can stop them even if this process cannot
await writeFile(pidFile, [process.pid, ...children.map((child) => child.pid)].join("\n"));
console.log(`test environment ready on http://127.0.0.1:${APP_PORT}`);

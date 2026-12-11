#!/usr/bin/env bun
/**
 * strip-format-noise
 *
 * Removes formatting-only noise introduced by `bun run format` (prettier --write .)
 * by restoring affected files from a pre-format snapshot.
 *
 * A file is restored ONLY IF re-running prettier on the original pre-format
 * version reproduces the current bytes exactly (i.e. the only changes vs the
 * original are formatting). Anything that isn't purely formatting is left
 * untouched and reported. No semantic work is discarded, no hunks are hidden.
 *
 * Excluded: .git, .vscode, generated (.svelte-kit/build/node_modules/...),
 * and anything not present in the base snapshot.
 *
 * Usage:
 *   bun scripts/strip-format-noise.ts [baseTree] [snapRepo]
 *
 * Defaults target the OpenCode shadow snapshot taken before `prettier --write`.
 */
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import * as prettier from 'prettier';

const REPO = resolve(process.cwd());
const HOME = process.env.USERPROFILE ?? process.env.HOME ?? '';

const baseTree = process.argv[2] ?? 'c51027c0449cf6b35f8e768c94351b1d2de64f45';
const snapRepo =
	process.argv[3] ??
	join(
		HOME,
		'.local/share/opencode/snapshot/452d2573b0d629ab60dff4fc004b39b6a2faa689/1b439c11786beab335620287ccad9d3cd5a02bb2'
	);

function git(args: string[], cwd: string, gitDir?: string): string {
	const full = gitDir ? ['-C', gitDir, ...args] : ['-C', cwd, ...args];
	const r = spawnSync('git', full, { encoding: 'utf8', maxBuffer: 1 << 28 });
	if (r.status !== 0) {
		throw new Error(`git ${args.join(' ')} failed:\n${r.stderr}`);
	}
	return r.stdout;
}

// ---- safety exclusions -------------------------------------------------
const EXCLUDED_PREFIXES = [
	'.git/',
	'.vscode/',
	'.svelte-kit/',
	'build/',
	'node_modules/',
	'.output/',
	'dist/'
];
const EXCLUDED_EXACT = new Set(['.git', '.vscode']);
function isExcluded(path: string): boolean {
	if (EXCLUDED_EXACT.has(path)) return true;
	return EXCLUDED_PREFIXES.some((p) => path === p.slice(0, -1) || path.startsWith(p));
}

// ---- prettier ----------------------------------------------------------
let configPromise: Promise<prettier.Options | null> | null = null;
function prettierConfig(): Promise<prettier.Options | null> {
	if (!configPromise) configPromise = prettier.resolveConfig(REPO).catch(() => null);
	return configPromise;
}
async function format(text: string, filepath: string): Promise<string | null> {
	try {
		const cfg = await prettierConfig();
		return await prettier.format(text, { ...(cfg ?? {}), filepath });
	} catch {
		return null; // not prettier-parseable
	}
}

// ---- line endings ------------------------------------------------------
// Snapshot blobs are stored LF. Match the working tree convention so we don't
// introduce "modified but zero lines changed" noise (core.autocrlf=true on
// Windows converts LF -> CRLF on checkout).
let autocrlf: string | null = null;
function applyWorkingEol(buf: Buffer): Buffer {
	if (autocrlf === null) {
		try {
			autocrlf = git(['config', 'core.autocrlf'], REPO).trim().toLowerCase();
		} catch {
			autocrlf = '';
		}
	}
	if (autocrlf !== 'true') return buf; // 'input' / 'false' / unset: leave LF
	const text = buf.toString('utf8').replace(/\r\n/g, '\n');
	return Buffer.from(text.replace(/\n/g, '\r\n'), 'utf8');
}

// ---- snapshot access ---------------------------------------------------
function baseFileList(): string[] {
	const out = git(['ls-tree', '-r', '--name-only', '-z', baseTree], REPO, snapRepo);
	return out.split('\0').filter(Boolean);
}
function baseBlob(path: string): Buffer | null {
	const r = spawnSync('git', ['-C', snapRepo, 'cat-file', 'blob', `${baseTree}:${path}`], {
		maxBuffer: 1 << 28
	});
	if (r.status !== 0) return null;
	return r.stdout;
}

// ---- main --------------------------------------------------------------
const baseFiles = baseFileList();

const restored: string[] = [];
const semanticKept: string[] = [];
const unparseableSkipped: string[] = [];
const alreadySame: string[] = [];

for (const path of baseFiles) {
	if (isExcluded(path)) continue;

	const abs = join(REPO, path);
	if (!existsSync(abs)) continue; // file deleted in working tree; not our noise

	const original = baseBlob(path);
	if (original === null) continue;
	const current = readFileSync(abs);

	if (original.equals(current)) {
		alreadySame.push(path);
		continue;
	}

	const originalStr = original.toString('utf8');
	const currentStr = current.toString('utf8');

	// Is `current` exactly prettier applied to `original`?  (formatting-only change)
	const formattedOriginal = await format(originalStr, abs);
	const reformattedCurrent = await format(currentStr, abs);

	let formattingOnly: boolean;
	if (formattedOriginal === null) {
		// prettier can't parse this type: only treat as formatting-only if the
		// bytes differ solely in CR/LF or trailing whitespace.
		const norm = (s: string) =>
			s
				.replace(/\r\n/g, '\n')
				.replace(/[ \t]+\n/g, '\n')
				.replace(/\n+$/, '\n');
		formattingOnly = norm(originalStr) === norm(currentStr);
		if (!formattingOnly) unparseableSkipped.push(path);
	} else {
		formattingOnly = formattedOriginal === currentStr || formattedOriginal === reformattedCurrent;
	}

	if (formattingOnly) {
		writeFileSync(abs, applyWorkingEol(original));
		restored.push(path);
	} else {
		semanticKept.push(path);
	}
}

// Untracked-not-in-base files we created purely as noise can't exist; nothing to do.

function section(title: string, items: string[]) {
	console.log(`\n# ${title} (${items.length})`);
	for (const i of items) console.log(`  ${i}`);
}

section('restored original formatting (noise removed)', restored);
section('kept: contains semantic change, NOT touched', semanticKept);
section('unparseable + not purely formatting, NOT touched', unparseableSkipped);
section('already identical to snapshot', alreadySame);
console.log(`\nbase snapshot tree: ${baseTree}`);
console.log(`snap repo: ${snapRepo}`);

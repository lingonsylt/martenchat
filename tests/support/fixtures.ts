import { test as base, expect, type Browser, type BrowserContext, type Page } from '@playwright/test';

// Fake CDN: uploads to Cloudinary are intercepted in the browser and kept in memory, downloads are
// served from there. Shared between all contexts of a test, like a real CDN
export class FakeCdn {
	readonly files = new Map<string, Buffer>();

	async attach(context: BrowserContext) {
		await context.route('https://api.cloudinary.com/**', async (route) => {
			const request = route.request();
			const contentType = (await request.allHeaders())['content-type'] ?? '';
			const body = request.postDataBuffer();
			const parts = body ? parseMultipart(body, contentType) : new Map<string, Buffer>();
			const publicId = parts.get('public_id')?.toString();
			const file = parts.get('file');
			if (!publicId || !file) {
				await route.fulfill({ status: 400, body: 'bad upload', headers: { 'access-control-allow-origin': '*' } });
				return;
			}
			this.files.set(publicId, file);
			await route.fulfill({
				status: 200,
				contentType: 'application/json',
				headers: { 'access-control-allow-origin': '*' },
				body: JSON.stringify({ public_id: publicId, bytes: file.length })
			});
		});

		await context.route('https://res.cloudinary.com/test-cloud/raw/upload/**', async (route) => {
			const publicId = new URL(route.request().url()).pathname.replace('/test-cloud/raw/upload/', '');
			const file = this.files.get(publicId);
			await route.fulfill(
				file
					? { status: 200, body: file, headers: { 'access-control-allow-origin': '*' } }
					: { status: 404, body: 'not found', headers: { 'access-control-allow-origin': '*' } }
			);
		});
	}
}

const parseMultipart = (body: Buffer, contentType: string) => {
	const parts = new Map<string, Buffer>();
	const boundary = /boundary=(?:"([^"]+)"|([^;]+))/.exec(contentType);
	if (!boundary) return parts;
	const delimiter = Buffer.from(`--${boundary[1] ?? boundary[2]}`);

	let start = body.indexOf(delimiter);
	while (start !== -1) {
		const next = body.indexOf(delimiter, start + delimiter.length);
		if (next === -1) break;
		const part = body.subarray(start + delimiter.length + 2, next - 2); // skip CRLFs
		const headerEnd = part.indexOf('\r\n\r\n');
		if (headerEnd !== -1) {
			const headers = part.subarray(0, headerEnd).toString();
			const name = /name="([^"]+)"/.exec(headers)?.[1];
			if (name) parts.set(name, Buffer.from(part.subarray(headerEnd + 4)));
		}
		start = next;
	}
	return parts;
};

export interface User {
	name: string;
	passphrase: string;
	accountNumber: string;
}

let userCounter = 0;
export const uniqueName = (prefix: string) => `${prefix}${++userCounter}${Date.now() % 10000}`.slice(0, 30);

export const register = async (page: Page, name = uniqueName('user'), passphrase = 'correct horse battery'): Promise<User> => {
	await page.goto('/auth');
	await page.getByRole('tab', { name: 'Create account' }).click();
	await page.getByLabel('Name').fill(name);
	await page.getByLabel('Passphrase', { exact: true }).fill(passphrase);
	await page.getByLabel('Repeat passphrase').fill(passphrase);
	await page.getByRole('button', { name: 'Create account' }).click();
	await expect(page).toHaveURL(/\/account$/);
	const accountNumber = (await page.getByTestId('account-number').textContent())!.trim();
	expect(accountNumber).toMatch(/^\d{16}$/);
	return { name, passphrase, accountNumber };
};

export const login = async (page: Page, user: User, accountNumber = user.accountNumber) => {
	await page.goto('/auth');
	await page.getByLabel('Account number').fill(accountNumber);
	await page.getByLabel('Passphrase').fill(user.passphrase);
	await page.getByRole('button', { name: 'Enter mårten' }).click();
	await expect(page).toHaveURL(/127\.0\.0\.1:\d+\/$/);
};

/** Opens the menu behind the + in the room rail, with "Create room" and "Join room" */
export const openRoomMenu = async (page: Page) => {
	await page.getByRole('button', { name: 'Create or join a room' }).click();
};

export const createRoom = async (page: Page, roomName = uniqueName('room')) => {
	await openRoomMenu(page);
	await page.getByRole('menuitem', { name: 'Create room' }).click();
	const dialog = page.getByRole('dialog');
	await dialog.getByLabel('Room name').fill(roomName);
	await dialog.getByRole('button', { name: 'Create' }).click();
	await expect(dialog).toBeHidden();
	await expect(page.getByTestId('room-name')).toHaveText(roomName);
	return roomName;
};

export const createTopic = async (page: Page, topicName = uniqueName('topic')) => {
	await page.getByRole('button', { name: 'Create topic' }).click();
	const dialog = page.getByRole('dialog');
	await dialog.getByLabel('Name').fill(topicName);
	await dialog.getByRole('button', { name: 'Create' }).click();
	await expect(dialog).toBeHidden();
	await expect(page.getByTestId('topic-name')).toHaveText(topicName);
	return topicName;
};

export const sendMessage = async (page: Page, text: string) => {
	await page.getByPlaceholder('Send an encrypted message').fill(text);
	await page.getByRole('button', { name: 'Send' }).click();
	await expect(page.getByTestId('message-content').filter({ hasText: text })).toBeVisible();
};

export const expectErrorToast = async (page: Page, message: string | RegExp) => {
	await expect(page.getByTestId('toast-error').filter({ hasText: message })).toBeVisible();
};

export const test = base.extend<{ cdn: FakeCdn }>({
	// Automatic, so no test can reach the real CDN by forgetting to request it
	cdn: [
		async ({ context }, use) => {
			const cdn = new FakeCdn();
			await cdn.attach(context);
			await use(cdn);
		},
		{ auto: true }
	]
});

export const newUserPage = async (browser: Browser, cdn: FakeCdn) => {
	const context = await browser.newContext();
	await cdn.attach(context);
	const page = await context.newPage();
	const user = await register(page);
	return { page, user, close: () => context.close() };
};

export const createRoomConnector = async (page: Page, uses: 'Single use' | 'Unlimited uses' | number) => {
	await page.getByRole('button', { name: 'Room settings' }).click();
	const dialog = page.getByRole('dialog');
	const connectors = dialog.getByTestId('connector');
	const before = await connectors.count();

	if (typeof uses === 'number') {
		await dialog.getByLabel('Usage limit').selectOption('Limited uses');
		await dialog.getByLabel('Number of uses').fill(String(uses));
	} else {
		await dialog.getByLabel('Usage limit').selectOption(uses);
	}
	await dialog.getByRole('button', { name: 'Create' }).click();
	await expect(connectors).toHaveCount(before + 1);

	const code = (await connectors.first().getByTestId('connector-code').textContent())!.trim();
	await page.keyboard.press('Escape');
	await expect(dialog).toBeHidden();
	return code;
};

export const joinWithCode = async (page: Page, code: string) => {
	await openRoomMenu(page);
	await page.getByRole('menuitem', { name: 'Join room' }).click();
	const dialog = page.getByRole('dialog');
	await dialog.getByLabel('Room connector code').fill(code);
	await dialog.getByRole('button', { name: 'Continue' }).click();
	return dialog;
};

export { expect };


/** Reloads the page. Keys only live in memory, so this unlocks them again with the passphrase */
export const reloadAndUnlock = async (page: Page, passphrase = 'correct horse battery') => {
	await page.reload();
	const dialog = page.getByRole('dialog');
	await expect(dialog.getByRole('heading', { name: 'Unlock' })).toBeVisible();
	await dialog.getByLabel('Passphrase').fill(passphrase);
	await dialog.getByRole('button', { name: 'Unlock' }).click();
	await expect(dialog).toBeHidden();
};

/** Joins a room with a room connector code, keeping the default room profile */
export const joinRoomWithCode = async (page: Page, code: string) => {
	const dialog = await joinWithCode(page, code);
	await dialog.getByRole('button', { name: 'Join room' }).click();
	await expect(dialog).toBeHidden();
	await expect(page.getByTestId('room-name')).not.toBeEmpty();
};

export const openTopic = async (page: Page, index = 0) => {
	await page.getByRole('navigation', { name: 'Topics' }).getByRole('link').nth(index).click();
	await expect(page.getByTestId('topic-name')).not.toBeEmpty();
};

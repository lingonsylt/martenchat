import type { Browser } from '@playwright/test';
import {
	createRoom,
	createRoomConnector,
	createTopic,
	expect,
	expectErrorToast,
	joinRoomWithCode,
	joinWithCode,
	newUserPage,
	openTopic,
	register,
	test,
	type FakeCdn
} from '../support/fixtures';

// A user whose client misbehaves: once `window.__corrupt` is set, everything it encrypts with
// AES-GCM is broken, like a modified client sending garbage
const newCorruptUserPage = async (browser: Browser, cdn: FakeCdn) => {
	const context = await browser.newContext();
	await cdn.attach(context);
	await context.addInitScript(() => {
		const encrypt = crypto.subtle.encrypt.bind(crypto.subtle);
		crypto.subtle.encrypt = async (algorithm, key, data) => {
			const result = await encrypt(algorithm, key, data);
			const name = typeof algorithm === 'string' ? algorithm : algorithm.name;
			if (!(window as { __corrupt?: boolean }).__corrupt || name !== 'AES-GCM') return result;
			const bytes = new Uint8Array(result);
			bytes[bytes.length - 1] ^= 0xff;
			return bytes.buffer;
		};
	});
	const page = await context.newPage();
	const user = await register(page);
	return { page, user, close: () => context.close() };
};

const sendCorruptMessage = async (page: import('@playwright/test').Page) => {
	await page.evaluate(() => ((window as { __corrupt?: boolean }).__corrupt = true));
	await page.getByPlaceholder('Send an encrypted message').fill('this will not decrypt');
	await page.getByRole('button', { name: 'Send' }).click();
	await expect(page.getByTestId('message-content').filter({ hasText: 'undecryptable' })).toBeVisible();
	await page.evaluate(() => ((window as { __corrupt?: boolean }).__corrupt = false));
};

test('members whose messages break the contract are voted out of the room', async ({ page, browser, cdn }) => {
	await register(page);
	await createRoom(page);
	await createTopic(page);
	const code = await createRoomConnector(page, 'Unlimited uses');

	const bad = await newCorruptUserPage(browser, cdn);
	await joinRoomWithCode(bad.page, code);
	const witness = await newUserPage(browser, cdn);
	await joinRoomWithCode(witness.page, code);

	await openTopic(bad.page);
	await sendCorruptMessage(bad.page);

	// The owner's client finds the violation and reports it: 1 of the 2 reports needed
	await openTopic(page);
	await expect(page.getByTestId('violation')).toContainText('Message could not be decrypted');
	await expect(page.getByTestId('member-reports')).toHaveText('1/2');

	// The second report removes the member
	await openTopic(witness.page);
	await expect(witness.page.getByTestId('violation')).toBeVisible();
	await expect(page.getByTestId('member')).toHaveCount(2);
	await expect(page.getByTestId('member-reports')).toHaveCount(0);

	await expect(bad.page.getByTestId('toast-error').filter({ hasText: 'after members reported your messages' })).toBeVisible();
	await expect(bad.page.getByRole('navigation', { name: 'Rooms' }).getByRole('link')).toHaveCount(0);

	// ...and they cannot rejoin
	await joinWithCode(bad.page, code);
	await expectErrorToast(bad.page, 'You were removed from this room and cannot join it again');
	await bad.page.keyboard.press('Escape');

	// The owner can allow them back
	await page.getByRole('button', { name: 'Room settings' }).click();
	const ban = page.getByRole('dialog').getByTestId('room-ban');
	await expect(ban).toContainText(bad.user.name);
	page.once('dialog', (confirm) => confirm.accept());
	await ban.getByRole('button', { name: 'Allow back' }).click();
	await expect(ban).toHaveCount(0);
	await page.keyboard.press('Escape');
	await joinRoomWithCode(bad.page, code);
	await expect(page.getByTestId('member')).toHaveCount(3);

	await bad.close();
	await witness.close();
});

test('users voted out of three rooms are banned', async ({ browser, cdn }) => {
	test.setTimeout(240_000);
	const bad = await newCorruptUserPage(browser, cdn);

	for (let round = 0; round < 3; round++) {
		const owner = await newUserPage(browser, cdn);
		await createRoom(owner.page);
		await createTopic(owner.page);
		const code = await createRoomConnector(owner.page, 'Unlimited uses');
		const witness = await newUserPage(browser, cdn);
		await joinRoomWithCode(witness.page, code);

		await joinRoomWithCode(bad.page, code);
		await openTopic(bad.page);
		await sendCorruptMessage(bad.page);

		await openTopic(owner.page);
		await openTopic(witness.page);
		await expect(owner.page.getByTestId('member')).toHaveCount(2);
		await owner.close();
		await witness.close();
	}

	// The banned user is signed out right away, and cannot sign in again
	await expect(bad.page.getByTestId('toast-error').filter({ hasText: 'Your account was banned' })).toBeVisible();
	await expect(bad.page).toHaveURL(/\/auth/);
	await bad.page.getByLabel('Account number').fill(bad.user.accountNumber);
	await bad.page.getByLabel('Passphrase').fill(bad.user.passphrase);
	await bad.page.getByRole('button', { name: 'Enter mårten' }).click();
	await expect(bad.page.getByText('This account has been banned')).toBeVisible();
	await bad.close();
});

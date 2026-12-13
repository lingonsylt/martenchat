import {
	createRoom,
	createTopic,
	expect,
	openRoomMenu,
	register,
	sendMessage,
	test
} from '../support/fixtures';

// 2x2 red PNG
const PNG = Buffer.from(
	'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFElEQVR4nGP4z8DAAMIM/////w8AH+4F+7C4l8kAAAAASUVORK5CYII=',
	'base64'
);

test('upload and remove a profile picture', async ({ page, cdn }) => {
	await register(page);

	await page.getByTestId('avatar-input').setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: PNG });
	await expect(page.getByTestId('toast-success').filter({ hasText: 'Profile picture updated' })).toBeVisible();

	// The avatar is decrypted into an object URL, in the profile section and the sidebar
	const avatars = page.locator('img[src^="blob:"]');
	await expect(avatars).toHaveCount(2);
	expect(cdn.files.size).toBe(1);

	await page.getByRole('button', { name: 'Remove picture' }).click();
	await expect(avatars).toHaveCount(0);
});

test('profile picture is copied to new room profiles', async ({ page }) => {
	await register(page);
	await page.getByTestId('avatar-input').setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: PNG });
	await expect(page.locator('img[src^="blob:"]')).toHaveCount(2);

	await openRoomMenu(page);
	await page.getByRole('menuitem', { name: 'Create room' }).click();
	const dialog = page.getByRole('dialog');
	await expect(dialog.getByLabel('Use my profile picture')).toBeChecked();
	await dialog.getByLabel('Room name').fill('Pictures');
	await dialog.getByRole('button', { name: 'Create' }).click();

	// The member list shows the copied avatar (decrypted with the room key)
	await expect(page.getByTestId('member').locator('img[src^="blob:"]')).toBeVisible();
});

test('send encrypted attachments', async ({ page, cdn }) => {
	await register(page);
	await createRoom(page);
	await createTopic(page);

	const secretText = 'top secret file contents';
	await page.getByTestId('attachment-input').setInputFiles([
		{ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from(secretText) },
		{ name: 'picture.png', mimeType: 'image/png', buffer: PNG }
	]);
	await sendMessage(page, 'Files attached');

	const message = page.getByTestId('message').filter({ hasText: 'Files attached' });
	await expect(message.getByText('notes.txt')).toBeVisible();
	await expect(message.getByRole('link', { name: 'Download notes.txt' })).toBeVisible();
	await expect(message.getByRole('img', { name: 'picture.png' })).toBeVisible();

	// The CDN only ever sees ciphertext
	expect(cdn.files.size).toBe(2);
	for (const file of cdn.files.values()) {
		expect(file.toString('latin1')).not.toContain(secretText);
		expect(file.subarray(1, 4).toString('latin1')).not.toBe('PNG');
	}

	// The download is the decrypted original
	const downloadPromise = page.waitForEvent('download');
	await message.getByRole('link', { name: 'Download notes.txt' }).click();
	const download = await downloadPromise;
	expect(download.suggestedFilename()).toBe('notes.txt');
	const stream = await download.createReadStream();
	const chunks: Buffer[] = [];
	for await (const chunk of stream) chunks.push(chunk as Buffer);
	expect(Buffer.concat(chunks).toString()).toBe(secretText);
});

test('messages can consist of only attachments', async ({ page }) => {
	await register(page);
	await createRoom(page);
	await createTopic(page);

	await page.getByTestId('attachment-input').setInputFiles({
		name: 'only-file.txt',
		mimeType: 'text/plain',
		buffer: Buffer.from('hello')
	});
	await page.getByRole('button', { name: 'Send' }).click();
	await expect(page.getByTestId('message').getByText('only-file.txt')).toBeVisible();
});

import {
	createRoom,
	createRoomConnector,
	createTopic,
	expect,
	joinRoomWithCode,
	newUserPage,
	openTopic,
	register,
	sendMessage,
	test
} from '../support/fixtures';

test('reply to a message', async ({ page }) => {
	await register(page);
	await createRoom(page);
	await createTopic(page);
	await sendMessage(page, 'Who wants pizza?');

	const original = page.getByTestId('message').first();
	await original.hover();
	await original.getByRole('button', { name: 'Reply' }).click();
	await expect(page.getByTestId('replying-to')).toContainText('Who wants pizza?');

	await sendMessage(page, 'Me!');
	await expect(page.getByTestId('replying-to')).toBeHidden();

	const reply = page.getByTestId('message').filter({ hasText: 'Me!' });
	await expect(reply.getByTestId('reply-to')).toContainText('Who wants pizza?');

	// The quote links to the original message
	await reply.getByTestId('reply-to').click();
	await expect(page).toHaveURL(new RegExp(`#message-`));
});

test('consecutive messages are grouped under one header', async ({ page }) => {
	const user = await register(page);
	await createRoom(page);
	await createTopic(page);
	await sendMessage(page, 'First');
	await sendMessage(page, 'Second');

	const messages = page.getByTestId('message');
	await expect(messages.nth(0)).toContainText(user.name);
	await expect(messages.nth(1)).not.toContainText(user.name);
	await expect(page.getByRole('separator')).toHaveText('Today');
});

test('see when others are typing', async ({ page, browser, cdn }) => {
	await register(page);
	await createRoom(page);
	await createTopic(page);
	const code = await createRoomConnector(page, 'Single use');

	const guest = await newUserPage(browser, cdn);
	await joinRoomWithCode(guest.page, code);
	await openTopic(guest.page);
	await openTopic(page);

	await guest.page.getByPlaceholder('Send an encrypted message').pressSequentially('hel');
	await expect(page.getByTestId('typing')).toHaveText(`${guest.user.name} is typing…`);

	// Sending the message ends it
	await guest.page.getByRole('button', { name: 'Send' }).click();
	await expect(page.getByTestId('message-content').filter({ hasText: 'hel' })).toBeVisible();
	await expect(page.getByTestId('typing')).toHaveText('');
	await guest.close();
});

test('transfer room ownership, then delete the account', async ({ page, browser, cdn }) => {
	await register(page);
	await createRoom(page);
	const code = await createRoomConnector(page, 'Single use');

	const guest = await newUserPage(browser, cdn);
	await joinRoomWithCode(guest.page, code);

	await page.getByRole('button', { name: 'Room settings' }).click();
	const dialog = page.getByRole('dialog');
	await dialog.getByLabel('New owner').selectOption({ label: guest.user.name });
	page.once('dialog', (confirm) => confirm.accept());
	await dialog.getByRole('button', { name: 'Transfer' }).click();
	await expect(page.getByTestId('toast-success').filter({ hasText: 'now owns the room' })).toBeVisible();

	// Both see the change live
	await expect(page.getByRole('button', { name: 'Room settings' })).toBeHidden();
	await expect(guest.page.getByRole('button', { name: 'Room settings' })).toBeVisible();

	// The previous owner owns no rooms anymore, so they can delete their account
	await page.getByTestId('account-link').click();
	await page.getByRole('button', { name: 'Delete account' }).click();
	await page.getByRole('dialog').getByLabel('Passphrase').fill('correct horse battery');
	await page.getByRole('dialog').getByRole('button', { name: 'Delete my account' }).click();
	await expect(page).toHaveURL(/\/auth/);

	await expect(guest.page.getByTestId('member')).toHaveCount(1);
	await guest.close();
});

test('owners can rename rooms and topics, members see it live', async ({ page, browser, cdn }) => {
	await register(page);
	await createRoom(page, 'Old room');
	await createTopic(page, 'old-topic');
	const code = await createRoomConnector(page, 'Single use');

	const guest = await newUserPage(browser, cdn);
	await joinRoomWithCode(guest.page, code);

	await page.getByRole('button', { name: 'Room settings' }).click();
	const settings = page.getByRole('dialog');
	await settings.getByLabel('Room name').fill('New room');
	await settings.getByRole('button', { name: 'Rename' }).click();
	await expect(page.getByTestId('toast-success').filter({ hasText: 'Room renamed' })).toBeVisible();
	await page.keyboard.press('Escape');

	const topic = page.getByRole('navigation', { name: 'Topics' }).locator('.nav-link').first();
	await topic.hover();
	await topic.getByRole('button', { name: 'Rename topic' }).click();
	const rename = page.getByRole('dialog');
	await rename.getByLabel('Name').fill('new-topic');
	await rename.getByRole('button', { name: 'Save' }).click();
	await expect(rename).toBeHidden();

	await expect(page.getByTestId('room-name')).toHaveText('New room');
	await expect(guest.page.getByTestId('room-name')).toHaveText('New room');
	await expect(guest.page.getByRole('navigation', { name: 'Rooms' })).toContainText('New room');
	await expect(guest.page.getByRole('navigation', { name: 'Topics' })).toContainText('new-topic');
	await guest.close();
});

test('multi-line messages, and pasted files become attachments', async ({ page, cdn }) => {
	await register(page);
	await createRoom(page);
	await createTopic(page);

	const box = page.getByPlaceholder('Send an encrypted message');
	await box.pressSequentially('first line');
	await box.press('Shift+Enter');
	await box.pressSequentially('second line');
	await box.press('Enter');
	const content = page.getByTestId('message-content').first();
	await expect(content).toHaveText('first line\nsecond line');
	await expect(box).toHaveValue('');

	await box.evaluate((element) => {
		const data = new DataTransfer();
		data.items.add(new File(['pasted'], 'pasted.txt', { type: 'text/plain' }));
		element.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
	});
	await expect(page.getByRole('button', { name: 'Remove pasted.txt' })).toBeVisible();
	await page.getByRole('button', { name: 'Send' }).click();
	await expect(page.getByTestId('message').getByText('pasted.txt')).toBeVisible();
	expect(cdn.files.size).toBe(1);
});

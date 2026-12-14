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

test('messages, edits and deletions show up live', async ({ page, browser, cdn }) => {
	await register(page);
	await createRoom(page);
	await createTopic(page);
	const code = await createRoomConnector(page, 'Single use');

	const guest = await newUserPage(browser, cdn);
	await joinRoomWithCode(guest.page, code);
	await openTopic(guest.page);

	// New messages arrive without reloading
	await sendMessage(page, 'Live hello');
	await expect(guest.page.getByTestId('message-content').filter({ hasText: 'Live hello' })).toBeVisible();

	// Edits
	await expect(page.getByTestId('message')).toHaveCount(1);
	const message = page.getByTestId('message').first();
	await message.hover();
	await message.getByRole('button', { name: 'Edit message' }).click();
	const editor = message.getByRole('textbox', { name: 'Edit message' });
	await editor.fill('Live hello, edited');
	await editor.press('Enter');
	await expect(message).toContainText('(edited)');
	const guestMessage = guest.page.getByTestId('message').filter({ hasText: 'Live hello, edited' });
	await expect(guestMessage).toContainText('(edited)');

	// Deletions
	page.once('dialog', (dialog) => dialog.accept());
	await message.hover();
	await message.getByRole('button', { name: 'Delete message' }).click();
	await expect(guest.page.getByTestId('message')).toHaveCount(0);

	// Members joining show up live for the owner
	await expect(page.getByTestId('member')).toHaveCount(2);
	await guest.close();
});

test('new topics and messages elsewhere are marked unread and announced', async ({ page, browser, cdn }) => {
	await register(page);
	await createRoom(page);
	await createTopic(page, 'general');
	const code = await createRoomConnector(page, 'Single use');

	const guest = await newUserPage(browser, cdn);
	await joinRoomWithCode(guest.page, code);
	await guest.page.getByTestId('account-link').click();

	// The owner creates a topic: the guest's sidebar updates live
	await createTopic(page, 'news');
	await sendMessage(page, 'Breaking news');

	// The guest is elsewhere, so they get a notice linking to the topic, and an unread marker
	const notice = guest.page.getByTestId('toast-info').filter({ hasText: 'New message in news' });
	await expect(notice).toBeVisible();
	const unreadRoom = guest.page.getByRole('navigation', { name: 'Rooms' }).getByTestId('unread');
	await expect(unreadRoom).toBeVisible();

	await notice.getByRole('link').click();
	await expect(guest.page.getByTestId('message-content').filter({ hasText: 'Breaking news' })).toBeVisible();
	await expect(unreadRoom).toBeHidden();
	await guest.close();
});

test('invites arrive live', async ({ page, browser, cdn }) => {
	await register(page);
	await createRoom(page);

	const guest = await newUserPage(browser, cdn);
	await guest.page.getByRole('button', { name: 'Create connector' }).click();
	await expect(guest.page.getByTestId('connector')).toHaveCount(1);
	const userCode = (await guest.page.getByTestId('connector').first().getByTestId('connector-code').textContent())!.trim();

	await page.getByRole('button', { name: 'Room settings' }).click();
	const dialog = page.getByRole('dialog');
	await dialog.getByLabel('User connector code').fill(userCode);
	await dialog.getByRole('button', { name: 'Invite' }).click();
	await expect(page.getByTestId('toast-success').filter({ hasText: 'Invite sent' })).toBeVisible();

	await expect(guest.page.getByTestId('toast-info').filter({ hasText: 'You were invited to a room' })).toBeVisible();
	await expect(guest.page.getByTestId('invite')).toHaveCount(1);
	await expect(guest.page.getByTestId('invites-link')).toBeVisible();
	await guest.close();
});

test('owners can remove members, who are told live', async ({ page, browser, cdn }) => {
	await register(page);
	await createRoom(page);
	const code = await createRoomConnector(page, 'Single use');

	const guest = await newUserPage(browser, cdn);
	await joinRoomWithCode(guest.page, code);

	page.once('dialog', (dialog) => dialog.accept());
	const member = page.getByTestId('member').nth(1);
	await member.hover();
	await member.getByRole('button', { name: 'Remove member' }).click();
	await expect(page.getByTestId('member')).toHaveCount(1);

	await expect(guest.page.getByTestId('toast-error').filter({ hasText: 'removed from' })).toBeVisible();
	await expect(guest.page).toHaveURL(/127\.0\.0\.1:\d+\/$/);
	await expect(guest.page.getByRole('navigation', { name: 'Rooms' }).getByRole('link')).toHaveCount(0);
	await guest.close();
});

test('members viewing a deleted topic are sent back to the room', async ({ page, browser, cdn }) => {
	await register(page);
	await createRoom(page);
	await createTopic(page);
	const code = await createRoomConnector(page, 'Single use');

	const guest = await newUserPage(browser, cdn);
	await joinRoomWithCode(guest.page, code);
	await openTopic(guest.page);

	page.once('dialog', (dialog) => dialog.accept());
	const topic = page.getByRole('navigation', { name: 'Topics' }).locator('.nav-link').first();
	await topic.hover();
	await topic.getByRole('button', { name: 'Delete topic' }).click();

	await expect(guest.page.getByTestId('toast-info').filter({ hasText: 'This topic was deleted' })).toBeVisible();
	await expect(guest.page).toHaveURL(/\/room\/[0-9a-f-]+$/);
	await expect(guest.page.getByRole('navigation', { name: 'Topics' })).toContainText('No topics yet');
	await guest.close();
});

test('older messages load in hunks, alongside live ones', async ({ page, browser, cdn }) => {
	test.slow();
	await register(page);
	await createRoom(page);
	await createTopic(page);
	for (let i = 1; i <= 55; i++) await sendMessage(page, `Message ${i}.`);
	const code = await createRoomConnector(page, 'Single use');

	// The guest gets the newest hunk
	const guest = await newUserPage(browser, cdn);
	await joinRoomWithCode(guest.page, code);
	await openTopic(guest.page);
	const messages = guest.page.getByTestId('message');
	await expect(messages).toHaveCount(50);
	await expect(messages.last()).toContainText('Message 55.');

	// A live message, then the older hunk: nothing is skipped or shown twice
	await sendMessage(page, 'Message 56.');
	await expect(messages).toHaveCount(51);
	await guest.page.getByRole('button', { name: 'Load older messages' }).click();
	await expect(messages).toHaveCount(56);
	await expect(messages.first()).toContainText('Message 1.');
	await expect(guest.page.getByRole('button', { name: 'Load older messages' })).toBeHidden();
	await guest.close();
});

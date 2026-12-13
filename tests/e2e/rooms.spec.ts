import {
	createRoom,
	createTopic,
	expect,
	expectErrorToast,
	openRoomMenu,
	register,
	sendMessage,
	test
} from '../support/fixtures';

test('create a room and topic, then send and delete messages', async ({ page }) => {
	const user = await register(page);
	const roomName = await createRoom(page);

	// The room shows up in the sidebar and the owner is listed as a member
	await expect(page.getByRole('navigation', { name: 'Rooms' }).getByRole('link', { name: roomName })).toBeVisible();
	await expect(page.getByTestId('member')).toHaveCount(1);
	// The owner's room profile defaults to their profile name
	await expect(page.getByTestId('member')).toContainText(user.name);

	await createTopic(page);
	await sendMessage(page, 'Hello, encrypted world!');
	await sendMessage(page, 'Second message');

	// Messages are listed oldest first and show the author
	const messages = page.getByTestId('message');
	await expect(messages).toHaveCount(2);
	await expect(messages.first()).toContainText('Hello, encrypted world!');
	await expect(messages.first()).toContainText(user.name);

	// Messages survive a reload (after unlocking)
	await page.reload();
	await page.getByRole('dialog').getByLabel('Passphrase').fill(user.passphrase);
	await page.getByRole('dialog').getByRole('button', { name: 'Unlock' }).click();
	await expect(messages).toHaveCount(2);
	await expect(messages.last()).toContainText('Second message');

	// Delete a message
	page.once('dialog', (dialog) => dialog.accept());
	await messages.last().hover();
	await messages.last().getByRole('button', { name: 'Delete message' }).click();
	await expect(messages).toHaveCount(1);
});

test('does not send empty messages', async ({ page }) => {
	await register(page);
	await createRoom(page);
	await createTopic(page);

	await page.getByPlaceholder('Send an encrypted message').fill('   ');
	await page.getByRole('button', { name: 'Send' }).click();
	await expect(page.getByText('No messages yet')).toBeVisible();
	await expect(page.getByTestId('message')).toHaveCount(0);
});

test('shows errors from failing commands as toasts', async ({ page }) => {
	await register(page);

	// Client-side validation error
	await openRoomMenu(page);
	await page.getByRole('menuitem', { name: 'Join room' }).click();
	await page.getByRole('dialog').getByLabel('Room connector code').fill('not a code');
	await page.getByRole('dialog').getByRole('button', { name: 'Continue' }).click();
	await expectErrorToast(page, 'This is not a valid room connector code');

	// Server-side error: well-formed code for a connector that does not exist
	const fakeCode = `000000.${Buffer.alloc(16, 1).toString('base64url')}`;
	await page.getByRole('dialog').getByLabel('Room connector code').fill(fakeCode);
	await page.getByRole('dialog').getByRole('button', { name: 'Continue' }).click();
	await expectErrorToast(page, 'Connector not found or used up');
});

test('room owners can delete topics and rooms', async ({ page }) => {
	await register(page);
	const roomName = await createRoom(page);
	const topicName = await createTopic(page);
	await sendMessage(page, 'This will be deleted along with the topic');

	const topics = page.getByRole('navigation', { name: 'Topics' });
	page.once('dialog', (dialog) => dialog.accept());
	await topics.getByRole('link', { name: topicName }).hover();
	await topics.getByRole('button', { name: 'Delete topic' }).click();
	await expect(topics.getByRole('link', { name: topicName })).toHaveCount(0);
	await expect(topics.getByText('No topics yet.')).toBeVisible();

	await page.getByRole('button', { name: 'Room settings' }).click();
	page.once('dialog', (dialog) => dialog.accept());
	await page.getByRole('dialog').getByRole('button', { name: 'Delete room' }).click();
	await expect(page).toHaveURL(/127\.0\.0\.1:\d+\/$/);
	await expect(page.getByRole('navigation', { name: 'Rooms' }).getByRole('link', { name: roomName })).toHaveCount(0);
});

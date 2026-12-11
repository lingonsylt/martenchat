import {
	createRoom,
	createRoomConnector,
	createTopic,
	expect,
	expectErrorToast,
	joinWithCode,
	newUserPage,
	register,
	sendMessage,
	test
} from '../support/fixtures';

test('join a room with a single use room connector', async ({ page, browser, cdn }) => {
	await register(page);
	const roomName = await createRoom(page);
	await createTopic(page);
	await sendMessage(page, 'Welcome!');
	const code = await createRoomConnector(page, 'Single use');
	expect(code).toMatch(/^[0-9a-f-]{36}\.[A-Za-z0-9_-]{43}$/);

	const guest = await newUserPage(browser, cdn);
	const dialog = await joinWithCode(guest.page, code);
	await expect(dialog.getByRole('heading')).toContainText(roomName);
	// The membership profile defaults to the user's profile name
	await expect(dialog.getByLabel('Name in this room')).toHaveValue(guest.user.name);
	await dialog.getByLabel('Name in this room').fill('Guest in room');
	await dialog.getByRole('button', { name: 'Join room' }).click();

	await expect(guest.page.getByTestId('room-name')).toHaveText(roomName);
	await expect(guest.page.getByTestId('member')).toHaveCount(2);
	await expect(guest.page.getByTestId('member').filter({ hasText: 'Guest in room' })).toBeVisible();

	// The guest can read existing messages and write new ones
	await guest.page.getByRole('navigation', { name: 'Topics' }).getByRole('link').first().click();
	await expect(guest.page.getByTestId('message-content').filter({ hasText: 'Welcome!' })).toBeVisible();
	await sendMessage(guest.page, 'Thanks for having me');

	// The connector was used up
	const third = await newUserPage(browser, cdn);
	await joinWithCode(third.page, code);
	await expectErrorToast(third.page, 'Connector not found or used up');

	await page.getByRole('button', { name: 'Room settings' }).click();
	await expect(page.getByRole('dialog').getByTestId('connector')).toHaveCount(0);

	await guest.close();
	await third.close();
});

test('room connectors with a usage limit count down and can be deleted', async ({ page, browser, cdn }) => {
	await register(page);
	await createRoom(page);
	const code = await createRoomConnector(page, 3);

	const guest = await newUserPage(browser, cdn);
	const dialog = await joinWithCode(guest.page, code);
	await dialog.getByRole('button', { name: 'Join room' }).click();
	await expect(guest.page.getByTestId('member')).toHaveCount(2);

	await page.reload();
	await page.getByRole('dialog').getByLabel('Passphrase').fill('correct horse battery');
	await page.getByRole('dialog').getByRole('button', { name: 'Unlock' }).click();
	await expect(page.getByRole('dialog')).toBeHidden();

	await page.getByRole('button', { name: 'Room settings' }).click();
	const settings = page.getByRole('dialog');
	await expect(settings.getByTestId('connector-uses')).toHaveText('2 uses left');

	// The code is stored encrypted with the room key, so it can be copied again
	await expect(settings.getByTestId('connector-code')).toHaveText(code);

	await settings.getByRole('button', { name: 'Delete connector' }).click();
	await expect(settings.getByTestId('connector')).toHaveCount(0);

	const late = await newUserPage(browser, cdn);
	await joinWithCode(late.page, code);
	await expectErrorToast(late.page, 'Connector not found or used up');

	await guest.close();
	await late.close();
});

test('invite a user with a user connector', async ({ page, browser, cdn }) => {
	await register(page);
	const roomName = await createRoom(page);

	// The invitee creates a single use user connector on their account page
	const invitee = await newUserPage(browser, cdn);
	await invitee.page.getByRole('button', { name: 'Create connector' }).click();
	const connector = invitee.page.getByTestId('connector');
	await expect(connector).toHaveCount(1);
	await expect(connector.getByTestId('connector-uses')).toHaveText('1 use left');
	const code = (await connector.getByTestId('connector-code').textContent())!.trim();

	// The owner invites them
	await page.getByRole('button', { name: 'Room settings' }).click();
	const settings = page.getByRole('dialog');
	await settings.getByPlaceholder('User connector code').fill(code);
	await settings.getByRole('button', { name: 'Invite' }).click();
	await expect(page.getByTestId('toast-success').filter({ hasText: 'Invite sent' })).toBeVisible();

	// Inviting again fails: the connector was single use
	await settings.getByPlaceholder('User connector code').fill(code);
	await settings.getByRole('button', { name: 'Invite' }).click();
	await expectErrorToast(page, 'Connector not found or used up');

	// The invitee sees and accepts the invite
	await invitee.page.reload();
	await invitee.page.getByRole('dialog').getByLabel('Passphrase').fill(invitee.user.passphrase);
	await invitee.page.getByRole('dialog').getByRole('button', { name: 'Unlock' }).click();
	await expect(invitee.page.getByTestId('invites-link')).toHaveText(/1 pending invite/);
	await expect(invitee.page.getByTestId('connector')).toHaveCount(0);

	const invite = invitee.page.getByTestId('invite');
	await expect(invite).toContainText(roomName);
	await invite.getByRole('button', { name: 'Accept' }).click();
	const dialog = invitee.page.getByRole('dialog');
	await expect(dialog.getByLabel('Name in this room')).toHaveValue(invitee.user.name);
	await dialog.getByRole('button', { name: 'Accept invite' }).click();

	await expect(invitee.page.getByTestId('room-name')).toHaveText(roomName);
	await expect(invitee.page.getByTestId('member')).toHaveCount(2);
	await expect(invitee.page.getByTestId('invites-link')).toHaveCount(0);

	await invitee.close();
});

test('user connectors can be deleted', async ({ page }) => {
	await register(page);
	await page.getByLabel('Usage limit').selectOption('Unlimited uses');
	await page.getByRole('button', { name: 'Create connector' }).click();
	const connector = page.getByTestId('connector');
	await expect(connector.getByTestId('connector-uses')).toHaveText('unlimited uses');

	await connector.getByRole('button', { name: 'Delete connector' }).click();
	await expect(connector).toHaveCount(0);
});

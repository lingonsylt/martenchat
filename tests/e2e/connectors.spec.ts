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
	expect(code).toMatch(/^[0-9]{6}\.[A-Za-z0-9_-]{22}$/);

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
	expect(code).toMatch(/^[0-9]{6}$/);

	// The owner invites them
	await page.getByRole('button', { name: 'Room settings' }).click();
	const settings = page.getByRole('dialog');
	await settings.getByLabel('User connector code').fill(code);
	await settings.getByRole('button', { name: 'Invite' }).click();
	await expect(page.getByTestId('toast-success').filter({ hasText: 'Invite sent' })).toBeVisible();

	// Inviting again fails: the connector was single use
	await settings.getByLabel('User connector code').fill(code);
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

test('room connectors can require the owner to approve joins', async ({ page, browser, cdn }) => {
	await register(page);
	const roomName = await createRoom(page);

	// Create a connector that needs approval
	await page.getByRole('button', { name: 'Room settings' }).click();
	const settings = page.getByRole('dialog');
	await settings.getByLabel('Usage limit').selectOption('Unlimited uses');
	await settings.getByLabel('Ask me before people join').check();
	await settings.getByRole('button', { name: 'Create' }).click();
	const connector = settings.getByTestId('connector').first();
	await expect(connector).toContainText('needs approval');
	const code = (await connector.getByTestId('connector-code').textContent())!.trim();
	await page.keyboard.press('Escape');

	// Two users ask to join
	const approved = await newUserPage(browser, cdn);
	const declined = await newUserPage(browser, cdn);
	for (const { page: guest } of [approved, declined]) {
		const dialog = await joinWithCode(guest, code);
		await expect(dialog.getByRole('heading')).toHaveText(`Ask to join ${roomName}`);
		await dialog.getByRole('button', { name: 'Ask to join' }).click();
		await expect(guest.getByTestId('toast-success').filter({ hasText: 'Join request sent' })).toBeVisible();
		await expect(guest.getByRole('navigation', { name: 'Rooms' }).getByRole('link')).toHaveCount(0);
	}

	// Asking twice is caught
	await joinWithCode(approved.page, code);
	await expect(approved.page.getByTestId('toast-info').filter({ hasText: 'You already asked' })).toBeVisible();

	// The owner sees the requests live
	await expect(page.getByTestId('join-requests-badge')).toBeVisible();
	await page.getByRole('button', { name: 'Room settings' }).click();
	const requests = settings.getByTestId('join-request');
	await expect(requests).toHaveCount(2);
	await requests.filter({ hasText: approved.user.name }).getByRole('button', { name: 'Approve' }).click();
	await expect(requests).toHaveCount(1);
	await requests.filter({ hasText: declined.user.name }).getByRole('button', { name: 'Decline' }).click();
	await expect(requests).toHaveCount(0);
	await page.keyboard.press('Escape');
	await expect(page.getByTestId('join-requests-badge')).toBeHidden();
	await expect(page.getByTestId('member')).toHaveCount(2);

	// Both are told
	await expect(approved.page.getByTestId('toast-success').filter({ hasText: 'was approved' })).toBeVisible();
	await expect(approved.page.getByRole('navigation', { name: 'Rooms' })).toContainText(roomName);
	await expect(declined.page.getByTestId('toast-error').filter({ hasText: 'was declined' })).toBeVisible();
	await expect(declined.page.getByRole('navigation', { name: 'Rooms' }).getByRole('link')).toHaveCount(0);

	await approved.close();
	await declined.close();
});

test('join requests can be withdrawn', async ({ page, browser, cdn }) => {
	await register(page);
	const roomName = await createRoom(page);
	await page.getByRole('button', { name: 'Room settings' }).click();
	const settings = page.getByRole('dialog');
	await settings.getByLabel('Ask me before people join').check();
	await settings.getByRole('button', { name: 'Create' }).click();
	const code = (await settings.getByTestId('connector').first().getByTestId('connector-code').textContent())!.trim();
	await page.keyboard.press('Escape');

	const guest = await newUserPage(browser, cdn);
	const dialog = await joinWithCode(guest.page, code);
	await dialog.getByRole('button', { name: 'Ask to join' }).click();
	await expect(page.getByTestId('join-requests-badge')).toBeVisible();

	// The account page lists it, with the room's name
	const request = guest.page.getByTestId('my-join-request');
	await expect(request).toContainText(roomName);
	await request.getByRole('button', { name: 'Withdraw' }).click();
	await expect(request).toHaveCount(0);
	await expect(page.getByTestId('join-requests-badge')).toBeHidden();
	await guest.close();
});

test('connector codes are checked and accept spaced or dashed digits', async ({ page, browser, cdn }) => {
	await register(page);
	const roomName = await createRoom(page);
	const code = await createRoomConnector(page, 'Unlimited uses');
	const [digits, secret] = code.split('.');

	const guest = await newUserPage(browser, cdn);

	// Malformed codes are caught before asking the server
	for (const invalid of [digits, `${digits.slice(0, 5)}.${secret}`, `${digits}.${secret}.extra`]) {
		await joinWithCode(guest.page, invalid);
		await expectErrorToast(guest.page, 'This is not a valid room connector code');
		await guest.page.getByTestId('toast-error').getByRole('button', { name: 'Dismiss' }).click();
		await guest.page.keyboard.press('Escape');
	}

	// The right digits with a different secret fail the verifier, like an unknown code
	const otherSecret = secret.startsWith('A') ? `B${secret.slice(1)}` : `A${secret.slice(1)}`;
	await joinWithCode(guest.page, `${digits}.${otherSecret}`);
	await expectErrorToast(guest.page, 'Connector not found or used up');
	await guest.page.keyboard.press('Escape');

	// Digits typed in groups still work
	for (const formatted of [`${digits.slice(0, 3)} ${digits.slice(3)}.${secret}`, `${digits.slice(0, 3)}-${digits.slice(3)}.${secret}`]) {
		const dialog = await joinWithCode(guest.page, formatted);
		await expect(dialog.getByRole('heading')).toContainText(roomName);
		await guest.page.keyboard.press('Escape');
		await expect(dialog).toBeHidden();
	}

	// User connector codes are entered as digits only, shown in two groups
	const invitee = await newUserPage(browser, cdn);
	await invitee.page.getByRole('button', { name: 'Create connector' }).click();
	const userCode = (await invitee.page.getByTestId('connector-code').textContent())!.trim();

	await page.getByRole('button', { name: 'Room settings' }).click();
	const settings = page.getByRole('dialog');
	const input = settings.getByLabel('User connector code');
	await input.pressSequentially('12a3');
	await expect(input).toHaveValue('123');
	await settings.getByRole('button', { name: 'Invite' }).click();
	await expectErrorToast(page, 'User connector codes have 6 digits');

	await input.fill('');
	await input.pressSequentially(`${userCode}99`);
	await expect(input).toHaveValue(`${userCode.slice(0, 3)} ${userCode.slice(3)}`);
	await settings.getByRole('button', { name: 'Invite' }).click();
	await expect(page.getByTestId('toast-success').filter({ hasText: 'Invite sent' })).toBeVisible();

	await guest.close();
	await invitee.close();
});

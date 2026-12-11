import {
	createRoom,
	createRoomConnector,
	createTopic,
	expect,
	expectErrorToast,
	joinWithCode,
	login,
	reloadAndUnlock,
	register,
	sendMessage,
	test
} from '../support/fixtures';

test('change the profile name', async ({ page }) => {
	const user = await register(page);
	await expect(page.getByTestId('account-link')).toContainText(user.name);

	const name = page.getByRole('main').getByLabel('Name');
	await expect(name).toHaveValue(user.name);
	await name.fill('Renamed person');
	await page.getByRole('button', { name: 'Save' }).click();
	await expect(page.getByTestId('toast-success').filter({ hasText: 'Name saved' })).toBeVisible();
	await expect(page.getByTestId('account-link')).toContainText('Renamed person');

	await reloadAndUnlock(page);
	await expect(page.getByRole('main').getByLabel('Name')).toHaveValue('Renamed person');
});

test('list and sign out other sessions', async ({ page, browser }) => {
	const user = await register(page);
	const sessions = page.getByTestId('session');
	await expect(sessions).toHaveCount(1);
	await expect(sessions).toContainText('this session');

	const otherContext = await browser.newContext();
	const other = await otherContext.newPage();
	await login(other, user);

	await reloadAndUnlock(page);
	await expect(sessions).toHaveCount(2);
	await page.getByRole('button', { name: 'Sign out session' }).click();
	await expect(page.getByTestId('toast-success').filter({ hasText: 'Session signed out' })).toBeVisible();
	await expect(sessions).toHaveCount(1);

	// The other browser is signed out
	await other.goto('/account');
	await expect(other).toHaveURL(/\/auth/);
	await otherContext.close();
});

test('sign out everywhere', async ({ page, browser }) => {
	const user = await register(page);
	const otherContext = await browser.newContext();
	const other = await otherContext.newPage();
	await login(other, user);

	page.once('dialog', (dialog) => dialog.accept());
	await page.getByRole('button', { name: 'Sign out everywhere' }).click();
	await expect(page).toHaveURL(/\/auth/);

	await other.goto('/account');
	await expect(other).toHaveURL(/\/auth/);
	await otherContext.close();
});

test('sign out of this session', async ({ page }) => {
	await register(page);
	await page.getByRole('button', { name: 'Sign out', exact: true }).click();
	await expect(page).toHaveURL(/\/auth/);
	await page.goto('/account');
	await expect(page).toHaveURL(/\/auth/);
});

test('account deletion needs the passphrase and is blocked for room owners', async ({ page }) => {
	await register(page);
	await createRoom(page);
	await page.getByTestId('account-link').click();

	await page.getByRole('button', { name: 'Delete account' }).click();
	const dialog = page.getByRole('dialog');
	await dialog.getByLabel('Passphrase').fill('wrong passphrase');
	await dialog.getByRole('button', { name: 'Delete my account' }).click();
	await expectErrorToast(page, 'Wrong passphrase');

	await dialog.getByLabel('Passphrase').fill('correct horse battery');
	await dialog.getByRole('button', { name: 'Delete my account' }).click();
	await expectErrorToast(page, 'You own rooms');
});

test('messages of a deleted account stay, from a deleted user', async ({ page, browser, cdn }) => {
	await register(page);
	await createRoom(page);
	await createTopic(page);
	const code = await createRoomConnector(page, 'Single use');

	const guestContext = await browser.newContext();
	await cdn.attach(guestContext);
	const guest = await guestContext.newPage();
	const guestUser = await register(guest);
	const dialog = await joinWithCode(guest, code);
	await dialog.getByRole('button', { name: 'Join room' }).click();
	await guest.getByRole('navigation', { name: 'Topics' }).getByRole('link').first().click();
	await sendMessage(guest, 'Goodbye soon');

	await guest.getByTestId('account-link').click();
	await guest.getByRole('button', { name: 'Delete account' }).click();
	await guest.getByRole('dialog').getByLabel('Passphrase').fill(guestUser.passphrase);
	await guest.getByRole('dialog').getByRole('button', { name: 'Delete my account' }).click();
	await expect(guest).toHaveURL(/\/auth/);
	await guestContext.close();

	await reloadAndUnlock(page);
	await page.getByRole('navigation', { name: 'Topics' }).getByRole('link').first().click();
	const message = page.getByTestId('message').filter({ hasText: 'Goodbye soon' });
	await expect(message).toContainText('deleted user');
	await expect(page.getByTestId('member')).toHaveCount(1);
});

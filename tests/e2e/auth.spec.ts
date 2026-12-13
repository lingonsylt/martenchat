import { expect, login, register, test } from '../support/fixtures';

test('register, sign out and sign in again', async ({ page }) => {
	const user = await register(page);

	// The sidebar shows the decrypted name
	await expect(page.getByTestId('account-link')).toContainText(user.name);

	await page.getByRole('button', { name: 'Sign out', exact: true }).click();
	await expect(page).toHaveURL(/\/auth$/);

	// Account numbers can be typed with spaces, like the placeholder suggests
	const spaced = user.accountNumber.replace(/(\d{4})(?=\d)/g, '$1 ');
	await login(page, user, spaced);
	await expect(page.getByTestId('account-link')).toContainText(user.name);
});

test('shows errors for invalid sign in and registration', async ({ page }) => {
	const user = await register(page);
	await page.getByRole('button', { name: 'Sign out', exact: true }).click();
	await expect(page).toHaveURL(/\/auth$/);

	await page.getByLabel('Account number').fill(user.accountNumber);
	await page.getByLabel('Passphrase').fill('wrong passphrase');
	await page.getByRole('button', { name: 'Enter mårten' }).click();
	await expect(page.getByRole('alert')).toHaveText('Invalid credentials');

	await page.getByRole('tab', { name: 'Create account' }).click();
	await page.getByLabel('Name').fill('Someone');
	await page.getByLabel('Passphrase', { exact: true }).fill('one passphrase');
	await page.getByLabel('Repeat passphrase').fill('another passphrase');
	await page.getByRole('button', { name: 'Create account' }).click();
	await expect(page.getByRole('alert')).toHaveText('The passphrases do not match');
});

test('account number input takes 16 digits only, shown in groups of 4', async ({ page }) => {
	await page.goto('/auth');
	const input = page.getByLabel('Account number');
	await input.pressSequentially('12a34-5678 9012345678999');
	await expect(input).toHaveValue('1234 5678 9012 3456');
});

test('redirects to sign in without a session', async ({ page }) => {
	await page.goto('/account');
	await expect(page).toHaveURL(/\/auth$/);
});

test('remote functions reject requests without a session', async ({ page, playwright }) => {
	// Capture the URL of a remote query made by the signed in client...
	const remoteQuery = page.waitForRequest(
		(request) => request.method() === 'GET' && request.url().includes('/_app/remote/')
	);
	await register(page);
	const url = (await remoteQuery).url();

	// ...and replay it without the session cookie. Remote queries report errors in the body
	const anonymous = await playwright.request.newContext();
	const response = await anonymous.get(url);
	expect(await response.json()).toEqual({ type: 'error', error: { status: 401, message: 'Unauthorized' } });
	await anonymous.dispose();
});

test('asks for the passphrase again after a reload', async ({ page }) => {
	const user = await register(page);
	await page.reload();

	const dialog = page.getByRole('dialog');
	await expect(dialog.getByRole('heading', { name: 'Unlock' })).toBeVisible();

	await dialog.getByLabel('Passphrase').fill('not it');
	await dialog.getByRole('button', { name: 'Unlock' }).click();
	await expect(dialog.getByRole('alert')).toHaveText('Wrong passphrase');

	await dialog.getByLabel('Passphrase').fill(user.passphrase);
	await dialog.getByRole('button', { name: 'Unlock' }).click();
	await expect(dialog).toBeHidden();
	await expect(page.getByTestId('account-link')).toContainText(user.name);
});

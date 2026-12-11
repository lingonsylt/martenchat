import { createRoom, createTopic, expect, register, sendMessage, test } from '../support/fixtures';

test('universal search finds rooms, topics and messages', async ({ page }) => {
	await register(page);
	await createRoom(page, 'Gardening club');
	await createTopic(page, 'tomatoes');
	await sendMessage(page, 'The heirloom seeds arrived today');
	await createTopic(page, 'cucumbers');

	const search = page.getByRole('dialog', { name: 'Search' });
	const input = search.getByRole('combobox', { name: 'Search' });
	const results = search.getByTestId('search-result');

	// Rooms and topics
	await page.keyboard.press('Control+k');
	await expect(input).toBeFocused();
	await input.fill('toma');
	await expect(results.first()).toContainText('tomatoes');
	await expect(results.first()).toContainText('Gardening club');
	await input.press('Enter');
	await expect(search).toBeHidden();
	await expect(page.getByTestId('topic-name')).toHaveText('tomatoes');

	// Messages decrypted in this browser, linked and highlighted
	await page.getByRole('navigation', { name: 'Topics' }).getByRole('link', { name: 'cucumbers' }).click();
	await page.keyboard.press('Control+k');
	await input.fill('heirloom');
	await expect(results).toHaveCount(1);
	await expect(results).toContainText('The heirloom seeds arrived today');
	await results.click();
	await expect(page).toHaveURL(/#message-/);
	await expect(page.getByTestId('topic-name')).toHaveText('tomatoes');

	// Actions, chosen with the keyboard
	await page.keyboard.press('Control+k');
	await input.fill('account');
	await input.press('ArrowDown');
	await input.press('ArrowUp');
	await input.press('Enter');
	await expect(page).toHaveURL(/\/account$/);

	// Escape closes, and there is a button too
	await page.getByRole('button', { name: 'Search' }).click();
	await expect(input).toBeFocused();
	await input.fill('nothing like this exists');
	await expect(search).toContainText('Nothing found');
	await input.press('Escape');
	await expect(search).toBeHidden();
});

import { createRoom, createTopic, expect, register, sendMessage, test } from '../support/fixtures';

test.use({ viewport: { width: 390, height: 844 } });

test('works on a phone sized screen', async ({ page }) => {
	await register(page);

	// The sidebar is a drawer
	const createRoomButton = page.getByRole('button', { name: 'Create room' });
	await expect(createRoomButton).not.toBeInViewport();
	await page.getByRole('button', { name: 'Open menu' }).click();
	await expect(createRoomButton).toBeInViewport();

	// Creating a room navigates, which closes the drawer and shows the room's topics
	await createRoom(page);
	await expect(createRoomButton).not.toBeInViewport();
	await createTopic(page);

	// An open topic takes the whole screen
	await expect(page.getByRole('navigation', { name: 'Topics' })).toBeHidden();
	await sendMessage(page, 'Sent from my phone');

	// The members sidebar does not fit, so members open in a dialog
	await page.getByRole('button', { name: 'Show members' }).click();
	await expect(page.getByRole('dialog').getByTestId('member')).toHaveCount(1);
	await page.keyboard.press('Escape');
	if (process.env.SCREENSHOTS) await page.screenshot({ path: 'test-results/mobile-topic.png' });

	await page.getByRole('link', { name: 'Back to topics' }).click();
	await expect(page.getByRole('navigation', { name: 'Topics' })).toBeVisible();
	await page.getByRole('button', { name: 'Open menu' }).click();
	await expect(page.getByRole('button', { name: 'Join room' })).toBeInViewport();
	if (process.env.SCREENSHOTS) await page.waitForTimeout(300);
	if (process.env.SCREENSHOTS) await page.screenshot({ path: 'test-results/mobile-menu.png' });
});

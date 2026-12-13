import { createRoom, createTopic, expect, openRoomMenu, register, sendMessage, test } from '../support/fixtures';

test.use({ viewport: { width: 390, height: 844 } });

test('works on a phone sized screen', async ({ page }) => {
	await register(page);

	// The room rail stays on screen next to the page
	await openRoomMenu(page);
	await expect(page.getByRole('menuitem', { name: 'Create room' })).toBeInViewport();
	await page.keyboard.press('Escape');

	// Creating a room shows its topics
	await createRoom(page);
	await expect(page.getByRole('navigation', { name: 'Topics' })).toBeVisible();
	await createTopic(page);

	// An open topic takes the whole screen, without the rail and the topics
	await expect(page.getByRole('navigation', { name: 'Topics' })).toBeHidden();
	await expect(page.getByRole('navigation', { name: 'Rooms' })).toBeHidden();
	await sendMessage(page, 'Sent from my phone');

	// The members panel does not fit, so members open in a dialog
	await page.getByRole('button', { name: 'Show members' }).click();
	await expect(page.getByRole('dialog').getByTestId('member')).toHaveCount(1);
	await page.keyboard.press('Escape');
	if (process.env.SCREENSHOTS) await page.screenshot({ path: 'test-results/mobile-topic.png' });

	await page.getByRole('link', { name: 'Back to topics' }).click();
	await expect(page.getByRole('navigation', { name: 'Topics' })).toBeVisible();
	await expect(page.getByRole('navigation', { name: 'Rooms' })).toBeVisible();
	await openRoomMenu(page);
	await expect(page.getByRole('menuitem', { name: 'Join room' })).toBeInViewport();
	if (process.env.SCREENSHOTS) await page.screenshot({ path: 'test-results/mobile-menu.png' });
});

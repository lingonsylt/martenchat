import type { LiveEvent } from '#lib/live-events.ts';

// Live events from the server (see lib/server/events.ts and components/LiveUpdates.svelte).
// Components can listen here for events they handle themselves, like the topic page
// removing deleted messages from older pages

export type ClientLiveEvent = LiveEvent | { type: 'signedOut' } | { type: 'reconnected' };

type Listener = (event: ClientLiveEvent) => void;

const listeners = new Set<Listener>();

export const onLiveEvent = (listener: Listener) => {
	listeners.add(listener);
	return () => {
		listeners.delete(listener);
	};
};

export const emitLiveEvent = (event: ClientLiveEvent) => {
	for (const listener of listeners) listener(event);
};

// Desktop notifications for messages, opt-in per browser
const NOTIFY_KEY = 'martenchat:desktopNotifications';

export const desktopNotificationsSupported = () => typeof Notification !== 'undefined';

export const desktopNotificationsEnabled = () =>
	desktopNotificationsSupported() && Notification.permission === 'granted' && localStorage.getItem(NOTIFY_KEY) === 'on';

export const setDesktopNotifications = async (enabled: boolean) => {
	if (enabled && Notification.permission !== 'granted') {
		if ((await Notification.requestPermission()) !== 'granted') return false;
	}
	localStorage.setItem(NOTIFY_KEY, enabled ? 'on' : 'off');
	return true;
};

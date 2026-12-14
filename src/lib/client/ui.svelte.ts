// Layout preferences, kept in localStorage
const MEMBERS_KEY = 'members-panel';

// Starts open, like the server rendered page, and is synced with the stored choice after hydration
let membersOpen = $state(true);

export const syncLayout = () => {
	try {
		membersOpen = localStorage.getItem(MEMBERS_KEY) !== 'closed';
	} catch {
		// Storage may be unavailable, keep the default
	}
};

export const isMembersOpen = () => membersOpen;

export const toggleMembers = () => {
	membersOpen = !membersOpen;
	try {
		localStorage.setItem(MEMBERS_KEY, membersOpen ? 'open' : 'closed');
	} catch {
		// Only lasts until reload then
	}
};

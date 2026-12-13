// Dark (default) or light theme, kept in localStorage and applied as data-theme on <html>. app.html
// applies it before the first paint, so there is no flash of the wrong theme
export type Theme = 'dark' | 'light';

const STORAGE_KEY = 'theme';

const read = (): Theme =>
	typeof document !== 'undefined' && document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';

// Starts as dark, like the server rendered page, and is synced with the document after hydration
let theme = $state<Theme>('dark');

export const syncTheme = () => {
	theme = read();
};

export const getTheme = () => theme;

export const setTheme = (next: Theme) => {
	theme = next;
	if (next === 'light') document.documentElement.dataset.theme = 'light';
	else delete document.documentElement.dataset.theme;
	try {
		localStorage.setItem(STORAGE_KEY, next);
	} catch {
		// Private windows may refuse storage: the theme then lasts until reload
	}
};

export const toggleTheme = () => setTheme(theme === 'light' ? 'dark' : 'light');

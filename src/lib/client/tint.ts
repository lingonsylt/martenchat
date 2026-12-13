// Soft background + text color pairs for initials (rooms and people), picked from a seed so the
// same room or name always gets the same color. The colors follow the theme (see layout.css)
const TINTS = [
	'bg-[var(--tint-1-bg)] text-[var(--tint-1-fg)]',
	'bg-[var(--tint-2-bg)] text-[var(--tint-2-fg)]',
	'bg-[var(--tint-3-bg)] text-[var(--tint-3-fg)]',
	'bg-[var(--tint-4-bg)] text-[var(--tint-4-fg)]',
	'bg-[var(--tint-5-bg)] text-[var(--tint-5-fg)]'
];

export const tintOf = (seed: string) => {
	let hash = 0;
	for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) | 0;
	return TINTS[Math.abs(hash) % TINTS.length];
};

// Up to two letters: the first letters of the first two words, or the first two letters
export const initialsOf = (name: string) => {
	const words = name.trim().split(/\s+/).filter(Boolean);
	if (words.length === 0) return '?';
	const letters = words.length > 1 ? words[0].charAt(0) + words[1].charAt(0) : words[0].slice(0, 2);
	return letters.toUpperCase();
};

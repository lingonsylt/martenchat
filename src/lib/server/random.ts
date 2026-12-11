import { randomBytes } from 'node:crypto';

export const generateAccountNumber = () => {
	const digits: string[] = [];

	while (digits.length < 16) {
		const bytes = randomBytes(16);

		for (const byte of bytes) {
			if (byte >= 250) continue;

			digits.push((byte % 10).toString());

			if (digits.length === 16) break;
		}
	}

	return digits.join('');
};

export const generateConnectorCode = () => {
	const digits: string[] = [];

	while (digits.length < 6) {
		const bytes = randomBytes(6);

		for (const byte of bytes) {
			if (byte >= 250) continue;

			digits.push((byte % 10).toString());

			if (digits.length === 6) break;
		}
	}

	return digits.join('');
};

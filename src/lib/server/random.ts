import { randomBytes } from "node:crypto";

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


// 6-digit connector codes. Uniqueness is enforced by the database, see createWithConnectorCode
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

const isUniqueViolation = (error: unknown) =>
	error instanceof Error && 'sqlState' in error && error.sqlState === '23505';

// Runs create with fresh codes until one is not taken yet
export const createWithConnectorCode = async <T>(create: (code: string) => Promise<T>) => {
	for (let attempt = 0; attempt < 10; attempt++) {
		try {
			return await create(generateConnectorCode());
		} catch (error) {
			if (!isUniqueViolation(error)) throw error;
		}
	}
	throw new Error('Failed to generate a unique connector code');
};

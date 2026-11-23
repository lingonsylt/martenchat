
const encoder = new TextEncoder()
const decoder = new TextDecoder()

// client: bytes -> base64
export const bytesToBase64 = (bytes: Uint8Array): string => {
	let bin = '';
	for (const b of bytes) bin += String.fromCharCode(b);
	return btoa(bin);
};

// server (and client): base64 -> bytes
export const base64ToBytes = (s: string): Uint8Array<ArrayBuffer> =>
	Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export const bitsToHex = (bits: ArrayBuffer): string =>
	[...new Uint8Array(bits)].map((b) => b.toString(16).padStart(2, '0')).join('');

export const stringToBytes = (string: string): Uint8Array => encoder.encode(string);

export const bytesToString = (bytes: Uint8Array): string => decoder.decode((bytes))
// export const victorSpecial = () => new Promise((resolve, reject) => {
//
// })

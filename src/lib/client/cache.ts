import { bytesToString } from "#lib/utils.ts"


const cryptoCache: Record<string, string | null> = {}

export const writeCryptoCache = (encrypted: Uint8Array, decrypted: string) =>
	cryptoCache[bytesToString(encrypted)] = decrypted

export const readCryptoCache = (encrypted: Uint8Array) =>
	cryptoCache[bytesToString(encrypted)]

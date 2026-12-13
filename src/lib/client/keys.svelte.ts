import { clearSearchIndex } from "./search-index";

// Decrypted keys, in memory only. `getMaster` / `getRoom` return what is there right now (for
// reactive reads), `awaitMaster` / `awaitRoom` wait until the key has been set
class KeyChain {
	masterKey = $state<CryptoKey | null>(null)
	roomKeys = $state<Record<string, CryptoKey | null>>({})

	getMaster() {
		return this.masterKey
	}

	async awaitMaster() {
		return this.getMaster() ?? waitForKey('master')
	}

	getRoom(roomId: string) {
		return this.roomKeys[roomId]
	}

	async awaitRoom(roomId: string) {
		return this.getRoom(roomId) ?? waitForKey(roomId)
	}

	setMaster(key: CryptoKey) {
		this.masterKey = key
		settleWaiter('master', key)
	}

	setRoom(roomId: string, key: CryptoKey) {
		this.roomKeys[roomId] = key
		settleWaiter(roomId, key)
	}

	clearKeys() {
		this.masterKey = null
		Object.keys(this.roomKeys).forEach((roomId) => this.clearRoomKey(roomId))
		clearSearchIndex()
	}

	clearRoomKey(roomId: string) {
		delete this.roomKeys[roomId]
	}
}

export const keys = new KeyChain()

// Not UI state: internal promise bookkeeping, intentionally non-reactive
// eslint-disable-next-line svelte/prefer-svelte-reactivity
const waiters = new Map<string, PromiseWithResolvers<CryptoKey>>()

const waitForKey = (keyId: string) => {
	let waiter = waiters.get(keyId)
	if (!waiter) {
		waiter = Promise.withResolvers<CryptoKey>()
		waiters.set(keyId, waiter)
	}
	return waiter.promise
}

const settleWaiter = (keyId: string, key: CryptoKey) => {
	const waiter = waiters.get(keyId)
	if (!waiter) return
	waiter.resolve(key)
	waiters.delete(keyId)
}

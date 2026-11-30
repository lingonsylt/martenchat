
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
		Object.entries(this.roomKeys).forEach(((x) => this.clearRoomKey(x[0])))
	}

	clearRoomKey(roomId: string) {
		delete this.roomKeys[roomId]
	}
}

export const keys = new KeyChain()

// eslint-disable-next-line svelte/prefer-svelte-reactivity
const waiters = new Map<string, PromiseWithResolvers<CryptoKey>>()

const waitForKey = (keyId: string) => {
	console.log('wait for', keyId)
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

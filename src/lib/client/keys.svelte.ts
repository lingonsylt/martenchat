import type { UUID } from "crypto";
import { openModal } from "./modal.svelte";
import ReAuth from "#lib/components/modals/ReAuth.svelte";

type MaybeKey = CryptoKey | null | undefined

interface Secrets {
	masterKey: MaybeKey
	roomKeys: Record<UUID, MaybeKey>
}

const secrets: Secrets = $state({
	masterKey: null,
	roomKeys: {}
});

export const rawGetMasterKey = () => {
	if (!secrets.masterKey) openModal(ReAuth, {}, false)
	return secrets.masterKey
}
export const rawGetRoomKey = (roomId: string) => secrets.roomKeys[roomId as UUID]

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
export const getMasterKey = async () =>
	rawGetMasterKey() ?? waitForKey('master')


export const getRoomKey = async (roomId: string) =>
	rawGetRoomKey(roomId) ?? waitForKey(roomId)


export const setMasterKey = (key: CryptoKey) => {
	secrets.masterKey = key
	settleWaiter('master', key)
}

export const setRoomKey = (roomId: string, key: CryptoKey) => {
	secrets.roomKeys[roomId as UUID] = key
	settleWaiter(roomId, key)
}

export const clearRoomKey = (roomId: string) => delete secrets.roomKeys[roomId as UUID]

export const clearKeys = () => {
	secrets.masterKey = null
	Object.entries(secrets.roomKeys).forEach(((x) => clearRoomKey(x[0])))
}
